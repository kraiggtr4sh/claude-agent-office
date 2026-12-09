// Realtime Model Token Usage Tracker for Claude Code & Antigravity (agy)
// Zero external dependencies — incrementally tails local JSONL transcripts.

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const HOME = os.homedir();
const CLAUDE_PROJECTS_DIR = path.join(HOME, '.claude', 'projects');
const AGY_BRAIN_DIRS = [
  path.join(HOME, '.gemini', 'antigravity', 'brain'),
  path.join(HOME, '.gemini', 'antigravity-cli', 'brain'),
];

const LOOKBACK_MS = 24 * 60 * 60 * 1000; // Last 24 hours
const RATE_WINDOW_MS = 5 * 60 * 1000;   // 5-minute rolling burn rate window
const ACTIVE_MODEL_MS = 90 * 1000;      // Pulsing LIVE dot if used within 90s
const MAX_INITIAL_BYTES = 2 * 1024 * 1024; // Cap initial read per file to 2MB for snappy boot

function formatModelLabel(rawModel) {
  const m = String(rawModel || '').trim();
  if (!m) return 'Unknown Model';
  // Human-friendly labels for known Claude & Gemini/AGY model IDs
  const lower = m.toLowerCase();
  if (lower.includes('claude')) {
    const effortMatch = lower.match(/-(low|medium|high|minimal)$/);
    const effort = effortMatch ? effortMatch[1][0].toUpperCase() + effortMatch[1].slice(1) : null;
    const match = lower.match(/claude-(opus|sonnet|haiku)-(\d+)(?:-(\d+))?/);
    if (match) {
      const fam = match[1][0].toUpperCase() + match[1].slice(1);
      const ver = match[3] ? `${match[2]}.${match[3]}` : match[2];
      return effort ? `Claude ${fam} ${ver} (${effort})` : `Claude ${fam} ${ver}`;
    }
    const oldMatch = lower.match(/claude-(\d+)-(\d+)-(opus|sonnet|haiku)/);
    if (oldMatch) {
      const fam = oldMatch[3][0].toUpperCase() + oldMatch[3].slice(1);
      const base = `Claude ${fam} ${oldMatch[1]}.${oldMatch[2]}`;
      return effort ? `${base} (${effort})` : base;
    }
  }
  if (lower.startsWith('gemini-')) {
    // e.g. gemini-4-neon-high -> Gemini 4 Neon (High)
    //      gemini-4-hydrogen-tiered-high -> Gemini 4 Hydrogen (High)
    //      gemini-2.5-pro -> Gemini 2.5 Pro
    const parts = m.split('-');
    const effort = ['low', 'medium', 'high', 'minimal'].includes(parts[parts.length - 1]?.toLowerCase())
      ? parts.pop()
      : null;
    const cleaned = parts
      .filter((p) => p.toLowerCase() !== 'tiered')
      .map((p) => (p ? p[0].toUpperCase() + p.slice(1) : ''))
      .join(' ');
    return effort ? `${cleaned} (${effort[0].toUpperCase() + effort.slice(1)})` : cleaned;
  }
  return m.slice(0, 32);
}

function walkClaudeFiles(dir, cutoffMs, results = [], depth = 0) {
  if (depth > 4) return results;
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return results;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'memory') continue;
      walkClaudeFiles(full, cutoffMs, results, depth + 1);
    } else if (entry.isFile() && entry.name.endsWith('.jsonl')) {
      try {
        const stat = fs.statSync(full);
        if (stat.mtimeMs >= cutoffMs) {
          results.push({ filePath: full, stat, provider: 'claude' });
        }
      } catch {}
    }
  }
  return results;
}

