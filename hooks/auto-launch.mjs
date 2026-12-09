#!/usr/bin/env node
// Auto-launcher for Claude Agent Virtual Office on Claude CLI SessionStart.
// 1. Starts server.mjs silently in the background if not already running.
// 2. Opens a clean frameless Chrome/Edge app window ONLY if no Virtual Office window is open.
// 3. Emits the SessionStart event so the agent walks into the office immediately.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP_DIR = path.resolve(__dirname, '..');
const HOST = '127.0.0.1';
const PORT = Number(process.env.AGENT_OFFICE_PORT || 3847);
const BASE_URL = `http://${HOST}:${PORT}`;
const SERVER_SCRIPT = path.join(APP_DIR, 'server.mjs');
const LOCK_FILE = path.join(os.tmpdir(), 'claude-agent-office-launch.lock');
const LOCK_TTL_MS = 6000;

function readStdin(timeoutMs = 250) {
  return new Promise((resolve) => {
    let data = '';
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      process.stdin.pause();
      resolve(data);
    };
    const timer = setTimeout(finish, timeoutMs);
    timer.unref();
    if (process.stdin.isTTY) return finish();
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (c) => { data += c; });
    process.stdin.on('end', finish);
    process.stdin.on('error', finish);
  });
}

function getServerState(timeoutMs = 400) {
  return new Promise((resolve) => {
    const req = http.request(
      { host: HOST, port: PORT, path: '/api/state', method: 'GET', headers: { Connection: 'close' } },
      (res) => {
        let raw = '';
        res.setEncoding('utf8');
        res.on('data', (c) => { raw += c; });
        res.on('end', () => {
          try { resolve(res.statusCode === 200 ? JSON.parse(raw) : null); } catch { resolve(null); }
        });
      },
    );
    req.setTimeout(timeoutMs, () => { req.destroy(); resolve(null); });
    req.on('error', () => resolve(null));
    req.end();
  });
}

function postHook(bodyObj, timeoutMs = 450) {
  return new Promise((resolve) => {
    const body = JSON.stringify(bodyObj);
    const req = http.request(
      {
        host: HOST,
        port: PORT,
        path: '/api/hook',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(body),
          Connection: 'close',
        },
      },
      (res) => {
        res.resume();
        res.on('end', () => resolve(true));
      },
    );
    req.setTimeout(timeoutMs, () => { req.destroy(); resolve(false); });
    req.on('error', () => resolve(false));
    req.end(body);
  });
}

function tryAcquireLaunchLock() {
  try {
    if (fs.existsSync(LOCK_FILE)) {
      const stat = fs.statSync(LOCK_FILE);
      if (Date.now() - stat.mtimeMs < LOCK_TTL_MS) return false;
    }
    fs.writeFileSync(LOCK_FILE, String(Date.now()), 'utf8');
    return true;
  } catch {
    return true;
  }
}

function startServerDetached() {
  const child = spawn(process.execPath, [SERVER_SCRIPT], {
    cwd: APP_DIR,
    detached: true,
    windowsHide: true,
    stdio: 'ignore',
  });
  child.unref();
}

function openOfficeWindow() {
  const platform = process.platform;
  const appArgs = [`--app=${BASE_URL}`, '--window-size=1180,760'];

  if (platform === 'win32') {
    const candidates = [
      'C:/Program Files/Google/Chrome/Application/chrome.exe',
      'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
      'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
      'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    ];
    const browser = candidates.find((p) => fs.existsSync(p));
    if (browser) {
      const win = spawn(browser, appArgs, { detached: true, stdio: 'ignore' });
      win.unref();
    } else {
      const fallback = spawn('cmd.exe', ['/c', 'start', '', BASE_URL], {
        detached: true,
        windowsHide: true,
        stdio: 'ignore',
      });
      fallback.unref();
    }
    return;
  }

  if (platform === 'darwin') {
    const candidates = [
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
      '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
      '/Applications/Chromium.app/Contents/MacOS/Chromium',
    ];
    const browser = candidates.find((p) => fs.existsSync(p));
    const child = browser
      ? spawn(browser, appArgs, { detached: true, stdio: 'ignore' })
      : spawn('open', [BASE_URL], { detached: true, stdio: 'ignore' });
    child.unref();
    return;
  }

  // Linux / POSIX
  const candidates = [
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/microsoft-edge',
    '/usr/bin/brave-browser',
  ];
  const browser = candidates.find((p) => fs.existsSync(p));
  const child = browser
    ? spawn(browser, appArgs, { detached: true, stdio: 'ignore' })
    : spawn('xdg-open', [BASE_URL], { detached: true, stdio: 'ignore' });
  child.unref();
}

async function waitForServer(maxAttempts = 18, intervalMs = 150) {
  for (let i = 0; i < maxAttempts; i++) {
    const st = await getServerState();
    if (st) return st;
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  return null;
}

const agyMode = process.argv.includes('--agy');

try {
  const raw = await readStdin(agyMode ? 1500 : 250);
  let payload = {};
  if (raw && raw.trim()) {
    try { payload = JSON.parse(raw); } catch {}
  }

  const autoOpenDisabled = process.env.AGENT_OFFICE_NO_AUTOOPEN === '1';
  const skipSessionEvent = process.argv.includes('--no-session-event');
  let state = await getServerState();

  if (!autoOpenDisabled) {
    if (!state) {
      if (tryAcquireLaunchLock()) {
        startServerDetached();
        state = await waitForServer();
        if (state && (state.connectedClients || 0) === 0) {
          openOfficeWindow();
        }
      } else {
        state = await waitForServer();
      }
    } else if ((state.connectedClients || 0) === 0) {
      if (tryAcquireLaunchLock()) {
        openOfficeWindow();
      }
    }
  }

  if (state && !skipSessionEvent) {
    await postHook({
      hookEvent: 'SessionStart',
      receivedAt: Date.now(),
      ...payload,
    });
  }
} catch {
  // Stay completely silent so Claude CLI startup is never interrupted
} finally {
  if (agyMode) {
    process.stdout.write('{}', () => {
      process.exit(0);
    });
  }
}
