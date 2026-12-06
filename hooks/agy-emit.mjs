#!/usr/bin/env node
// Lightweight synchronous hook emitter for Antigravity (agy) -> Agent Virtual Office.
// Always outputs `{}` on stdout so agy hooks never block or error.

import http from 'node:http';

const PORT = Number(process.env.AGENT_OFFICE_PORT || 3847);
const HOST = '127.0.0.1';
const hookEventArg = process.argv[2] || '';

function readStdin(timeoutMs = 1500) {
  return new Promise((resolve) => {
    let data = '';
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try { process.stdin.pause(); } catch {}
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

function postJson(reqPath, bodyObj, timeoutMs = 400) {
  return new Promise((resolve) => {
    const body = JSON.stringify(bodyObj);
    const req = http.request(
      {
        host: HOST,
        port: PORT,
        path: reqPath,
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
  const raw = await readStdin(1500);
  let payload = {};
  if (raw && raw.trim()) {
    try { payload = JSON.parse(raw); } catch {}
  }
  await postJson('/api/hook', {
    ...payload,
    hookEvent: hookEventArg || payload.hookEventName || 'Unknown',
    receivedAt: Date.now(),
  });
} catch {
  // Stay silent and never block agy
} finally {
  process.stdout.write('{}', () => {
    process.exit(0);
  });
}
