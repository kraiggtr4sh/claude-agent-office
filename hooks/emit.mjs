#!/usr/bin/env node
// Ultra-lightweight async hook emitter for Claude Agent Virtual Office.
// Uses native node:http (Connection: close) to avoid Node 24 Windows libuv/fetch teardown issues.

import http from 'node:http';

const PORT = Number(process.env.AGENT_OFFICE_PORT || 3847);
const HOST = '127.0.0.1';
const hookEvent = process.argv[2] || '';

function readStdin(timeoutMs = 300) {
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
    process.stdin.on('data', (chunk) => { data += chunk; });
    process.stdin.on('end', finish);
    process.stdin.on('error', finish);
  });
}

function postJson(path, bodyObj, timeoutMs = 450) {
  return new Promise((resolve) => {
    const body = JSON.stringify(bodyObj);
    const req = http.request(
      {
        host: HOST,
        port: PORT,
        path,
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
    req.setTimeout(timeoutMs, () => {
      req.destroy();
      resolve(false);
    });
    req.on('error', () => resolve(false));
    req.end(body);
  });
}

try {
  const raw = await readStdin(300);
  let payload = {};
  if (raw && raw.trim()) {
    try { payload = JSON.parse(raw); } catch {}
  }
  await postJson('/api/hook', {
    hookEvent: hookEvent || payload.hook_event_name || 'Unknown',
    receivedAt: Date.now(),
    ...payload,
  });
} catch {
  // Stay completely silent if server is offline
}
