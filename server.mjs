import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TranscriptWatcher } from './watcher.mjs';
import { AgyTranscriptWatcher } from './watcher-agy.mjs';
import { UsageTracker } from './usage-tracker.mjs';
import { isAgyPayload, normalizeAgyHook } from './agy-adapter.mjs';
import { TerminalManager } from './terminal.mjs';
import { CliRunner } from './cli-runner.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_DIR = path.join(__dirname, 'data');
const AQUARIUM_FILE = path.join(DATA_DIR, 'aquarium.json');
const PORT = Number(process.env.PORT || 3847);
const HOST = '127.0.0.1';

// Ephemeral per-boot cryptographic session token protecting the built-in local terminal
// TODO(security): Add Secure flag & __Host- prefix if ever deployed behind HTTPS; local loopback uses http://127.0.0.1.
const TERM_COOKIE_NAME = 'agent_office_term';
const TERM_TOKEN = crypto.randomBytes(32).toString('hex');
const ALLOWED_HOSTS = new Set([`127.0.0.1:${PORT}`, `localhost:${PORT}`]);
const ALLOWED_ORIGINS = new Set([`http://127.0.0.1:${PORT}`, `http://localhost:${PORT}`]);
const termManager = new TerminalManager();
const cliRunner = new CliRunner();

function parseCookie(req, name) {
  const header = req.headers.cookie;
  if (!header) return '';
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    if (part.slice(0, idx).trim() === name) return part.slice(idx + 1).trim();
  }
  return '';
}

function isAuthorizedTerminalRequest(req, requireOrigin = true) {
  const host = String(req.headers.host || '').toLowerCase();
  if (!ALLOWED_HOSTS.has(host)) return false;

  const provided = parseCookie(req, TERM_COOKIE_NAME);
  if (provided.length !== TERM_TOKEN.length) return false;
  try {
    if (!crypto.timingSafeEqual(Buffer.from(provided, 'utf8'), Buffer.from(TERM_TOKEN, 'utf8'))) {
      return false;
    }
  } catch {
    return false;
  }

  if (requireOrigin) {
    const origin = String(req.headers.origin || '').toLowerCase();
    if (!ALLOWED_ORIGINS.has(origin)) return false;
    if (req.headers['x-requested-with'] !== 'AgentOfficeTerminal') return false;
  }
  return true;
}

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
};

// --- Persistent Aquarium State (saved to data/aquarium.json) ---
function createDefaultAquarium() {
  const now = Date.now();
  return {
    coins: 120,
    totalFed: 0,
    autoFeed: false,
    cleanliness: 96,
    lighting: 'reef',
    decor: {
      bubbler: true,
      treasure: true,
      coral: true,
      clawdStatue: true,
      driftwood: true,
      clam: true,
      duckweed: true,
    },
    fish: [
      {
        id: 'fish-starter-1',
        species: 'clownfish',
        name: 'Nemo',
        xp: 12,
        hunger: 85,
        happiness: 92,
        adoptedAt: now,
      },
      {
        id: 'fish-starter-2',
        species: 'neon_tetra',
        name: 'Neon',
        xp: 8,
        hunger: 88,
        happiness: 90,
        adoptedAt: now,
      },
    ],
    updatedAt: now,
  };
}

function loadAquarium() {
  try {
    if (fs.existsSync(AQUARIUM_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(AQUARIUM_FILE, 'utf8'));
      if (parsed && Array.isArray(parsed.fish)) return parsed;
    }
  } catch {
    // fallback to default
  }
  const initial = createDefaultAquarium();
  saveAquariumToDisk(initial);
  return initial;
}

function saveAquariumToDisk(state) {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    state.updatedAt = Date.now();
    fs.writeFileSync(AQUARIUM_FILE, JSON.stringify(state, null, 2), 'utf8');
  } catch {
    // ignore disk write error
  }
}

let aquariumState = loadAquarium();

function awardAquariumCoins(amount) {
  aquariumState.coins = Math.min(99999, (aquariumState.coins || 0) + amount);
  saveAquariumToDisk(aquariumState);
  broadcast('aquarium', aquariumState);
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
};

const TOOL_STATUS_MAP = {
  Edit: { status: 'coding', label: 'Coding', icon: 'code' },
  Write: { status: 'coding', label: 'Writing file', icon: 'code' },
  NotebookEdit: { status: 'coding', label: 'Editing notebook', icon: 'code' },
  Read: { status: 'reading', label: 'Reading code', icon: 'book' },
  Glob: { status: 'reading', label: 'Scanning files', icon: 'search' },
  Grep: { status: 'reading', label: 'Searching code', icon: 'search' },
  Bash: { status: 'terminal', label: 'Running shell', icon: 'term' },
  WebFetch: { status: 'browsing', label: 'Fetching web', icon: 'web' },
  WebSearch: { status: 'browsing', label: 'Web search', icon: 'web' },
  Agent: { status: 'meeting', label: 'Spawning agent', icon: 'team' },
  Workflow: { status: 'meeting', label: 'Orchestrating', icon: 'team' },
  SendMessage: { status: 'meeting', label: 'Messaging team', icon: 'team' },
  AskUserQuestion: { status: 'permission', label: 'Asking user', icon: 'ask' },
  EnterPlanMode: { status: 'planning', label: 'Planning', icon: 'plan' },
  ExitPlanMode: { status: 'planning', label: 'Reviewing plan', icon: 'plan' },
  Skill: { status: 'reading', label: 'Loading skill', icon: 'book' },
};

const ROLE_NAMES = {
  lead: ['Makise Kurisu', 'Claude Chief', 'Architect', 'Main Dev'],
  explore: ['Scout', 'Explorer', 'Seeker', 'Tracker'],
  plan: ['Planner', 'Strategist', 'Blueprint'],
  reviewer: ['Reviewer', 'Auditor', 'Inspector'],
  coder: ['Neon Dev', 'Pixel Coder', 'Builder', 'Hacker'],
  devops: ['Bash Ops', 'Runner', 'Deployer'],
  subagent: ['Helper', 'Worker', 'Spark', 'Mochi', 'Kitsune', 'Byte'],
};

