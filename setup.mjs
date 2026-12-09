#!/usr/bin/env node
// C:/Users/lamng/claude-agent-office/setup.mjs
// JavaScript (ESM) / setup.mjs / Node.js 18+ / cross-platform (Windows, macOS, Linux)
// 1-click installer and uninstaller for Agent Virtual Office hooks (Claude Code & Antigravity CLI).

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP_DIR = path.resolve(__dirname);
const HOME = os.homedir();

const CLAUDE_DIR = path.join(HOME, '.claude');
const CLAUDE_SETTINGS_PATH = path.join(CLAUDE_DIR, 'settings.json');
const AGY_CONFIG_DIR = path.join(HOME, '.gemini', 'config');
const AGY_HOOKS_PATH = path.join(AGY_CONFIG_DIR, 'hooks.json');

const CLAUDE_EVENTS = [
  { name: 'SessionStart', script: 'hooks/auto-launch.mjs', arg: '', timeout: 8 },
  { name: 'SessionEnd', script: 'hooks/emit.mjs', arg: 'SessionEnd', timeout: 3 },
  { name: 'UserPromptSubmit', script: 'hooks/emit.mjs', arg: 'UserPromptSubmit', timeout: 3 },
  { name: 'PreToolUse', script: 'hooks/emit.mjs', arg: 'PreToolUse', timeout: 3 },
  { name: 'PostToolUse', script: 'hooks/emit.mjs', arg: 'PostToolUse', timeout: 3 },
  { name: 'PostToolUseFailure', script: 'hooks/emit.mjs', arg: 'PostToolUseFailure', timeout: 3 },
  { name: 'SubagentStart', script: 'hooks/emit.mjs', arg: 'SubagentStart', timeout: 3 },
  { name: 'SubagentStop', script: 'hooks/emit.mjs', arg: 'SubagentStop', timeout: 3 },
  { name: 'PermissionRequest', script: 'hooks/emit.mjs', arg: 'PermissionRequest', timeout: 3 },
  { name: 'Stop', script: 'hooks/emit.mjs', arg: 'Stop', timeout: 3 },
];

function toPosixPath(p) {
  return p.replace(/\\/g, '/');
}

function formatNodeCommand(relScript, extraArg = '') {
  const fullPosix = toPosixPath(path.join(APP_DIR, relScript));
  const quoted = /\s/.test(fullPosix) ? `"${fullPosix}"` : fullPosix;
  return extraArg ? `node ${quoted} ${extraArg}` : `node ${quoted}`;
}

function commandExists(bin) {
  const probe = process.platform === 'win32' ? 'where' : 'which';
  const res = spawnSync(probe, [bin], { stdio: 'ignore', windowsHide: true });
  return res.status === 0;
}

function parseFlags(argv) {
  const set = new Set(argv);
  return {
    help: set.has('--help') || set.has('-h'),
    claude: set.has('--claude'),
    agy: set.has('--agy'),
    all: set.has('--all'),
    uninstall: set.has('--uninstall'),
    noLaunch: set.has('--no-launch'),
    dryRun: set.has('--dry-run'),
  };
}

function printHelp() {
  console.log(`
Agent Virtual Office — 1-Click Setup

Usage:
  node setup.mjs [options]
  npm run setup [-- options]

Options:
  --claude      Configure Claude Code CLI hooks only (~/.claude/settings.json)
  --agy         Configure Antigravity (agy) CLI hooks only (~/.gemini/config/hooks.json)
  --all         Configure both Claude Code and Antigravity hooks
  --no-launch   Install hooks without starting the server or opening the window
  --uninstall   Remove Agent Virtual Office hooks (leaves all other settings intact)
  --dry-run     Preview planned changes without writing files or launching
  -h, --help    Show this help message
`.trim());
}

function checkNodeVersion() {
  const major = Number(process.versions.node.split('.')[0]);
  if (!Number.isFinite(major) || major < 18) {
    console.error(`[error] Node.js 18+ is required (found v${process.versions.node}).`);
    process.exit(1);
  }
}

function readJsonFileSafe(filePath) {
  if (!fs.existsSync(filePath)) {
    return { exists: false, data: {} };
  }
  const raw = fs.readFileSync(filePath, 'utf8').trim();
  if (!raw) {
    return { exists: true, data: {} };
  }
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Root JSON value must be an object');
    }
    return { exists: true, data: parsed };
  } catch (err) {
    throw new Error(`Invalid JSON in ${filePath}: ${err.message}. Fix it manually before running setup.`);
  }
}

