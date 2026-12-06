import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const PROJECTS_DIR = path.join(os.homedir(), '.claude', 'projects');
const ACTIVE_WINDOW_MS = 20 * 60 * 1000; // 20 minutes
const MAX_TAIL_BYTES = 64 * 1024;

function walkJsonlFiles(dir, results = [], depth = 0) {
  if (depth > 4) return results;
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return results;
  }
  const now = Date.now();
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'memory') continue;
      walkJsonlFiles(full, results, depth + 1);
    } else if (entry.isFile() && entry.name.endsWith('.jsonl')) {
      try {
        const stat = fs.statSync(full);
        if (now - stat.mtimeMs <= ACTIVE_WINDOW_MS) {
          results.push({ filePath: full, stat });
        }
      } catch {
        // ignore vanished file
      }
    }
  }
  return results;
}

function summarizeToolInput(toolName, input) {
  if (!input || typeof input !== 'object') return toolName;
  if (input.file_path) {
    return `${toolName} ${path.basename(String(input.file_path))}`;
  }
  if (input.command) {
    const cmd = String(input.command).trim().split('\n')[0];
    return `$ ${cmd.slice(0, 26)}${cmd.length > 26 ? '…' : ''}`;
  }
  if (input.pattern) {
    return `${toolName} "${String(input.pattern).slice(0, 20)}"`;
  }
  if (input.description) {
    return String(input.description).slice(0, 28);
  }
  if (input.url) {
    try {
      return `Web ${new URL(String(input.url)).hostname}`;
    } catch {
      return 'WebFetch';
    }
  }
  if (input.query) {
    return `Search "${String(input.query).slice(0, 18)}"`;
  }
  if (input.skill) {
    return `Skill /${input.skill}`;
  }
  return toolName;
}

export class TranscriptWatcher {
  constructor(onEvent) {
    this.onEvent = onEvent;
    this.fileOffsets = new Map();
    this.fileBuffers = new Map();
    this.timer = null;
  }

  start() {
    this.scan(true);
    this.timer = setInterval(() => this.scan(false), 1500);
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
  }

  scan(isInitial) {
    const files = walkJsonlFiles(PROJECTS_DIR);
    for (const { filePath, stat } of files) {
      const prevOffset = this.fileOffsets.get(filePath);
      if (prevOffset === undefined) {
        // First time seeing this file: read the last 64KB to reconstruct current state
        const startPos = Math.max(0, stat.size - MAX_TAIL_BYTES);
        this.readRange(filePath, startPos, stat.size, isInitial, startPos > 0);
        this.fileOffsets.set(filePath, stat.size);
      } else if (stat.size > prevOffset) {
        this.readRange(filePath, prevOffset, stat.size, false, false);
        this.fileOffsets.set(filePath, stat.size);
      } else if (stat.size < prevOffset) {
        this.fileOffsets.set(filePath, stat.size);
      }
    }
  }

  readRange(filePath, start, end, isReplay, dropFirstLine) {
    const length = end - start;
    if (length <= 0) return;
    let fd;
    try {
      fd = fs.openSync(filePath, 'r');
      const buf = Buffer.alloc(length);
      fs.readSync(fd, buf, 0, length, start);
      const chunk = (this.fileBuffers.get(filePath) || '') + buf.toString('utf8');
      const lines = chunk.split('\n');
      const remainder = lines.pop() || '';
      this.fileBuffers.set(filePath, remainder);

      const startIdx = dropFirstLine ? 1 : 0;
      const relevantLines = lines.slice(startIdx);
      // On initial replay, only process the last 30 lines to quickly infer active state
      const toProcess = isReplay ? relevantLines.slice(-30) : relevantLines;

      const isSubagentPath = filePath.toLowerCase().includes(`${path.sep}subagents${path.sep}`);
      const baseName = path.basename(filePath, '.jsonl');
      const projectFolder = path.basename(path.dirname(isSubagentPath ? path.dirname(path.dirname(filePath)) : filePath));

      for (const line of toProcess) {
        if (!line || !line.trim()) continue;
        let obj;
        try {
          obj = JSON.parse(line);
        } catch {
          continue;
        }
        this.processRecord(obj, { filePath, isSubagentPath, baseName, projectFolder, isReplay });
      }
    } catch {
      // ignore transient read errors
    } finally {
      if (fd !== undefined) {
        try { fs.closeSync(fd); } catch {}
      }
    }
  }

  processRecord(obj, meta) {
    const sessionId = obj.sessionId || meta.baseName;
    if (!sessionId) return;

    const agentId = obj.agentId || (meta.isSubagentPath ? meta.baseName : null);
    const cwd = obj.cwd || '';
    const project = cwd ? path.basename(cwd) : meta.projectFolder.replace(/^C--Users-[^-]+-?/i, '') || 'Workspace';
    const ts = obj.timestamp ? Date.parse(obj.timestamp) || Date.now() : Date.now();

    if (obj.type === 'user') {
      const content = obj.message?.content;
      if (Array.isArray(content)) {
        const hasToolResult = content.some((c) => c?.type === 'tool_result');
        if (hasToolResult) {
          this.onEvent({
            source: 'transcript',
            provider: 'claude',
            kind: 'tool_done',
            sessionId,
            agentId,
            project,
            ts,
            isReplay: meta.isReplay,
          });
          return;
        }
      }
      this.onEvent({
        source: 'transcript',
        provider: 'claude',
        kind: 'user_prompt',
        sessionId,
        agentId,
        project,
        detail: typeof content === 'string' ? content.slice(0, 40) : 'New prompt',
        ts,
        isReplay: meta.isReplay,
      });
      return;
    }

    if (obj.type === 'assistant' && obj.message) {
      const model = obj.message.model || '';
      const content = Array.isArray(obj.message.content) ? obj.message.content : [];
      const toolUses = content.filter((c) => c?.type === 'tool_use');

      if (toolUses.length > 0) {
        const lastTool = toolUses[toolUses.length - 1];
        this.onEvent({
          source: 'transcript',
          provider: 'claude',
          kind: 'tool_use',
          sessionId,
          agentId,
          project,
          model,
          tool: lastTool.name,
          detail: summarizeToolInput(lastTool.name, lastTool.input),
          subagentDesc: lastTool.name === 'Agent' ? lastTool.input?.description : undefined,
          subagentType: lastTool.name === 'Agent' ? lastTool.input?.subagent_type : undefined,
          ts,
          isReplay: meta.isReplay,
        });
        return;
      }

      const hasThinking = content.some((c) => c?.type === 'thinking');
      const hasText = content.some((c) => c?.type === 'text' && c.text?.trim());

      if (hasText && obj.message.stop_reason === 'end_turn') {
        this.onEvent({
          source: 'transcript',
          provider: 'claude',
          kind: 'turn_done',
          sessionId,
          agentId,
          project,
          model,
          ts,
          isReplay: meta.isReplay,
        });
      } else if (hasThinking) {
        this.onEvent({
          source: 'transcript',
          provider: 'claude',
          kind: 'thinking',
          sessionId,
          agentId,
          project,
          model,
          ts,
          isReplay: meta.isReplay,
        });
      }
    }
  }
}