const agents = new Map();
const activityLog = [];
const recentCollabs = [];
const sseClients = new Set();
let totalToolsExecuted = 0;
let avatarCounter = 0;
let collabSeq = 1;
let demoRunning = false;
let demoInterval = null;
let demoCounter = 0;

// Permanent Future Gadget Lab residents (Makise Kurisu, Okabe Rintaro, Itaru "Daru" Hashida)
const RESIDENT_KURISU_ID = 'resident-kurisu';
const RESIDENT_OKABE_ID = 'resident-okabe';
const RESIDENT_DARU_ID = 'resident-daru';
function ensureResidentKurisu() {
  const now = Date.now();
  if (!agents.has(RESIDENT_KURISU_ID)) {
    agents.set(RESIDENT_KURISU_ID, {
      id: RESIDENT_KURISU_ID,
      sessionId: RESIDENT_KURISU_ID,
      parentId: null,
      name: 'Makise Kurisu',
      role: 'lead',
      provider: 'all',
      project: 'future-gadget-lab',
      model: '',
      status: 'idle',
      tool: '',
      detail: 'Ready in Future Gadget Lab',
      avatarIndex: 0,
      deskSlot: null,
      startedAt: 0,
      lastActiveAt: now,
      history: [],
      isDemo: false,
      isResident: true,
      source: 'resident',
    });
  }
  if (!agents.has(RESIDENT_OKABE_ID)) {
    agents.set(RESIDENT_OKABE_ID, {
      id: RESIDENT_OKABE_ID,
      sessionId: RESIDENT_OKABE_ID,
      parentId: null,
      name: 'Okabe Rintaro',
      role: 'lab_okabe',
      provider: 'all',
      project: 'future-gadget-lab',
      model: '',
      status: 'reading',
      tool: 'PhoneWave',
      detail: 'El Psy Kongroo...',
      avatarIndex: 6,
      deskSlot: null,
      startedAt: 1,
      lastActiveAt: now,
      history: [],
      isDemo: false,
      isResident: true,
      source: 'resident',
    });
  }
  if (!agents.has(RESIDENT_DARU_ID)) {
    agents.set(RESIDENT_DARU_ID, {
      id: RESIDENT_DARU_ID,
      sessionId: RESIDENT_DARU_ID,
      parentId: null,
      name: 'Itaru "Daru" Hashida',
      role: 'lab_daru',
      provider: 'all',
      project: 'future-gadget-lab',
      model: '',
      status: 'coding',
      tool: 'X68000',
      detail: 'Hacking SERN (X68000)',
      avatarIndex: 7,
      deskSlot: null,
      startedAt: 2,
      lastActiveAt: now,
      history: [],
      isDemo: false,
      isResident: true,
      source: 'resident',
    });
  }
  return agents.get(RESIDENT_KURISU_ID);
}
ensureResidentKurisu();