function writeJsonFile(filePath, data, dryRun) {
  const serialized = `${JSON.stringify(data, null, 2)}\n`;
  if (dryRun) {
    console.log(`  [dry-run] would write ${filePath}`);
    return;
  }
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, serialized, 'utf8');
}

function isOfficeHookHandler(handler) {
  if (!handler || typeof handler !== 'object') return false;
  const cmd = String(handler.command || '');
  const args = Array.isArray(handler.args) ? handler.args.join(' ') : '';
  const combined = `${cmd} ${args}`.replace(/\\/g, '/');
  return (
    combined.includes('hooks/auto-launch.mjs') ||
    combined.includes('hooks/emit.mjs') ||
    combined.includes('hooks/agy-emit.mjs')
  );
}

function stripOfficeClaudeEntries(entries) {
  if (!Array.isArray(entries)) return [];
  const cleaned = [];
  for (const entry of entries) {
    if (!entry || typeof entry !== 'object') {
      cleaned.push(entry);
      continue;
    }
    if (Array.isArray(entry.hooks)) {
      const remaining = entry.hooks.filter((h) => !isOfficeHookHandler(h));
      if (remaining.length > 0) {
        cleaned.push({ ...entry, hooks: remaining });
      }
      continue;
    }
    if (!isOfficeHookHandler(entry)) {
      cleaned.push(entry);
    }
  }
  return cleaned;
}

function installClaudeHooks(dryRun) {
  const { data } = readJsonFileSafe(CLAUDE_SETTINGS_PATH);
  const hooks = data.hooks && typeof data.hooks === 'object' && !Array.isArray(data.hooks)
    ? { ...data.hooks }
    : {};

  for (const ev of CLAUDE_EVENTS) {
    const existing = stripOfficeClaudeEntries(hooks[ev.name]);
    existing.push({
      hooks: [
        {
          type: 'command',
          command: formatNodeCommand(ev.script, ev.arg),
          timeout: ev.timeout,
          async: true,
        },
      ],
    });
    hooks[ev.name] = existing;
  }

  writeJsonFile(CLAUDE_SETTINGS_PATH, { ...data, hooks }, dryRun);
  console.log(`[ok] Claude Code hooks configured -> ${CLAUDE_SETTINGS_PATH}`);
}

function uninstallClaudeHooks(dryRun) {
  if (!fs.existsSync(CLAUDE_SETTINGS_PATH)) {
    console.log(`[skip] No Claude settings file at ${CLAUDE_SETTINGS_PATH}`);
    return;
  }
  const { data } = readJsonFileSafe(CLAUDE_SETTINGS_PATH);
  if (!data.hooks || typeof data.hooks !== 'object' || Array.isArray(data.hooks)) {
    console.log(`[skip] No Claude hooks found in ${CLAUDE_SETTINGS_PATH}`);
    return;
  }

  const nextHooks = {};
  let removedAny = false;
  for (const [eventName, entries] of Object.entries(data.hooks)) {
    const before = Array.isArray(entries) ? entries.length : 0;
    const cleaned = stripOfficeClaudeEntries(entries);
    if (cleaned.length !== before) removedAny = true;
    if (cleaned.length > 0) {
      nextHooks[eventName] = cleaned;
    }
  }

  if (!removedAny) {
    console.log(`[skip] No Agent Virtual Office hooks found in ${CLAUDE_SETTINGS_PATH}`);
    return;
  }

  const nextData = { ...data };
  if (Object.keys(nextHooks).length > 0) {
    nextData.hooks = nextHooks;
  } else {
    delete nextData.hooks;
  }

  writeJsonFile(CLAUDE_SETTINGS_PATH, nextData, dryRun);
  console.log(`[ok] Removed Claude Code hooks <- ${CLAUDE_SETTINGS_PATH}`);
}

