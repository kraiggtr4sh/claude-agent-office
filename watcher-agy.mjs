import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { mapAgyTool } from './agy-adapter.mjs';

const BRAIN_DIR = path.join(os.homedir(), '.gemini', 'antigravity-cli', 'brain');
const ACTIVE_WINDOW_MS = 20 * 60 * 1000; // 20 minutes
const MAX_TAIL_BYTES = 64 * 1024;

function discoverTranscriptFiles() {
  const results = [];
  let entries;
  try {
    entries = fs.readdirSync(BRAIN_DIR, { withFileTypes: true });
  } catch {
    return results;
  }
  const now = Date.now();
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const filePath = path.join(BRAIN_DIR, entry.name, '.system_generated', 'logs', 'transcript.jsonl');
    try {
      const stat = fs.statSync(filePath);
      if (stat.isFile() && now - stat.mtimeMs <= ACTIVE_WINDOW_MS) {
        results.push({ filePath, stat, sessionId: entry.name });
      }
    } catch {
      // ignore missing or vanished file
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

function extractUserPrompt(content) {
  if (typeof content !== 'string' || !content.trim()) return 'New prompt';
  const match = content.match(/<USER_REQUEST>([\s\S]*?)<\/USER_REQUEST>/i);
  const raw = match ? match[1] : content;
  const trimmed = raw.trim().replace(/\s+/g, ' ');
  return trimmed ? trimmed.slice(0, 40) : 'New prompt';
}

export class AgyTranscriptWatcher {
  constructor(onEvent) {
    this.onEvent = onEvent;
    this.fileOffsets = new Map();
    this.fileBuffers = new Map();
    this.sessionProjects = new Map();
    this.timer = null;
  }

  start() {
    try {
      this.scan(true);
    } catch {
      // never throw
    }
    this.timer = setInterval(() => {
      try {
        this.scan(false);
      } catch {
        // never throw
      }
    }, 1500);
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
  }

  scan(isInitial) {
    const files = discoverTranscriptFiles();
    for (const { filePath, stat, sessionId } of files) {
      try {
        const prevOffset = this.fileOffsets.get(filePath);
        if (prevOffset === undefined) {
          const startPos = Math.max(0, stat.size - MAX_TAIL_BYTES);
          this.readRange(filePath, sessionId, startPos, stat.size, isInitial, startPos > 0);
          this.fileOffsets.set(filePath, stat.size);
        } else if (stat.size > prevOffset) {
          this.readRange(filePath, sessionId, prevOffset, stat.size, false, false);
          this.fileOffsets.set(filePath, stat.size);
        } else if (stat.size < prevOffset) {
          this.fileOffsets.set(filePath, stat.size);
        }
      } catch {
        // ignore per-file errors
      }
    }
  }

  readRange(filePath, sessionId, start, end, isReplay, dropFirstLine) {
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
      const toProcess = isReplay ? relevantLines.slice(-30) : relevantLines;

      for (const line of toProcess) {
        if (!line || !line.trim()) continue;
        let obj;
        try {
          obj = JSON.parse(line);
        } catch {
          continue;
        }
        this.processRecord(obj, { sessionId, isReplay });
      }
    } catch {
      // ignore transient read errors
    } finally {
      if (fd !== undefined) {
        try { fs.closeSync(fd); } catch {}
      }
    }
  }

  processRecord(rec, meta) {
    try {
      if (!rec || typeof rec !== 'object') return;
      const sessionId = meta.sessionId;
      if (!sessionId) return;

      if (rec.cwd && !this.sessionProjects.has(sessionId)) {
        const base = path.basename(String(rec.cwd));
        if (base) this.sessionProjects.set(sessionId, base);
      }
      const project = this.sessionProjects.get(sessionId) || 'agy';
      const ts = rec.created_at ? Date.parse(rec.created_at) || Date.now() : Date.now();
      const model = rec.model || '';

      if (rec.type === 'USER_INPUT') {
        this.onEvent({
          source: 'transcript',
          provider: 'agy',
          kind: 'user_prompt',
          sessionId,
          agentId: null,
          project,
          detail: extractUserPrompt(rec.content),
          ts,
          isReplay: meta.isReplay,
        });
        return;
      }

      if (rec.type === 'PLANNER_RESPONSE') {
        const toolCalls = Array.isArray(rec.tool_calls) ? rec.tool_calls : [];
        if (toolCalls.length > 0) {
          const lastCall = toolCalls[toolCalls.length - 1];
          const { tool, input } = mapAgyTool(lastCall?.name, lastCall?.args);
          this.onEvent({
            source: 'transcript',
            provider: 'agy',
            kind: 'tool_use',
            sessionId,
            agentId: null,
            project,
            model,
            tool,
            detail: summarizeToolInput(tool, input),
            subagentDesc: tool === 'Agent' ? input.description : undefined,
            ts,
            isReplay: meta.isReplay,
          });
          return;
        }

        const hasContent = typeof rec.content === 'string' && rec.content.trim().length > 0;
        const hasThinking = typeof rec.thinking === 'string' && rec.thinking.trim().length > 0;

        if (hasContent) {
          this.onEvent({
            source: 'transcript',
            provider: 'agy',
            kind: 'turn_done',
            sessionId,
            agentId: null,
            project,
            model,
            ts,
            isReplay: meta.isReplay,
          });
        } else if (hasThinking) {
          this.onEvent({
            source: 'transcript',
            provider: 'agy',
            kind: 'thinking',
            sessionId,
            agentId: null,
            project,
            model,
            ts,
            isReplay: meta.isReplay,
          });
        }
        return;
      }

      this.onEvent({
        source: 'transcript',
        provider: 'agy',
        kind: 'tool_done',
        sessionId,
        agentId: null,
        project,
        model,
        ts,
        isReplay: meta.isReplay,
      });
    } catch {
      // never throw
    }
  }
}
