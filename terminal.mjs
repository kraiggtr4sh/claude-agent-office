// Persistent local PowerShell terminal manager for Agent Virtual Office.
// Strictly uses a fixed allow-listed shell binary (powershell.exe on Windows, /bin/sh on POSIX).
// No user input is ever passed as spawn binary or argv — commands flow strictly over stdin.

import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const MAX_SESSIONS = 3;
const MAX_HISTORY_CHUNKS = 400;
const MAX_INPUT_LEN = 8192;
const HOME_DIR = path.resolve(os.homedir());

// Strip ANSI/VT escape sequences safely so terminal text renders cleanly via textContent
function stripAnsi(str) {
  return String(str)
    .replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, '')
    .replace(/\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)/g, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n');
}

function resolveSafeCwd(requestedCwd) {
  if (!requestedCwd || typeof requestedCwd !== 'string') return HOME_DIR;
  try {
    const resolved = path.resolve(requestedCwd);
    // Keep starting directory inside user's home directory boundary
    const homePrefix = HOME_DIR.endsWith(path.sep) ? HOME_DIR : HOME_DIR + path.sep;
    if (resolved !== HOME_DIR && !resolved.startsWith(homePrefix)) {
      return HOME_DIR;
    }
    if (fs.existsSync(resolved) && fs.statSync(resolved).isDirectory()) {
      return resolved;
    }
  } catch {
    // fallback to home
  }
  return HOME_DIR;
}

export class TerminalManager {
  constructor() {
    this.sessions = new Map();
  }

  getOrCreateDefault(requestedCwd) {
    for (const s of this.sessions.values()) {
      if (s.alive) return s;
    }
    return this.createSession(requestedCwd);
  }

  createSession(requestedCwd) {
    // Enforce cap by closing oldest dead or excess session
    if (this.sessions.size >= MAX_SESSIONS) {
      const oldestKey = this.sessions.keys().next().value;
      if (oldestKey) this.closeSession(oldestKey);
    }

    const id = crypto.randomBytes(12).toString('hex');
    const cwd = resolveSafeCwd(requestedCwd);
    const isWin = process.platform === 'win32';

    // Strict hardcoded binary & fixed args (never interpolates user input)
    const bin = isWin ? 'powershell.exe' : '/bin/sh';
    const args = isWin
      ? ['-NoLogo', '-NoExit', '-ExecutionPolicy', 'Bypass', '-Command', '-']
      : [];

    const child = spawn(bin, args, {
      cwd,
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'pipe'],
      env: {
        ...process.env,
        NO_COLOR: '1',
        FORCE_COLOR: '0',
        TERM: 'dumb',
      },
    });

    const session = {
      id,
      cwd,
      child,
      alive: true,
      createdAt: Date.now(),
      clients: new Set(),
      backlog: [],
    };

    const emit = (stream, rawText) => {
      const text = stripAnsi(rawText);
      if (!text) return;

      // Detect internal CWD sentinel emitted after commands
      const lines = text.split('\n');
      const cleanedLines = [];
      for (const line of lines) {
        const m = line.match(/^__AGY_TERM_CWD__:(.+)$/);
        if (m) {
          const nextCwd = m[1].trim();
          if (nextCwd) {
            session.cwd = nextCwd;
            this.broadcast(session, 'cwd', { cwd: nextCwd });
          }
          continue;
        }
        cleanedLines.push(line);
      }

      const cleaned = cleanedLines.join('\n');
      if (!cleaned) return;

      const entry = { stream, text: cleaned, ts: Date.now() };
      session.backlog.push(entry);
      if (session.backlog.length > MAX_HISTORY_CHUNKS) {
        session.backlog.splice(0, session.backlog.length - MAX_HISTORY_CHUNKS);
      }
      this.broadcast(session, 'output', entry);
    };

    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', (chunk) => emit('stdout', chunk));
    child.stderr.on('data', (chunk) => emit('stderr', chunk));

    child.on('exit', (code) => {
      session.alive = false;
      emit('system', `\n[Shell exited with code ${code ?? 0}]\n`);
      this.broadcast(session, 'exit', { code: code ?? 0 });
    });

    child.on('error', () => {
      session.alive = false;
      emit('system', '\n[Shell process error]\n');
      this.broadcast(session, 'exit', { code: 1 });
    });

    // Configure UTF-8 output cleanly on Windows PowerShell startup
    if (isWin) {
      try {
        child.stdin.write('[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; $OutputEncoding = [System.Text.Encoding]::UTF8\n');
      } catch {}
    }

    emit('system', `Studio Terminal ready (${isWin ? 'PowerShell' : 'sh'}) — ${cwd}\n`);
    this.sessions.set(id, session);
    return session;
  }

  broadcast(session, eventName, data) {
    const payload = `event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const res of session.clients) {
      try {
        res.write(payload);
      } catch {
        session.clients.delete(res);
      }
    }
  }

  attachClient(id, res) {
    const session = this.sessions.get(id);
    if (!session) return false;
    session.clients.add(res);
    res.write(`event: init\ndata: ${JSON.stringify({ id: session.id, cwd: session.cwd, alive: session.alive, backlog: session.backlog })}\n\n`);
    return true;
  }

  detachClient(id, res) {
    const session = this.sessions.get(id);
    if (session) session.clients.delete(res);
  }

  sendCommand(id, command) {
    const session = this.sessions.get(id);
    if (!session || !session.alive) return { ok: false, error: 'Terminal session is not running' };
    if (typeof command !== 'string' || command.length > MAX_INPUT_LEN) {
      return { ok: false, error: 'Invalid command payload' };
    }

    const line = command.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    const trimmed = line.trim();

    // Echo command line into stream for clear visual feedback
    const entry = { stream: 'input', text: `${session.cwd}> ${trimmed}\n`, ts: Date.now() };
    session.backlog.push(entry);
    if (session.backlog.length > MAX_HISTORY_CHUNKS) session.backlog.shift();
    this.broadcast(session, 'output', entry);

    if (!trimmed) return { ok: true };

    try {
      if (process.platform === 'win32') {
        session.child.stdin.write(`${line}\nWrite-Output ("__AGY_TERM_CWD__:" + (Get-Location).Path)\n`);
      } else {
        session.child.stdin.write(`${line}\nprintf '__AGY_TERM_CWD__:%s\\n' "$(pwd)"\n`);
      }
      return { ok: true };
    } catch {
      return { ok: false, error: 'Failed to write to terminal' };
    }
  }

  clearBacklog(id) {
    const session = this.sessions.get(id);
    if (!session) return false;
    session.backlog = [];
    this.broadcast(session, 'cleared', {});
    return true;
  }

  restartSession(id) {
    const prev = this.sessions.get(id);
    const cwd = prev?.cwd || HOME_DIR;
    const oldClients = prev ? [...prev.clients] : [];
    if (prev) this.closeSession(id);
    const next = this.createSession(cwd);
    for (const res of oldClients) {
      next.clients.add(res);
      try {
        res.write(`event: init\ndata: ${JSON.stringify({ id: next.id, cwd: next.cwd, alive: next.alive, backlog: next.backlog })}\n\n`);
      } catch {
        next.clients.delete(res);
      }
    }
    return next;
  }

  closeSession(id) {
    const session = this.sessions.get(id);
    if (!session) return;
    session.alive = false;
    try { session.child.kill(); } catch {}
    session.clients.clear();
    this.sessions.delete(id);
  }

  closeAll() {
    for (const id of [...this.sessions.keys()]) {
      this.closeSession(id);
    }
  }
}