function discoverAgyFiles(cutoffMs) {
  const results = [];
  for (const brainDir of AGY_BRAIN_DIRS) {
    let entries;
    try {
      entries = fs.readdirSync(brainDir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const filePath = path.join(brainDir, entry.name, '.system_generated', 'logs', 'transcript.jsonl');
      try {
        const stat = fs.statSync(filePath);
        if (stat.isFile() && stat.mtimeMs >= cutoffMs) {
          results.push({ filePath, stat, provider: 'agy' });
        }
      } catch {}
    }
  }
  return results;
}

export class UsageTracker {
  constructor(onUpdate) {
    this.onUpdate = onUpdate;
    this.fileOffsets = new Map();
    this.fileBuffers = new Map();
    this.seenRecords = new Map(); // dedupeKey -> { modelKey, input, cacheRead, cacheWrite, output, ts }
    this.models = new Map();      // `${provider}:${model}` -> aggregate stats
    this.recentEvents = [];       // [{ ts, modelKey, tokens, billable }] for rolling tok/min
    this.timer = null;
    this.lastBroadcastAt = 0;
  }

  start() {
    try {
      this.scan(true);
    } catch {}
    this.timer = setInterval(() => {
      try {
        this.scan(false);
      } catch {}
    }, 2000);
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  getOrCreateModel(provider, rawModel) {
    const model = String(rawModel || '').trim();
    if (!model) return null;
    const key = `${provider}:${model}`;
    let entry = this.models.get(key);
    if (!entry) {
      entry = {
        key,
        provider,
        model,
        label: formatModelLabel(model),
        requests: 0,
        inputTokens: 0,
        cacheReadTokens: 0,
        cacheWriteTokens: 0,
        outputTokens: 0,
        lastContextTokens: 0,
        lastUsedAt: 0,
      };
      this.models.set(key, entry);
    }
    return entry;
  }

  recordUsage({ dedupeKey, provider, model, inputTokens = 0, cacheReadTokens = 0, cacheWriteTokens = 0, outputTokens = 0, ts }) {
    const entry = this.getOrCreateModel(provider, model);
    if (!entry) return false;

    const inp = Math.max(0, Number(inputTokens) || 0);
    const cRead = Math.max(0, Number(cacheReadTokens) || 0);
    const cWrite = Math.max(0, Number(cacheWriteTokens) || 0);
    const out = Math.max(0, Number(outputTokens) || 0);
    if (inp + cRead + cWrite + out === 0) return false;

    const prev = this.seenRecords.get(dedupeKey);
    const eventTs = ts || Date.now();
    if (prev) {
      // Streaming assistant chunk update: apply only positive deltas
      const dIn = Math.max(0, inp - prev.input);
      const dRead = Math.max(0, cRead - prev.cacheRead);
      const dWrite = Math.max(0, cWrite - prev.cacheWrite);
      const dOut = Math.max(0, out - prev.output);
      if (dIn + dRead + dWrite + dOut === 0) return false;
      entry.inputTokens += dIn;
      entry.cacheReadTokens += dRead;
      entry.cacheWriteTokens += dWrite;
      entry.outputTokens += dOut;
      prev.input = Math.max(prev.input, inp);
      prev.cacheRead = Math.max(prev.cacheRead, cRead);
      prev.cacheWrite = Math.max(prev.cacheWrite, cWrite);
      prev.output = Math.max(prev.output, out);
      if (eventTs >= entry.lastUsedAt) {
        entry.lastUsedAt = eventTs;
        entry.lastContextTokens = prev.input + prev.cacheRead + prev.cacheWrite;
      }
      this.recentEvents.push({ ts: eventTs, modelKey: entry.key, tokens: dIn + dRead + dWrite + dOut, billable: dIn + dWrite + dOut });
      return true;
    }

    this.seenRecords.set(dedupeKey, { input: inp, cacheRead: cRead, cacheWrite: cWrite, output: out, ts: eventTs });
    entry.requests += 1;
    entry.inputTokens += inp;
    entry.cacheReadTokens += cRead;
    entry.cacheWriteTokens += cWrite;
    entry.outputTokens += out;
    if (eventTs >= entry.lastUsedAt) {
      entry.lastUsedAt = eventTs;
      entry.lastContextTokens = inp + cRead + cWrite;
    }
    this.recentEvents.push({ ts: eventTs, modelKey: entry.key, tokens: inp + cRead + cWrite + out, billable: inp + cWrite + out });

    // Prevent unbounded seenRecords growth on long-running sessions
    if (this.seenRecords.size > 40000) {
      const oldestKey = this.seenRecords.keys().next().value;
      if (oldestKey) this.seenRecords.delete(oldestKey);
    }
    return true;
  }

  scan(isInitial) {
    const now = Date.now();
    const cutoff = now - LOOKBACK_MS;
    const files = [
      ...walkClaudeFiles(CLAUDE_PROJECTS_DIR, cutoff),
      ...discoverAgyFiles(cutoff),
    ];

    let changed = false;
    for (const { filePath, stat, provider } of files) {
      const prevOffset = this.fileOffsets.get(filePath);
      if (prevOffset === undefined) {
        const startPos = Math.max(0, stat.size - MAX_INITIAL_BYTES);
        if (this.readRange(filePath, provider, startPos, stat.size, startPos > 0, cutoff)) {
          changed = true;
        }
        this.fileOffsets.set(filePath, stat.size);
      } else if (stat.size > prevOffset) {
        if (this.readRange(filePath, provider, prevOffset, stat.size, false, cutoff)) {
          changed = true;
        }
        this.fileOffsets.set(filePath, stat.size);
      } else if (stat.size < prevOffset) {
        this.fileOffsets.set(filePath, stat.size);
      }
    }

    // Prune rolling 5-minute burn-rate events & refresh live rate decay every ~10s
    const rateCutoff = now - RATE_WINDOW_MS;
    const beforeLen = this.recentEvents.length;
    if (beforeLen > 0) {
      this.recentEvents = this.recentEvents.filter((e) => e.ts >= rateCutoff);
      if (this.recentEvents.length !== beforeLen) changed = true;
    }

    if ((changed || isInitial) && this.onUpdate) {
      if (isInitial || now - this.lastBroadcastAt >= 1000) {
        this.lastBroadcastAt = now;
        this.onUpdate(this.getSnapshot());
      }
    }
  }

  readRange(filePath, provider, start, end, dropFirstLine, cutoffMs) {
    const length = end - start;
    if (length <= 0) return false;
    let fd;
    let changed = false;
    try {
      fd = fs.openSync(filePath, 'r');
      const buf = Buffer.alloc(length);
      fs.readSync(fd, buf, 0, length, start);
      const chunk = (this.fileBuffers.get(filePath) || '') + buf.toString('utf8');
      const lines = chunk.split('\n');
      const remainder = lines.pop() || '';
      this.fileBuffers.set(filePath, remainder);

      const startIdx = dropFirstLine ? 1 : 0;
      for (let i = startIdx; i < lines.length; i++) {
        const line = lines[i];
        if (!line || !line.trim()) continue;
        let obj;
        try {
          obj = JSON.parse(line);
        } catch {
          continue;
        }
        if (provider === 'claude') {
          if (this.processClaudeRecord(obj, filePath, cutoffMs)) changed = true;
        } else {
          if (this.processAgyRecord(obj, filePath, cutoffMs)) changed = true;
        }
      }
    } catch {
      // ignore transient read errors
    } finally {
      if (fd !== undefined) {
        try { fs.closeSync(fd); } catch {}
      }
    }
    return changed;
  }

  processClaudeRecord(obj, filePath, cutoffMs) {
    if (!obj || obj.type !== 'assistant' || !obj.message) return false;
    const usage = obj.message.usage;
    const model = obj.message.model;
    if (!usage || !model) return false;
    const ts = obj.timestamp ? Date.parse(obj.timestamp) || Date.now() : Date.now();
    if (ts < cutoffMs) return false;
    const dedupeKey = obj.message.id ? `claude:${obj.message.id}` : `claude:${filePath}:${obj.uuid || ts}`;
    return this.recordUsage({
      dedupeKey,
      provider: 'claude',
      model,
      inputTokens: usage.input_tokens || 0,
      cacheReadTokens: usage.cache_read_input_tokens || 0,
      cacheWriteTokens: usage.cache_creation_input_tokens || 0,
      outputTokens: usage.output_tokens || 0,
      ts,
    });
  }

  processAgyRecord(rec, filePath, cutoffMs) {
    if (!rec || rec.type !== 'PLANNER_RESPONSE' || !rec.model) return false;
    const ts = rec.created_at ? Date.parse(rec.created_at) || Date.now() : Date.now();
    if (ts < cutoffMs) return false;
    const stepKey = rec.step_index !== undefined ? rec.step_index : ts;
    const dedupeKey = `agy:${filePath}:${stepKey}`;
    return this.recordUsage({
      dedupeKey,
      provider: 'agy',
      model: rec.model,
      inputTokens: rec.input_tokens || 0,
      cacheReadTokens: rec.cache_read_tokens || 0,
      cacheWriteTokens: 0,
      outputTokens: rec.output_tokens || 0,
      ts,
    });
  }

  getSnapshot() {
    const now = Date.now();
    const rateCutoff = now - RATE_WINDOW_MS;
    const rateByModel = new Map();
    const billableRateByModel = new Map();
    for (const ev of this.recentEvents) {
      if (ev.ts < rateCutoff) continue;
      rateByModel.set(ev.modelKey, (rateByModel.get(ev.modelKey) || 0) + ev.tokens);
      billableRateByModel.set(ev.modelKey, (billableRateByModel.get(ev.modelKey) || 0) + ev.billable);
    }

    const models = [...this.models.values()].map((m) => {
      const totalTokens = m.inputTokens + m.cacheReadTokens + m.cacheWriteTokens + m.outputTokens;
      const billableTokens = m.inputTokens + m.cacheWriteTokens + m.outputTokens;
      const promptTotal = m.inputTokens + m.cacheReadTokens + m.cacheWriteTokens;
      const cacheHitRate = promptTotal > 0 ? Math.round((m.cacheReadTokens / promptTotal) * 100) : 0;
      const tokensPerMin = Math.round((rateByModel.get(m.key) || 0) / 5);
      const billablePerMin = Math.round((billableRateByModel.get(m.key) || 0) / 5);
      return {
        provider: m.provider,
        model: m.model,
        label: m.label,
        requests: m.requests,
        inputTokens: m.inputTokens,
        cacheReadTokens: m.cacheReadTokens,
        cacheWriteTokens: m.cacheWriteTokens,
        outputTokens: m.outputTokens,
        totalTokens,
        billableTokens,
        lastContextTokens: m.lastContextTokens,
        cacheHitRate,
        tokensPerMin,
        billablePerMin,
        lastUsedAt: m.lastUsedAt,
        active: (now - m.lastUsedAt) <= ACTIVE_MODEL_MS,
      };
    }).sort((a, b) => {
      if (a.active !== b.active) return a.active ? -1 : 1;
      if (b.totalTokens !== a.totalTokens) return b.totalTokens - a.totalTokens;
      return b.lastUsedAt - a.lastUsedAt;
    });

    const summarize = (list) => {
      const tot = {
        requests: 0,
        inputTokens: 0,
        cacheReadTokens: 0,
        cacheWriteTokens: 0,
        outputTokens: 0,
        totalTokens: 0,
        billableTokens: 0,
        tokensPerMin: 0,
        activeModels: 0,
      };
      for (const m of list) {
        tot.requests += m.requests;
        tot.inputTokens += m.inputTokens;
        tot.cacheReadTokens += m.cacheReadTokens;
        tot.cacheWriteTokens += m.cacheWriteTokens;
        tot.outputTokens += m.outputTokens;
        tot.totalTokens += m.totalTokens;
        tot.billableTokens += m.billableTokens;
        tot.tokensPerMin += m.tokensPerMin;
        if (m.active) tot.activeModels += 1;
      }
      const promptTotal = tot.inputTokens + tot.cacheReadTokens + tot.cacheWriteTokens;
      tot.cacheHitRate = promptTotal > 0 ? Math.round((tot.cacheReadTokens / promptTotal) * 100) : 0;
      return tot;
    };

    return {
      updatedAt: now,
      windowHours: 24,
      models,
      totals: {
        all: summarize(models),
        claude: summarize(models.filter((m) => m.provider === 'claude')),
        agy: summarize(models.filter((m) => m.provider === 'agy')),
      },
    };
  }
}