function hashStr(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = ((h << 5) - h + str.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

function summarizeToolInput(toolName, input) {
  if (!input || typeof input !== 'object') return toolName || 'Working';
  if (input.file_path) return `${toolName} ${path.basename(String(input.file_path))}`;
  if (input.command) {
    const cmd = String(input.command).trim().split('\n')[0];
    return `$ ${cmd.slice(0, 24)}${cmd.length > 24 ? '…' : ''}`;
  }
  if (input.pattern) return `${toolName} "${String(input.pattern).slice(0, 18)}"`;
  if (input.description) return String(input.description).slice(0, 26);
  if (input.query) return `Search "${String(input.query).slice(0, 16)}"`;
  if (input.url) {
    try { return `Fetch ${new URL(String(input.url)).hostname}`; } catch { return 'WebFetch'; }
  }
  return toolName || 'Working';
}

function inferRole(agentType, isSubagent) {
  if (!isSubagent) return 'lead';
  const t = String(agentType || '').toLowerCase();
  if (t.includes('explore')) return 'explore';
  if (t.includes('plan')) return 'plan';
  if (t.includes('review') || t.includes('security')) return 'reviewer';
  if (t.includes('bash') || t.includes('ops')) return 'devops';
  if (t.includes('general') || t.includes('code') || t.includes('claude')) return 'coder';
  return 'subagent';
}

function pickName(role, seedStr, customName, provider = 'claude') {
  if (customName) return customName.slice(0, 18);
  const leadPool = provider === 'agy'
    ? ['Makise Kurisu', 'Agy Lead', 'Gemini Chief', 'Gravity Lead']
    : ROLE_NAMES.lead;
  const pool = role === 'lead' ? leadPool : (ROLE_NAMES[role] || ROLE_NAMES.subagent);
  const used = new Set([...agents.values()].filter((a) => !a.isResident).map((a) => a.name));
  // Always give the primary Lead agent Makise Kurisu first when available
  if (role === 'lead' && !used.has(pool[0])) return pool[0];
  const start = hashStr(seedStr) % pool.length;
  for (let i = 0; i < pool.length; i++) {
    const candidate = pool[(start + i) % pool.length];
    if (!used.has(candidate)) return candidate;
  }
  return pool[start];
}

function pushLog(entry) {
  const agent = entry.agentId ? agents.get(entry.agentId) : null;
  activityLog.unshift({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    ts: Date.now(),
    provider: entry.provider || agent?.provider || 'claude',
    ...entry,
  });
  if (activityLog.length > 50) activityLog.length = 50;
}

function broadcast(eventType, payload) {
  const msg = `event: ${eventType}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(msg);
    } catch {
      sseClients.delete(res);
    }
  }
}

function pushCollab({ fromId, toId, type = 'handoff', label = 'SYNC', note = '' }) {
  if (!fromId || !toId || fromId === toId) return;
  const now = Date.now();
  recentCollabs.push({
    id: `c-${now.toString(36)}-${collabSeq++}`,
    fromId,
    toId,
    type,
    label,
    note,
    ts: now,
  });
  while (recentCollabs.length > 10) recentCollabs.shift();
}

function isKurisuLead(agent) {
  return Boolean(agent && (agent.avatarIndex === 0 || agent.role === 'lead' || agent.id === RESIDENT_KURISU_ID));
}

function getSnapshot() {
  ensureResidentKurisu();
  const now = Date.now();
  const realCount = [...agents.values()].filter((a) => !a.isDemo && !a.isResident).length;
  const sorted = [...agents.values()].sort((a, b) => {
    const aLead = isKurisuLead(a) ? 0 : 1;
    const bLead = isKurisuLead(b) ? 0 : 1;
    if (aLead !== bLead) return aLead - bLead;
    // Active live/demo Lead sorts ahead of idle resident fallback
    const aRes = a.isResident ? 1 : 0;
    const bRes = b.isResident ? 1 : 0;
    if (aRes !== bRes) return aRes - bRes;
    return a.startedAt - b.startedAt;
  });
  return {
    now,
    demoRunning,
    realCount,
    connectedClients: sseClients.size,
    totalToolsExecuted,
    agents: sorted,
    activityLog: activityLog.slice(0, 25),
    recentCollabs: recentCollabs.filter((c) => now - c.ts < 10_000),
  };
}

function upsertAgent(id, attrs = {}) {
  let agent = agents.get(id);
  const now = attrs.ts || Date.now();
  const isNew = !agent;
  if (!agent) {
    const provider = attrs.provider || (attrs.isDemo ? 'demo' : 'claude');
    let role = attrs.role || inferRole(attrs.agentType, Boolean(attrs.parentId));
    if (role === 'lead' && !attrs.isDemo) {
      const hasLead = [...agents.values()].some((a) => !a.isDemo && !a.isResident && a.provider === provider && a.role === 'lead');
      if (hasLead) {
        const wingRoles = ['coder', 'explore', 'devops', 'reviewer', 'subagent'];
        const usedRoles = new Set([...agents.values()].filter((a) => !a.isDemo && !a.isResident && a.provider === provider).map((a) => a.role));
        role = wingRoles.find((r) => !usedRoles.has(r)) || wingRoles[agents.size % wingRoles.length];
      }
    }
    agent = {
      id,
      sessionId: attrs.sessionId || id,
      parentId: attrs.parentId || null,
      name: pickName(role, id, attrs.customName, provider),
      role,
      provider,
      project: attrs.project || 'Workspace',
      model: attrs.model || '',
      status: attrs.status || 'idle',
      tool: attrs.tool || '',
      detail: attrs.detail || 'Ready in office',
      avatarIndex: attrs.avatarIndex ?? (role === 'lead' ? 0 : (1 + (avatarCounter++ % 5))),
      deskSlot: null,
      startedAt: now,
      lastActiveAt: now,
      history: [],
      isDemo: Boolean(attrs.isDemo),
      source: attrs.source || 'hook',
    };
    agents.set(id, agent);
  }

  if (attrs.project) agent.project = attrs.project;
  if (attrs.model) agent.model = attrs.model;
  if (attrs.status) agent.status = attrs.status;
  if (attrs.tool !== undefined) agent.tool = attrs.tool;
  if (attrs.detail !== undefined) agent.detail = attrs.detail;
  if (attrs.source) agent.source = attrs.source;
  if (attrs.provider && !agent.isDemo) agent.provider = attrs.provider;
  agent.lastActiveAt = Math.max(agent.lastActiveAt, now);

  if (attrs.recordAction) {
    agent.history.unshift({
      ts: now,
      status: agent.status,
      tool: agent.tool,
      detail: agent.detail,
    });
    if (agent.history.length > 15) agent.history.length = 15;
  }

  return { agent, isNew };
}

function handleHookPayload(rawPayload) {
  const payload = isAgyPayload(rawPayload) ? normalizeAgyHook(rawPayload) : rawPayload;
  const eventName = payload.hookEvent || payload.hook_event_name || '';
  const sessionId = payload.session_id || 'local-session';
  const subagentId = payload.agent_id || payload.subagent_id || null;
  const agentKey = subagentId ? `${sessionId}:${subagentId}` : sessionId;
  const cwd = payload.cwd || '';
  const project = cwd ? path.basename(cwd) : undefined;
  const now = Date.now();

  const hookProvider = payload._agy ? 'agy' : 'claude';
  // If a real hook arrives while demo is running, stop demo cleanly so real agents shine
  if (demoRunning) {
    stopDemo(false);
  }

  const recordToolUse = () => {
    const toolName = payload.tool_name || 'Tool';
    const mapped = TOOL_STATUS_MAP[toolName] || { status: 'coding', label: toolName };
    const detail = summarizeToolInput(toolName, payload.tool_input);
    totalToolsExecuted++;
    awardAquariumCoins(5);
    const { agent } = upsertAgent(agentKey, {
      sessionId,
      parentId: subagentId ? sessionId : null,
      project,
      status: mapped.status,
      tool: toolName,
      detail,
      source: 'hook',
      ts: now,
      recordAction: true,
    });
    pushLog({ agentId: agent.id, agentName: agent.name, status: mapped.status, text: detail });
    if (['SendMessage', 'send_message', 'Agent', 'Task', 'invoke_subagent'].includes(toolName)) {
      const peer = [...agents.values()].find(
        (a) => a.id !== agent.id && (a.sessionId === sessionId || a.project === project) && a.status !== 'leaving'
      );
      if (peer) {
        pushCollab({ fromId: agent.id, toId: peer.id, type: 'sync', label: 'MSG', note: 'Syncing with team' });
      }
    }
  };

  switch (eventName) {
    case 'SessionStart': {
      const { agent } = upsertAgent(agentKey, {
        sessionId,
        project,
        provider: hookProvider,
        role: 'lead',
        status: 'idle',
        detail: 'Arrived at office',
        source: 'hook',
        ts: now,
        recordAction: true,
      });
      pushLog({ agentId: agent.id, agentName: agent.name, status: 'idle', text: `joined (${agent.project})` });
      break;
    }

    case 'SessionEnd': {
      const existing = agents.get(agentKey);
      if (existing) {
        existing.status = 'leaving';
        existing.detail = 'Heading home';
        existing.lastActiveAt = now;
        pushLog({ agentId: existing.id, agentName: existing.name, status: 'leaving', text: 'ended session' });
        setTimeout(() => {
          agents.delete(agentKey);
          broadcast('state', getSnapshot());
        }, 4500);
      }
      break;
    }

    case 'UserPromptSubmit': {
      const promptSnippet = payload.prompt ? String(payload.prompt).trim().slice(0, 34) : 'Thinking...';
      const { agent } = upsertAgent(agentKey, {
        sessionId,
        project,
        role: subagentId ? 'subagent' : 'lead',
        status: 'thinking',
        tool: 'Prompt',
        detail: promptSnippet,
        source: 'hook',
        ts: now,
        recordAction: true,
      });
      pushLog({ agentId: agent.id, agentName: agent.name, status: 'thinking', text: `received prompt: "${promptSnippet}"` });
      break;
    }

    case 'PreToolUse': {
      recordToolUse();
      break;
    }

    case 'PostToolUse': {
      // agy has no PreToolUse hook (it would gate tool calls), so its tool activity is recorded on PostToolUse
      if (payload._agy) {
        recordToolUse();
        break;
      }
      const existing = agents.get(agentKey);
      if (existing) {
        existing.status = 'thinking';
        existing.detail = `Done: ${payload.tool_name || existing.tool || 'tool'}`;
        existing.lastActiveAt = now;
      }
      break;
    }

    case 'PostToolUseFailure': {
      const toolName = payload.tool_name || 'Tool';
      const { agent } = upsertAgent(agentKey, {
        sessionId,
        parentId: subagentId ? sessionId : null,
        project,
        status: 'error',
        tool: toolName,
        detail: `Failed: ${toolName}`,
        source: 'hook',
        ts: now,
        recordAction: true,
      });
      pushLog({ agentId: agent.id, agentName: agent.name, status: 'error', text: `${toolName} failed` });
      break;
    }

    case 'SubagentStart': {
      const subId = payload.agent_id || payload.subagent_id || `sub-${Date.now().toString(36)}`;
      const key = `${sessionId}:${subId}`;
      const agentType = payload.agent_type || payload.subagent_type || 'subagent';
      const desc = payload.description || `${agentType} task`;
      const role = inferRole(agentType, true);
      const { agent } = upsertAgent(key, {
        sessionId,
        parentId: sessionId,
        project,
        role,
        agentType,
        customName: payload.agent_name || undefined,
        status: role === 'explore' ? 'reading' : role === 'plan' ? 'planning' : 'coding',
        tool: 'Subagent',
        detail: String(desc).slice(0, 30),
        source: 'hook',
        ts: now,
        recordAction: true,
      });
      pushLog({ agentId: agent.id, agentName: agent.name, status: 'meeting', text: `spawned (${agentType}): ${desc}` });
      if (agents.has(sessionId)) {
        pushCollab({ fromId: sessionId, toId: agent.id, type: 'handoff', label: 'TASK', note: 'Delegating task!' });
      }
      break;
    }

    case 'SubagentStop': {
      const subId = payload.agent_id || payload.subagent_id;
      const key = subId ? `${sessionId}:${subId}` : null;
      const existing = key ? agents.get(key) : [...agents.values()].find((a) => a.parentId === sessionId && a.status !== 'leaving');
      if (existing) {
        existing.status = 'leaving';
        existing.detail = 'Mission complete';
        existing.lastActiveAt = now;
        pushLog({ agentId: existing.id, agentName: existing.name, status: 'done', text: 'finished subagent task' });
        if (agents.has(sessionId)) {
          pushCollab({ fromId: existing.id, toId: sessionId, type: 'done', label: 'DONE', note: 'Task wrapped!' });
        }
        setTimeout(() => {
          agents.delete(existing.id);
          broadcast('state', getSnapshot());
        }, 5500);
      }
      break;
    }

    case 'PermissionRequest': {
      const toolName = payload.tool_name || 'Action';
      const { agent } = upsertAgent(agentKey, {
        sessionId,
        parentId: subagentId ? sessionId : null,
        project,
        status: 'permission',
        tool: toolName,
        detail: `Need OK: ${toolName}`,
        source: 'hook',
        ts: now,
        recordAction: true,
      });
      pushLog({ agentId: agent.id, agentName: agent.name, status: 'permission', text: `waiting approval for ${toolName}` });
      break;
    }

    case 'Stop':
    case 'TeammateIdle': {
      const existing = agents.get(agentKey);
      if (existing) {
        existing.status = 'done';
        existing.tool = '';
        existing.detail = 'Task complete ✓';
        existing.lastActiveAt = now;
        pushLog({ agentId: existing.id, agentName: existing.name, status: 'done', text: 'completed turn — coffee break!' });
      }
      break;
    }

    case 'Thinking': {
      upsertAgent(agentKey, {
        sessionId,
        project,
        provider: hookProvider,
        status: 'thinking',
        detail: 'Thinking...',
        source: 'hook',
        ts: now,
      });
      break;
    }

    default: {
      upsertAgent(agentKey, {
        sessionId,
        project,
        status: 'thinking',
        detail: eventName || 'Active',
        source: 'hook',
        ts: now,
      });
    }
  }

  if (payload._agy) {
    const a = agents.get(agentKey);
    if (a) {
      a.source = 'agy-hook';
      a.provider = 'agy';
    }
  }

  broadcast('state', getSnapshot());
}

function handleTranscriptEvent(ev) {
  const provider = ev.provider || 'claude';
  const agentKey = ev.agentId ? `${ev.sessionId}:${ev.agentId}` : ev.sessionId;
  const existing = agents.get(agentKey);

  // If a hook updated this agent within the last 3 seconds, trust the hook as higher-precision
  if (existing && (existing.source === 'hook' || existing.source === 'agy-hook') && Date.now() - existing.lastActiveAt < 3000) {
    return;
  }

  // On initial replay, if the event is older than 60s, show them calmly resting in lounge
  const ageMs = Date.now() - (ev.ts || Date.now());
  const isStaleReplay = ev.isReplay && ageMs > 45_000;

  if (ev.kind === 'tool_use') {
    const mapped = TOOL_STATUS_MAP[ev.tool] || { status: 'coding' };
    if (!ev.isReplay) totalToolsExecuted++;
    const { agent } = upsertAgent(agentKey, {
      sessionId: ev.sessionId,
      parentId: ev.agentId ? ev.sessionId : null,
      project: ev.project,
      model: ev.model,
      provider,
      role: ev.agentId ? inferRole(ev.subagentType, true) : 'lead',
      status: isStaleReplay ? 'idle' : mapped.status,
      tool: isStaleReplay ? '' : ev.tool,
      detail: isStaleReplay ? 'Resting in lounge' : ev.detail,
      source: 'transcript',
      ts: ev.ts,
      recordAction: !ev.isReplay,
    });
    if (!ev.isReplay) {
      pushLog({ agentId: agent.id, agentName: agent.name, provider, status: mapped.status, text: ev.detail });
    }
  } else if (ev.kind === 'user_prompt') {
    upsertAgent(agentKey, {
      sessionId: ev.sessionId,
      parentId: ev.agentId ? ev.sessionId : null,
      project: ev.project,
      provider,
      status: isStaleReplay ? 'idle' : 'thinking',
      detail: isStaleReplay ? 'Coffee break' : (ev.detail || 'Thinking...'),
      source: 'transcript',
      ts: ev.ts,
    });
  } else if (ev.kind === 'thinking') {
    upsertAgent(agentKey, {
      sessionId: ev.sessionId,
      parentId: ev.agentId ? ev.sessionId : null,
      project: ev.project,
      model: ev.model,
      provider,
      status: isStaleReplay ? 'idle' : 'thinking',
      detail: isStaleReplay ? 'Chilling' : 'Deep thinking...',
      source: 'transcript',
      ts: ev.ts,
    });
  } else if (ev.kind === 'turn_done' || ev.kind === 'tool_done') {
    upsertAgent(agentKey, {
      sessionId: ev.sessionId,
      parentId: ev.agentId ? ev.sessionId : null,
      project: ev.project,
      model: ev.model,
      provider,
      status: isStaleReplay ? 'idle' : (ev.kind === 'turn_done' ? 'done' : 'thinking'),
      detail: isStaleReplay ? 'Idle in office' : (ev.kind === 'turn_done' ? 'Done ✓' : 'Processing...'),
      source: 'transcript',
      ts: ev.ts,
    });
  }

  broadcast('state', getSnapshot());
}

// --- Demo Mode Director (role-authentic tasks per office wing!) ---
const DEMO_CAST = [
  { id: 'demo-opus',  name: 'Makise Kurisu', role: 'lead',     avatarIndex: 0, project: 'agent-office' },
  { id: 'demo-neon',  name: 'Neon Coder', role: 'coder',    avatarIndex: 1, project: 'agent-office' },
  { id: 'demo-scout', name: 'Scout',      role: 'explore',  avatarIndex: 2, project: 'agent-office' },
  { id: 'demo-ops',   name: 'Bash Ops',   role: 'devops',   avatarIndex: 3, project: 'agent-office' },
  { id: 'demo-qa',    name: 'Pixel QA',   role: 'reviewer', avatarIndex: 4, project: 'agent-office' },
];

const DEMO_ACTIONS_BY_ROLE = {
  lead: [
    { status: 'planning', tool: 'Plan',  detail: 'Drafting architecture' },
    { status: 'meeting',  tool: 'Agent', detail: 'Syncing subagents' },
    { status: 'thinking', tool: 'Plan',  detail: 'Reviewing roadmap' },
    { status: 'coding',   tool: 'Edit',  detail: 'Design system spec' },
    { status: 'idle',     tool: '',      detail: 'Espresso break' },
  ],
  coder: [
    { status: 'coding',   tool: 'Edit',  detail: 'Edit renderer.js' },
    { status: 'coding',   tool: 'Write', detail: 'Write sprites.js' },
    { status: 'coding',   tool: 'Edit',  detail: 'Fix A* pathfinding' },
    { status: 'meeting',  tool: 'Agent', detail: 'Whiteboard sync' },
    { status: 'done',     tool: '',      detail: 'Feature shipped ✓' },
    { status: 'idle',     tool: '',      detail: 'Arcade break' },
  ],
  explore: [
    { status: 'reading',  tool: 'Grep',      detail: 'Grep "findPath"' },
    { status: 'reading',  tool: 'Glob',      detail: 'Scan src/**/*.js' },
    { status: 'reading',  tool: 'Read',      detail: 'Read server.mjs' },
    { status: 'browsing', tool: 'WebSearch', detail: 'Search "pixel art"' },
    { status: 'idle',     tool: '',          detail: 'Coffee break' },
  ],
  devops: [
    { status: 'terminal', tool: 'Bash', detail: '$ npm test' },
    { status: 'terminal', tool: 'Bash', detail: '$ git push origin' },
    { status: 'terminal', tool: 'Bash', detail: '$ docker build .' },
    { status: 'done',     tool: '',     detail: 'CI pipeline green ✓' },
    { status: 'idle',     tool: '',     detail: 'Coffee break' },
  ],
  reviewer: [
    { status: 'reading',  tool: 'Read', detail: 'Audit diff & hooks' },
    { status: 'coding',   tool: 'Edit', detail: 'Verify test suite' },
    { status: 'error',    tool: 'Test', detail: 'Found edge case!' },
    { status: 'done',     tool: '',     detail: 'PR approved ✓' },
    { status: 'idle',     tool: '',     detail: 'Lounge break' },
  ],
};

function pickDemoAction(role) {
  const pool = DEMO_ACTIONS_BY_ROLE[role] || DEMO_ACTIONS_BY_ROLE.coder;
  return pool[Math.floor(Math.random() * pool.length)];
}

const DEMO_COLLAB_BEATS = [
  { from: 'demo-opus',  to: 'demo-neon',  type: 'handoff', label: 'SPEC',  note: 'Spec ready!',     log: 'handed design spec to Neon Coder' },
  { from: 'demo-qa',    to: 'demo-neon',  type: 'review',  label: 'DIFF',  note: 'Pair review?',    log: 'walked over to pair-review with Neon Coder' },
  { from: 'demo-scout', to: 'demo-opus',  type: 'handoff', label: 'FIND',  note: 'Found the file!', log: 'sent codebase findings to Lead' },
  { from: 'demo-ops',   to: 'demo-opus',  type: 'done',    label: 'BUILD', note: 'Build is green!', log: 'pinged Lead: CI build green' },
  { from: 'demo-neon',  to: 'demo-qa',    type: 'handoff', label: 'PR',    note: 'Ready for QA!',   log: 'tossed PR over to Pixel QA' },
  { from: 'demo-opus',  to: 'demo-scout', type: 'huddle',  label: 'SYNC',  note: 'Quick huddle!',   log: 'started a Design Loft huddle with Scout' },
];

function startDemo() {
  if (demoRunning) return;
  demoRunning = true;
  for (const member of DEMO_CAST) {
    const pool = DEMO_ACTIONS_BY_ROLE[member.role] || DEMO_ACTIONS_BY_ROLE.coder;
    const act = pool[0]; // Start everyone working in their own wing!
    upsertAgent(member.id, {
      sessionId: 'demo-session',
      parentId: member.role === 'lead' ? null : 'demo-opus',
      customName: member.name,
      role: member.role,
      project: member.project,
      avatarIndex: member.avatarIndex,
      status: act.status,
      tool: act.tool,
      detail: act.detail,
      isDemo: true,
      source: 'demo',
      recordAction: true,
    });
  }
  pushLog({ agentId: 'demo-opus', agentName: 'Demo Team', status: 'meeting', text: '5 specialists clocked into their wings!' });
  broadcast('state', getSnapshot());

  // Kickoff collaboration packet right after agents enter
  setTimeout(() => {
    if (!demoRunning) return;
    if (agents.has('demo-opus') && agents.has('demo-neon')) {
      pushCollab({ fromId: 'demo-opus', toId: 'demo-neon', type: 'handoff', label: 'SPEC', note: 'Kickoff spec!' });
      broadcast('state', getSnapshot());
    }
  }, 1600);

  let demoTick = 0;
  demoInterval = setInterval(() => {
    if (!demoRunning) return;
    const demoAgents = [...agents.values()].filter((a) => a.isDemo);
    if (demoAgents.length === 0) return;
    demoTick++;

    // Every 3rd beat (~33%), trigger a synchronized team collaboration moment!
    if (demoTick % 3 === 0) {
      const beat = DEMO_COLLAB_BEATS[Math.floor(Math.random() * DEMO_COLLAB_BEATS.length)];
      const from = agents.get(beat.from);
      const to = agents.get(beat.to);
      if (from && to) {
        pushCollab({ fromId: from.id, toId: to.id, type: beat.type, label: beat.label, note: beat.note });
        from.lastActiveAt = Date.now();
        to.lastActiveAt = Date.now();
        pushLog({ agentId: from.id, agentName: from.name, provider: 'demo', status: 'meeting', text: beat.log });
        broadcast('state', getSnapshot());
        return;
      }
    }

    const picked = demoAgents[Math.floor(Math.random() * demoAgents.length)];
    const act = pickDemoAction(picked.role);
    picked.status = act.status;
    picked.tool = act.tool;
    picked.detail = act.detail;
    picked.lastActiveAt = Date.now();
    picked.history.unshift({ ts: Date.now(), status: act.status, tool: act.tool, detail: act.detail });
    if (picked.history.length > 15) picked.history.length = 15;
    if (act.tool) totalToolsExecuted++;
    pushLog({ agentId: picked.id, agentName: picked.name, status: act.status, text: act.detail });
    broadcast('state', getSnapshot());
  }, 3200);
}

function stopDemo(doBroadcast = true) {
  demoRunning = false;
  if (demoInterval) {
    clearInterval(demoInterval);
    demoInterval = null;
  }
  for (const [id, agent] of agents.entries()) {
    if (agent.isDemo) agents.delete(id);
  }
  if (doBroadcast) broadcast('state', getSnapshot());
}

function spawnExtraDemoAgent() {
  if (!demoRunning) demoRunning = true;
  demoCounter++;
  const roles = ['coder', 'explore', 'reviewer', 'devops', 'plan', 'subagent'];
  const role = roles[demoCounter % roles.length];
  const id = `demo-sub-${demoCounter}`;
  const act = pickDemoAction(role);
  const { agent } = upsertAgent(id, {
    sessionId: 'demo-session',
    parentId: 'demo-opus',
    role,
    project: 'vibe-code',
    status: act.status,
    tool: act.tool,
    detail: act.detail,
    isDemo: true,
    source: 'demo',
    recordAction: true,
  });
  pushLog({ agentId: agent.id, agentName: agent.name, status: 'meeting', text: `walked into ${role} wing` });
  broadcast('state', getSnapshot());
  return agent;
}

// Lifecycle sweeper: smoothly transition finished/quiet agents to idle coffee breaks
setInterval(() => {
  const now = Date.now();
  let changed = false;
  for (const [id, agent] of agents.entries()) {
    if (agent.isDemo || agent.isResident) continue;
    const idleFor = now - agent.lastActiveAt;

    if (agent.status === 'done' && idleFor > 6000) {
      agent.status = 'idle';
      agent.detail = 'Coffee break';
      changed = true;
    } else if (agent.status === 'error' && idleFor > 10000) {
      agent.status = 'idle';
      agent.detail = 'Recovering...';
      changed = true;
    } else if (['coding', 'reading', 'terminal', 'browsing', 'thinking', 'planning', 'meeting'].includes(agent.status) && idleFor > 25000) {
      agent.status = 'idle';
      agent.tool = '';
      agent.detail = 'Taking a breather';
      changed = true;
    } else if (agent.parentId && idleFor > 120_000) {
      agents.delete(id);
      changed = true;
    } else if (!agent.parentId && idleFor > 20 * 60_000) {
      agents.delete(id);
      changed = true;
    }
  }
  if (changed) broadcast('state', getSnapshot());
}, 2500);

// SSE heartbeat
setInterval(() => {
  for (const res of sseClients) {
    try { res.write(': ping\n\n'); } catch { sseClients.delete(res); }
  }
}, 15000);

function readBody(req) {
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (c) => {
      raw += c;
      if (raw.length > 512 * 1024) req.destroy();
    });
    req.on('end', () => {
      try { resolve(raw ? JSON.parse(raw) : {}); } catch { resolve({}); }
    });
    req.on('error', () => resolve({}));
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${HOST}:${PORT}`);

  if (req.method === 'GET' && url.pathname === '/api/state') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(getSnapshot()));
    return;
  }

  if (req.method === 'GET' && url.pathname === '/api/usage') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...SECURITY_HEADERS });
    res.end(JSON.stringify(usageTracker.getSnapshot()));
    return;
  }

  if (req.method === 'GET' && url.pathname === '/api/events') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    });
    sseClients.add(res);
    res.write(`event: state\ndata: ${JSON.stringify(getSnapshot())}\n\n`);
    res.write(`event: aquarium\ndata: ${JSON.stringify(aquariumState)}\n\n`);
    res.write(`event: usage\ndata: ${JSON.stringify(usageTracker.getSnapshot())}\n\n`);
    req.on('close', () => sseClients.delete(res));
    return;
  }

  if (req.method === 'GET' && url.pathname === '/api/aquarium') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(aquariumState));
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/aquarium/save') {
    const body = await readBody(req);
    if (body && Array.isArray(body.fish)) {
      aquariumState = {
        coins: Math.max(0, Math.min(99999, Number(body.coins ?? aquariumState.coins) || 0)),
        totalFed: Math.max(0, Number(body.totalFed ?? aquariumState.totalFed) || 0),
        autoFeed: Boolean(body.autoFeed),
        cleanliness: Math.max(0, Math.min(100, Number(body.cleanliness ?? aquariumState.cleanliness ?? 96))),
        lighting: ['reef', 'warm', 'deep', 'sakura'].includes(body.lighting) ? body.lighting : (aquariumState.lighting || 'reef'),
        decor: {
          bubbler: body.decor?.bubbler ?? true,
          treasure: body.decor?.treasure ?? true,
          coral: body.decor?.coral ?? true,
          clawdStatue: body.decor?.clawdStatue ?? true,
          driftwood: body.decor?.driftwood ?? true,
          clam: body.decor?.clam ?? true,
          duckweed: body.decor?.duckweed ?? true,
        },
        fish: body.fish.slice(0, 30).map((f) => ({
          id: String(f.id || `fish-${Date.now()}`),
          species: String(f.species || 'clownfish'),
          name: String(f.name || 'Bubbles').slice(0, 18),
          xp: Math.max(0, Math.min(9999, Number(f.xp) || 0)),
          hunger: Math.max(0, Math.min(100, Number(f.hunger ?? 80))),
          happiness: Math.max(0, Math.min(100, Number(f.happiness ?? 85))),
          adoptedAt: Number(f.adoptedAt) || Date.now(),
        })),
        updatedAt: Date.now(),
      };
      saveAquariumToDisk(aquariumState);
      broadcast('aquarium', aquariumState);
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, state: aquariumState }));
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/hook') {
    const body = await readBody(req);
    handleHookPayload(body);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end('{"ok":true}');
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/demo/toggle') {
    if (demoRunning) stopDemo();
    else startDemo();
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ demoRunning }));
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/demo/spawn') {
    const agent = spawnExtraDemoAgent();
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, agent }));
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/clear-demo') {
    stopDemo();
    res.writeHead(200, { 'Content-Type': 'application/json', ...SECURITY_HEADERS });
    res.end('{"ok":true}');
    return;
  }

  // --- Built-In Studio Terminal API (strictly localhost + HttpOnly cookie + Same-Origin) ---
  if (url.pathname.startsWith('/api/term/')) {
    const isGet = req.method === 'GET';
    if (!isAuthorizedTerminalRequest(req, !isGet)) {
      res.writeHead(403, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...SECURITY_HEADERS });
      res.end('{"ok":false,"error":"Forbidden"}');
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/term/session') {
      const body = await readBody(req);
      const session = termManager.getOrCreateDefault(body?.cwd);
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...SECURITY_HEADERS });
      res.end(JSON.stringify({ ok: true, id: session.id, cwd: session.cwd, alive: session.alive }));
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/term/stream') {
      const id = url.searchParams.get('id') || '';
      if (!id || !termManager.sessions.has(id)) {
        res.writeHead(404, { 'Content-Type': 'application/json', ...SECURITY_HEADERS });
        res.end('{"ok":false,"error":"Unknown session"}');
        return;
      }
      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-store',
        Connection: 'keep-alive',
        ...SECURITY_HEADERS,
      });
      termManager.attachClient(id, res);
      req.on('close', () => termManager.detachClient(id, res));
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/term/input') {
      const body = await readBody(req);
      const result = termManager.sendCommand(String(body?.id || ''), String(body?.command ?? ''));
      res.writeHead(result.ok ? 200 : 400, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...SECURITY_HEADERS });
      res.end(JSON.stringify(result));
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/term/clear') {
      const body = await readBody(req);
      const ok = termManager.clearBacklog(String(body?.id || ''));
      res.writeHead(ok ? 200 : 404, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...SECURITY_HEADERS });
      res.end(JSON.stringify({ ok }));
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/term/restart') {
      const body = await readBody(req);
      const session = termManager.restartSession(String(body?.id || ''));
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...SECURITY_HEADERS });
      res.end(JSON.stringify({ ok: true, id: session.id, cwd: session.cwd, alive: session.alive }));
      return;
    }

    res.writeHead(405, { 'Content-Type': 'application/json', ...SECURITY_HEADERS });
    res.end('{"ok":false,"error":"Method not allowed"}');
    return;
  }

  // --- Built-In AGY / Claude Streaming CLI API (same strict localhost + cookie + origin guards) ---
  if (url.pathname.startsWith('/api/cli/')) {
    const isGet = req.method === 'GET';
    if (!isAuthorizedTerminalRequest(req, !isGet)) {
      res.writeHead(403, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...SECURITY_HEADERS });
      res.end('{"ok":false,"error":"Forbidden"}');
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/cli/stream') {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-store',
        Connection: 'keep-alive',
        ...SECURITY_HEADERS,
      });
      cliRunner.attachClient(res);
      req.on('close', () => cliRunner.detachClient(res));
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/cli/send') {
      const body = await readBody(req);
      const result = cliRunner.sendPrompt(String(body?.provider || 'agy'), String(body?.prompt ?? ''), body?.cwd);
      res.writeHead(result.ok ? 200 : 400, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...SECURITY_HEADERS });
      res.end(JSON.stringify(result));
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/cli/stop') {
      const body = await readBody(req);
      const result = cliRunner.stop(String(body?.provider || 'agy'));
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...SECURITY_HEADERS });
      res.end(JSON.stringify(result));
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/cli/reset') {
      const body = await readBody(req);
      const result = cliRunner.resetConversation(String(body?.provider || 'agy'));
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...SECURITY_HEADERS });
      res.end(JSON.stringify(result));
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/cli/cwd') {
      const body = await readBody(req);
      const result = cliRunner.setCwd(String(body?.provider || 'agy'), String(body?.cwd || ''));
      res.writeHead(result.ok ? 200 : 400, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...SECURITY_HEADERS });
      res.end(JSON.stringify(result));
      return;
    }

    res.writeHead(405, { 'Content-Type': 'application/json', ...SECURITY_HEADERS });
    res.end('{"ok":false,"error":"Method not allowed"}');
    return;
  }

  // Static file serving
  let reqPath = url.pathname === '/' ? '/index.html' : url.pathname;
  const safePath = path.normalize(reqPath).replace(/^(\.\.[/\\])+/, '').replace(/^[/\\]+/, '');
  const filePath = path.resolve(PUBLIC_DIR, safePath);
  if (filePath !== PUBLIC_DIR && !filePath.startsWith(PUBLIC_DIR + path.sep)) {
    res.writeHead(403, SECURITY_HEADERS);
    res.end('Forbidden');
    return;
  }

  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(404, SECURITY_HEADERS);
      res.end('Not found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    const isEmbeddedGame = url.pathname.startsWith('/games/');
    const headers = {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
      'Accept-Ranges': 'bytes',
      ...SECURITY_HEADERS,
      ...(isEmbeddedGame ? { 'X-Frame-Options': 'SAMEORIGIN' } : {}),
    };
    if (url.pathname === '/' || url.pathname === '/index.html') {
      headers['Set-Cookie'] = `${TERM_COOKIE_NAME}=${TERM_TOKEN}; HttpOnly; SameSite=Strict; Path=/`;
    }
    const rangeHeader = req.headers.range;
    if (rangeHeader && content.length > 0) {
      const m = /^bytes=(\d*)-(\d*)$/.exec(String(rangeHeader).trim());
      if (m) {
        const start = m[1] ? parseInt(m[1], 10) : Math.max(0, content.length - parseInt(m[2] || '0', 10));
        const end = m[2] ? Math.min(content.length - 1, parseInt(m[2], 10)) : content.length - 1;
        if (!Number.isNaN(start) && !Number.isNaN(end) && start <= end && start < content.length) {
          const chunk = content.subarray(start, end + 1);
          res.writeHead(206, {
            ...headers,
            'Content-Range': `bytes ${start}-${end}/${content.length}`,
            'Content-Length': chunk.length,
          });
          res.end(chunk);
          return;
        }
      }
    }
    headers['Content-Length'] = content.length;
    res.writeHead(200, headers);
    res.end(content);
  });
});

process.on('SIGINT', () => { termManager.closeAll(); cliRunner.stopAll(); process.exit(0); });
process.on('SIGTERM', () => { termManager.closeAll(); cliRunner.stopAll(); process.exit(0); });
process.on('exit', () => { termManager.closeAll(); cliRunner.stopAll(); });

const watcher = new TranscriptWatcher(handleTranscriptEvent);
watcher.start();
const agyWatcher = new AgyTranscriptWatcher(handleTranscriptEvent);
agyWatcher.start();
const usageTracker = new UsageTracker((usageSnapshot) => {
  broadcast('usage', usageSnapshot);
});
usageTracker.start();

server.listen(PORT, HOST, () => {
  console.log(`\n  [Agent Virtual Office] running at http://${HOST}:${PORT}`);
  console.log(`  Watching Claude Code sessions + hooks...\n`);
});
