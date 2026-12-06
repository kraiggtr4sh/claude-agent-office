// Built-in Streaming AGY & Claude CLI Runner (zero external dependencies)
// Strictly spawns fixed allow-listed native binaries with shell: false (no command interpolation).

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const HOME_DIR = path.resolve(os.homedir());
const MAX_PROMPT_LEN = 16000;
const MAX_EVENTS = 200;

const BINARIES = {
  agy: [
    path.join(HOME_DIR, 'AppData', 'Local', 'agy', 'bin', 'agy.exe'),
  ],
  claude: [
    path.join(HOME_DIR, 'AppData', 'Roaming', 'npm', 'node_modules', '@anthropic-ai', 'claude-code', 'bin', 'claude.exe'),
  ],
};

function resolveBinary(provider) {
  const list = BINARIES[provider] || [];
  for (const p of list) {
    try {
      if (fs.existsSync(p) && fs.statSync(p).isFile()) return p;
    } catch {}
  }
  return null;
}

function resolveSafeCwd(requested) {
  if (!requested || typeof requested !== 'string') return HOME_DIR;
  try {
    const resolved = path.resolve(requested.trim());
    const homePrefix = HOME_DIR.endsWith(path.sep) ? HOME_DIR : HOME_DIR + path.sep;
    if (resolved !== HOME_DIR && !resolved.startsWith(homePrefix)) {
      return HOME_DIR;
    }
    if (fs.existsSync(resolved) && fs.statSync(resolved).isDirectory()) {
      return resolved;
    }
  } catch {}
  return HOME_DIR;
}

function stripAnsi(str) {
  return String(str || '')
    .replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, '')
    .replace(/\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)/g, '');
}

function summarizeToolCall(toolName, params) {
  const name = String(toolName || 'tool');
  if (!params || typeof params !== 'object') return name;
  const raw =
    params.toolSummary ||
    params.CommandLine ||
    params.Path ||
    params.AbsolutePath ||
    params.TargetFile ||
    params.query ||
    params.Url ||
    params.url ||
    params.Role ||
    '';
  if (!raw) return name;
  const clean = String(raw).trim().split('\n')[0];
  const short = clean.length > 56 ? `${clean.slice(0, 56)}...` : clean;
  return `${name}: ${short}`;
}

export class CliRunner {
  constructor() {
    this.clients = new Set();
    this.state = {
      agy: this.createProviderState('agy'),
      claude: this.createProviderState('claude'),
    };
  }

  createProviderState(provider) {
    return {
      provider,
      conversationId: null,
      cwd: HOME_DIR,
      running: false,
      child: null,
      binaryAvailable: Boolean(resolveBinary(provider)),
      events: [],
    };
  }

  getStateSummary(provider) {
    const st = this.state[provider] || this.state.agy;
    st.binaryAvailable = Boolean(resolveBinary(st.provider));
    return {
      provider: st.provider,
      conversationId: st.conversationId,
      cwd: st.cwd,
      running: st.running,
      binaryAvailable: st.binaryAvailable,
      events: st.events,
    };
  }

  attachClient(res) {
    this.clients.add(res);
    const snapshot = {
      agy: this.getStateSummary('agy'),
      claude: this.getStateSummary('claude'),
    };
    res.write(`event: init\ndata: ${JSON.stringify(snapshot)}\n\n`);
  }

  detachClient(res) {
    this.clients.delete(res);
  }

