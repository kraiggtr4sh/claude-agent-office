import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TranscriptWatcher } from './watcher.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, 'public');
const PORT = Number(process.env.PORT || 3847);
const HOST = '127.0.0.1';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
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
  lead: ['Opus Lead', 'Claude Chief', 'Architect', 'Main Dev'],
  explore: ['Scout', 'Explorer', 'Seeker', 'Tracker'],
  plan: ['Planner', 'Strategist', 'Blueprint'],
  reviewer: ['Reviewer', 'Auditor', 'Inspector'],
  coder: ['Neon Dev', 'Pixel Coder', 'Builder', 'Hacker'],
  devops: ['Bash Ops', 'Runner', 'Deployer'],
  subagent: ['Helper', 'Worker', 'Spark', 'Mochi', 'Kitsune', 'Byte'],
};

const agents = new Map();
const activityLog = [];
const sseClients = new Set();
let totalToolsExecuted = 0;
let avatarCounter = 0;
let demoRunning = false;
let demoInterval = null;
let demoCounter = 0;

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

function pickName(role, seedStr, customName) {
  if (customName) return customName.slice(0, 18);
  const pool = ROLE_NAMES[role] || ROLE_NAMES.subagent;
  return pool[hashStr(seedStr) % pool.length];
}

function pushLog(entry) {
  activityLog.unshift({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    ts: Date.now(),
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

function getSnapshot() {
  const realCount = [...agents.values()].filter((a) => !a.isDemo).length;
  return {
    now: Date.now(),
    demoRunning,
    realCount,
    connectedClients: sseClients.size,
    totalToolsExecuted,
    agents: [...agents.values()].sort((a, b) => a.startedAt - b.startedAt),
    activityLog: activityLog.slice(0, 25),
  };
}

function upsertAgent(id, attrs = {}) {
  let agent = agents.get(id);
  const now = attrs.ts || Date.now();
  const isNew = !agent;
  if (!agent) {
    const role = attrs.role || inferRole(attrs.agentType, Boolean(attrs.parentId));
    agent = {
      id,
      sessionId: attrs.sessionId || id,
      parentId: attrs.parentId || null,
      name: pickName(role, id, attrs.customName),
      role,
      project: attrs.project || 'Workspace',
      model: attrs.model || '',
      status: attrs.status || 'idle',
      tool: attrs.tool || '',
      detail: attrs.detail || 'Ready in office',
      avatarIndex: attrs.avatarIndex ?? (avatarCounter++ % 6),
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

function handleHookPayload(payload) {
  const eventName = payload.hookEvent || payload.hook_event_name || '';
  const sessionId = payload.session_id || 'local-session';
  const subagentId = payload.agent_id || payload.subagent_id || null;
  const agentKey = subagentId ? `${sessionId}:${subagentId}` : sessionId;
  const cwd = payload.cwd || '';
  const project = cwd ? path.basename(cwd) : undefined;
  const now = Date.now();

  // If a real Claude hook arrives while demo is running, stop demo cleanly so real agents shine
  if (demoRunning) {
    stopDemo(false);
  }

  switch (eventName) {
    case 'SessionStart': {
      const { agent } = upsertAgent(agentKey, {
        sessionId,
        project,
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
      const toolName = payload.tool_name || 'Tool';
      const mapped = TOOL_STATUS_MAP[toolName] || { status: 'coding', label: toolName };
      const detail = summarizeToolInput(toolName, payload.tool_input);
      totalToolsExecuted++;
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
      break;
    }

    case 'PostToolUse': {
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
      break;
    }

    case 'SubagentStop': {
      const subId = payload.agent_id || payload.subagent_id;
      const key = subId ? `${sessionId}:${subId}` : null;
      const existing = key ? agents.get(key) : [...agents.values()].find((a) => a.parentId === sessionId && a.status !== 'leaving');
      if (existing) {
        existing.status = 'leaving';
        existing.detail = 'Mission complete ✓';
        existing.lastActiveAt = now;
        pushLog({ agentId: existing.id, agentName: existing.name, status: 'done', text: 'finished subagent task' });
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

  broadcast('state', getSnapshot());
}

function handleTranscriptEvent(ev) {
  const agentKey = ev.agentId ? `${ev.sessionId}:${ev.agentId}` : ev.sessionId;
  const existing = agents.get(agentKey);

  // If a hook updated this agent within the last 3 seconds, trust the hook as higher-precision
  if (existing && existing.source === 'hook' && Date.now() - existing.lastActiveAt < 3000) {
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
      role: ev.agentId ? inferRole(ev.subagentType, true) : 'lead',
      status: isStaleReplay ? 'idle' : mapped.status,
      tool: isStaleReplay ? '' : ev.tool,
      detail: isStaleReplay ? 'Resting in lounge' : ev.detail,
      source: 'transcript',
      ts: ev.ts,
      recordAction: !ev.isReplay,
    });
    if (!ev.isReplay) {
      pushLog({ agentId: agent.id, agentName: agent.name, status: mapped.status, text: ev.detail });
    }
  } else if (ev.kind === 'user_prompt') {
    upsertAgent(agentKey, {
      sessionId: ev.sessionId,
      parentId: ev.agentId ? ev.sessionId : null,
      project: ev.project,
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
  { id: 'demo-opus',  name: 'Opus Lead',  role: 'lead',     avatarIndex: 0, project: 'agent-office' },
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

  demoInterval = setInterval(() => {
    if (!demoRunning) return;
    const demoAgents = [...agents.values()].filter((a) => a.isDemo);
    if (demoAgents.length === 0) return;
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
    if (agent.isDemo) continue;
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

  if (req.method === 'GET' && url.pathname === '/api/events') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    });
    sseClients.add(res);
    res.write(`event: state\ndata: ${JSON.stringify(getSnapshot())}\n\n`);
    req.on('close', () => sseClients.delete(res));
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
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end('{"ok":true}');
    return;
  }

  // Static file serving
  let reqPath = url.pathname === '/' ? '/index.html' : url.pathname;
  const safePath = path.normalize(reqPath).replace(/^(\.\.[/\\])+/, '');
  const filePath = path.join(PUBLIC_DIR, safePath);
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
    });
    res.end(content);
  });
});

const watcher = new TranscriptWatcher(handleTranscriptEvent);
watcher.start();

server.listen(PORT, HOST, () => {
  console.log(`\n  [Agent Virtual Office] running at http://${HOST}:${PORT}`);
  console.log(`  Watching Claude Code sessions + hooks...\n`);
});