function buildAgyHooksBlock() {
  return {
    SessionStart: [
      {
        type: 'command',
        command: formatNodeCommand('hooks/auto-launch.mjs', '--agy'),
        timeout: 8,
      },
    ],
    PreInvocation: [
      {
        type: 'command',
        command: formatNodeCommand('hooks/agy-emit.mjs', 'PreInvocation'),
        timeout: 3,
      },
    ],
    PostToolUse: [
      {
        matcher: '*',
        hooks: [
          {
            type: 'command',
            command: formatNodeCommand('hooks/agy-emit.mjs', 'PostToolUse'),
            timeout: 3,
          },
        ],
      },
    ],
    Stop: [
      {
        type: 'command',
        command: formatNodeCommand('hooks/agy-emit.mjs', 'Stop'),
        timeout: 3,
      },
    ],
  };
}

function installAgyHooks(dryRun) {
  const { data } = readJsonFileSafe(AGY_HOOKS_PATH);
  const nextData = {
    ...data,
    'agent-office': buildAgyHooksBlock(),
  };
  writeJsonFile(AGY_HOOKS_PATH, nextData, dryRun);
  console.log(`[ok] Antigravity (agy) hooks configured -> ${AGY_HOOKS_PATH}`);
}

function uninstallAgyHooks(dryRun) {
  if (!fs.existsSync(AGY_HOOKS_PATH)) {
    console.log(`[skip] No Antigravity hooks file at ${AGY_HOOKS_PATH}`);
    return;
  }
  const { data } = readJsonFileSafe(AGY_HOOKS_PATH);
  if (!Object.prototype.hasOwnProperty.call(data, 'agent-office')) {
    console.log(`[skip] No Agent Virtual Office hooks found in ${AGY_HOOKS_PATH}`);
    return;
  }
  const nextData = { ...data };
  delete nextData['agent-office'];
  writeJsonFile(AGY_HOOKS_PATH, nextData, dryRun);
  console.log(`[ok] Removed Antigravity (agy) hooks <- ${AGY_HOOKS_PATH}`);
}

function resolveTargets(flags) {
  if (flags.all) return { claude: true, agy: true };
  if (flags.claude || flags.agy) return { claude: flags.claude, agy: flags.agy };
  if (flags.uninstall) return { claude: true, agy: true };

  const hasClaude = fs.existsSync(CLAUDE_DIR) || commandExists('claude');
  const hasAgy = fs.existsSync(path.join(HOME, '.gemini')) || commandExists('agy');

  if (!hasClaude && !hasAgy) {
    return { claude: true, agy: true };
  }
  return { claude: hasClaude, agy: hasAgy };
}

function launchOffice() {
  const launcher = path.join(APP_DIR, 'hooks', 'auto-launch.mjs');
  const port = Number(process.env.AGENT_OFFICE_PORT || process.env.PORT || 3847);
  console.log(`[launch] Starting Agent Virtual Office at http://127.0.0.1:${port} ...`);
  const res = spawnSync(process.execPath, [launcher, '--no-session-event'], {
    cwd: APP_DIR,
    stdio: 'ignore',
    windowsHide: true,
    timeout: 12000,
  });
  if (res.error) {
    console.error(`[warn] Auto-launch failed (${res.error.message}). Run "npm start" manually.`);
  } else {
    console.log(`[ok] Virtual Office is running at http://127.0.0.1:${port}`);
  }
}

function main() {
  const flags = parseFlags(process.argv.slice(2));
  if (flags.help) {
    printHelp();
    return;
  }

  checkNodeVersion();

  console.log('=== Agent Virtual Office — Setup ===');
  console.log(`Install path: ${APP_DIR}`);

  const targets = resolveTargets(flags);

  try {
    if (flags.uninstall) {
      if (targets.claude) uninstallClaudeHooks(flags.dryRun);
      if (targets.agy) uninstallAgyHooks(flags.dryRun);
      console.log('\nDone. Hooks uninstalled cleanly.');
      return;
    }

    if (targets.claude) installClaudeHooks(flags.dryRun);
    if (targets.agy) installAgyHooks(flags.dryRun);

    if (!flags.noLaunch && !flags.dryRun) {
      launchOffice();
    } else if (flags.dryRun) {
      console.log('  [dry-run] skipped launching server/window');
    }

    console.log('\nAll set! Run `claude` or `agy` and your pixel agents will walk right in.');
    console.log('To undo hooks anytime: node setup.mjs --uninstall');
  } catch (err) {
    console.error(`[error] ${err.message}`);
    process.exit(1);
  }
}

main();