  broadcast(eventName, data) {
    const payload = `event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const res of this.clients) {
      try { res.write(payload); } catch { this.clients.delete(res); }
    }
  }

  recordEvent(st, ev) {
    const item = { ...ev, provider: st.provider, ts: Date.now() };
    st.events.push(item);
    if (st.events.length > MAX_EVENTS) {
      st.events.splice(0, st.events.length - MAX_EVENTS);
    }
    this.broadcast('cli_event', item);
    return item;
  }

  setCwd(provider, requestedCwd) {
    const st = this.state[provider];
    if (!st) return { ok: false, error: 'Unknown provider' };
    const next = resolveSafeCwd(requestedCwd);
    st.cwd = next;
    this.broadcast('meta', {
      provider: st.provider,
      conversationId: st.conversationId,
      cwd: st.cwd,
      running: st.running,
    });
    return { ok: true, cwd: next };
  }

  resetConversation(provider) {
    const st = this.state[provider];
    if (!st) return { ok: false, error: 'Unknown provider' };
    this.stop(provider);
    st.conversationId = null;
    st.events = [];
    this.broadcast('reset', { provider: st.provider, cwd: st.cwd });
    return { ok: true };
  }

  stop(provider) {
    const st = this.state[provider];
    if (!st) return { ok: false };
    if (st.child) {
      try { st.child.kill(); } catch {}
      st.child = null;
    }
    if (st.running) {
      st.running = false;
      this.recordEvent(st, { kind: 'status', text: 'Stopped by user.' });
      this.broadcast('meta', {
        provider: st.provider,
        conversationId: st.conversationId,
        cwd: st.cwd,
        running: false,
      });
    }
    return { ok: true };
  }

  stopAll() {
    this.stop('agy');
    this.stop('claude');
  }

  sendPrompt(provider, prompt, requestedCwd) {
    const key = provider === 'claude' ? 'claude' : 'agy';
    const st = this.state[key];
    if (st.running) {
      return { ok: false, error: `${key} CLI is already running a turn. Stop it or wait.` };
    }
    if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > MAX_PROMPT_LEN) {
      return { ok: false, error: 'Prompt must be a non-empty string.' };
    }

    const bin = resolveBinary(key);
    if (!bin) {
      return { ok: false, error: `${key} CLI executable was not found on this machine.` };
    }

    if (requestedCwd) {
      st.cwd = resolveSafeCwd(requestedCwd);
    }

    const cleanPrompt = prompt.trim();
    this.recordEvent(st, { kind: 'user', text: cleanPrompt });

    // Build strict fixed-flag argv array (shell: false — prompt is a single safe argument)
    // Non-interactive print mode cannot answer interactive permission prompts, so auto-approve tools.
    const args = [];
    if (key === 'agy') {
      args.push(
        '-p',
        cleanPrompt,
        '--dangerously-skip-permissions',
        '--output-format',
        'stream-json',
        '--print-timeout',
        '300s',
      );
      if (st.conversationId) {
        args.push('--conversation', st.conversationId);
      }
    } else {
      args.push(
        '-p',
        cleanPrompt,
        '--dangerously-skip-permissions',
        '--output-format',
        'stream-json',
        '--verbose',
      );
      if (st.conversationId) {
        args.push('--resume', st.conversationId);
      }
    }

    const msgId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    let streamedAnyDelta = false;
    let assistantBuf = '';
    const seenToolSteps = new Set();

    const child = spawn(bin, args, {
      cwd: st.cwd,
      shell: false,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: {
        ...process.env,
        AGENT_OFFICE_NO_AUTOOPEN: '1',
        NO_COLOR: '1',
      },
    });

    st.child = child;
    st.running = true;
    this.broadcast('meta', {
      provider: st.provider,
      conversationId: st.conversationId,
      cwd: st.cwd,
      running: true,
    });

    let stdoutRemainder = '';
    const handleLine = (line) => {
      const trimmed = line.trim();
      if (!trimmed) return;
      if (trimmed.startsWith('AGY_ERROR:')) {
        try {
          const errObj = JSON.parse(trimmed.slice('AGY_ERROR:'.length).trim());
          if (errObj?.short_error) {
            this.recordEvent(st, { kind: 'error', text: String(errObj.short_error) });
            return;
          }
        } catch {}
      }
      if (trimmed.startsWith('[agy] ') || trimmed.startsWith('error: ')) {
        this.recordEvent(st, { kind: 'status', text: stripAnsi(trimmed) });
        return;
      }

      let obj;
      try {
        obj = JSON.parse(trimmed);
      } catch {
        const clean = stripAnsi(trimmed);
        if (clean) {
          streamedAnyDelta = true;
          assistantBuf += (assistantBuf ? '\n' : '') + clean;
          this.broadcast('delta', { provider: key, msgId, delta: clean + '\n' });
        }
        return;
      }

      if (key === 'agy') {
        if (obj.event === 'init' && obj.conversation_id) {
          st.conversationId = String(obj.conversation_id);
          this.broadcast('meta', {
            provider: key,
            conversationId: st.conversationId,
            cwd: st.cwd,
            running: st.running,
          });
        } else if (obj.event === 'step_update' && obj.step_update) {
          const su = obj.step_update;
          if (su.conversation_id && !st.conversationId) {
            st.conversationId = String(su.conversation_id);
          }
          const deltaText = su.text_delta || su.delta || '';
          if (deltaText) {
            streamedAnyDelta = true;
            assistantBuf += deltaText;
            this.broadcast('delta', { provider: key, msgId, delta: deltaText });
          } else if (su.step_type === 'tool' || su.tool_name || su.tool_info) {
            const tName = su.tool_name || su.tool_info?.name || 'tool';
            const dedupeKey = `${su.step_index}:${tName}`;
            if (!seenToolSteps.has(dedupeKey)) {
              seenToolSteps.add(dedupeKey);
              const label = summarizeToolCall(tName, su.tool_info?.parameters || su.tool_info?.args);
              this.recordEvent(st, { kind: 'tool', text: label });
            }
          } else if (
            su.step_type &&
            !['user_input', 'agent_response', 'planner_thought', 'thinking'].includes(su.step_type)
          ) {
            const dedupeKey = `${su.step_index}:${su.step_type}`;
            if (!seenToolSteps.has(dedupeKey)) {
              seenToolSteps.add(dedupeKey);
              this.recordEvent(st, { kind: 'tool', text: su.step_type });
            }
          }
        } else if (obj.event === 'result' && obj.result) {
          const res = obj.result;
          if (res.conversation_id) st.conversationId = String(res.conversation_id);
          if (!streamedAnyDelta && res.response) {
            assistantBuf = String(res.response);
            this.broadcast('delta', { provider: key, msgId, delta: assistantBuf });
            streamedAnyDelta = true;
          }
          if (res.status && res.status !== 'SUCCESS' && res.error) {
            this.recordEvent(st, { kind: 'error', text: String(res.error) });
          }
          const dur = typeof res.duration_seconds === 'number' ? `${res.duration_seconds.toFixed(1)}s` : '';
          const toks = res.usage?.total_tokens ? `${res.usage.total_tokens} tok` : '';
          const metaText = [dur, toks].filter(Boolean).join(' · ');
          if (metaText) this.recordEvent(st, { kind: 'meta_note', text: metaText });
        }
      } else {
        // Claude Code CLI stream-json format
        if (obj.session_id) {
          st.conversationId = String(obj.session_id);
        }
        if (obj.type === 'assistant' && obj.message?.content) {
          const blocks = Array.isArray(obj.message.content) ? obj.message.content : [];
          for (const b of blocks) {
            if (b?.type === 'text' && b.text) {
              streamedAnyDelta = true;
              assistantBuf += b.text;
              this.broadcast('delta', { provider: key, msgId, delta: b.text });
            } else if (b?.type === 'tool_use' && b.name) {
              this.recordEvent(st, { kind: 'tool', text: String(b.name) });
            }
          }
        } else if (obj.type === 'result') {
          if (!streamedAnyDelta && obj.result) {
            assistantBuf = String(obj.result);
            this.broadcast('delta', { provider: key, msgId, delta: assistantBuf });
            streamedAnyDelta = true;
          }
          if (obj.is_error && obj.result) {
            this.recordEvent(st, { kind: 'error', text: String(obj.result) });
          }
          const dur = typeof obj.duration_ms === 'number' ? `${(obj.duration_ms / 1000).toFixed(1)}s` : '';
          if (dur) this.recordEvent(st, { kind: 'meta_note', text: dur });
        }
      }
    };

    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk) => {
      stdoutRemainder += chunk;
      const lines = stdoutRemainder.split(/\r?\n/);
      stdoutRemainder = lines.pop() || '';
      for (const line of lines) handleLine(line);
    });

    let stderrBuf = '';
    child.stderr.setEncoding('utf8');
    child.stderr.on('data', (chunk) => {
      const clean = stripAnsi(chunk);
      if (clean) stderrBuf += clean;
    });

    const finalize = (code) => {
      if (stdoutRemainder.trim()) handleLine(stdoutRemainder);
      stdoutRemainder = '';

      if (assistantBuf.trim()) {
        st.events.push({ kind: 'assistant', msgId, text: assistantBuf, provider: key, ts: Date.now() });
        if (st.events.length > MAX_EVENTS) st.events.splice(0, st.events.length - MAX_EVENTS);
      }
      if (code && code !== 0 && stderrBuf.trim()) {
        this.recordEvent(st, { kind: 'error', text: stderrBuf.trim().slice(0, 600) });
      }
      st.child = null;
      st.running = false;
      this.broadcast('done', {
        provider: key,
        msgId,
        code: code ?? 0,
        conversationId: st.conversationId,
      });
      this.broadcast('meta', {
        provider: key,
        conversationId: st.conversationId,
        cwd: st.cwd,
        running: false,
      });
    };

    child.on('exit', (code) => finalize(code));
    child.on('error', () => {
      this.recordEvent(st, { kind: 'error', text: `Failed to start ${key} CLI.` });
      finalize(1);
    });

    return { ok: true, msgId, provider: key, conversationId: st.conversationId };
  }
}
