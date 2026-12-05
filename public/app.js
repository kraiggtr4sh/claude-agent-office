import { TILE, ZONES, findPath } from './office-map.js';
import { OfficeRenderer } from './renderer.js';
import { sfx } from './sound.js';

const canvas = document.getElementById('office-canvas');
const renderer = new OfficeRenderer(canvas);

// UI elements
const connDot = document.getElementById('conn-dot');
const modeBadge = document.getElementById('mode-badge');
const statAgents = document.getElementById('stat-agents');
const statBusy = document.getElementById('stat-busy');
const statTools = document.getElementById('stat-tools');
const emptyBanner = document.getElementById('empty-banner');
const rosterList = document.getElementById('roster-list');
const rosterCount = document.getElementById('roster-count');
const feedList = document.getElementById('feed-list');
const inspector = document.getElementById('inspector');
const inspectorBody = document.getElementById('inspector-body');
const sidePanel = document.getElementById('side-panel');

const btnTheme = document.getElementById('btn-theme');
const btnSound = document.getElementById('btn-sound');
const btnDemo = document.getElementById('btn-demo');
const btnEmptyDemo = document.getElementById('btn-empty-demo');
const btnSpawn = document.getElementById('btn-spawn');
const btnPanel = document.getElementById('btn-panel');
const btnCloseInspector = document.getElementById('btn-close-inspector');

const entities = new Map();
const deskAssignments = new Map(); // agentId -> desk.id
let latestSnapshot = { agents: [], activityLog: [], demoRunning: false, totalToolsExecuted: 0 };
let selectedId = null;
let hoveredId = null;

// Office Cat hangs out on the Cafe Lounge woven rug (x=24..28, y=17..18)
const cat = {
  x: 26 * TILE,
  y: 17.5 * TILE,
  tx: 26 * TILE,
  ty: 17.5 * TILE,
  state: 'sleep',
  timer: 6,
};

function tileCenter(tx, ty) {
  return { x: (tx + 0.5) * TILE, y: (ty + 0.72) * TILE };
}

function hashId(str) {
  return Math.abs(String(str).split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7));
}

function deskById(id) {
  return ZONES.desks.find((d) => d.id === id) || ZONES.desks[0];
}

// Match each agent's role to a desk inside their dedicated wing!
function getOrAssignDesk(agentId, role) {
  if (deskAssignments.has(agentId)) return deskAssignments.get(agentId);
  const used = new Set(deskAssignments.values());

  const roleOrder = {
    lead:     ['lead-0', 'coder-0', 'coder-1'],
    plan:     ['lead-0', 'explore-0', 'coder-0'],
    explore:  ['explore-0', 'lead-0', 'coder-1'],
    devops:   ['devops-0', 'coder-1', 'coder-0'],
    coder:    ['coder-0', 'coder-1', 'lead-0'],
    reviewer: ['qa-0', 'explore-0', 'coder-1'],
    subagent: ['coder-1', 'coder-0', 'explore-0', 'qa-0', 'devops-0'],
  };

  const preferred = roleOrder[role] || roleOrder.subagent;
  for (const deskId of preferred) {
    if (!used.has(deskId)) {
      deskAssignments.set(agentId, deskId);
      return deskId;
    }
  }
  // If all preferred desks are taken, pick first desk in their own wing
  const fallback = preferred[0] || ZONES.desks[0].id;
  deskAssignments.set(agentId, fallback);
  return fallback;
}

// Route each agent to their dedicated role wing & context-aware station
function chooseTargetForAgent(ent) {
  const { status, role } = ent;
  const idx = hashId(ent.id);

  if (status === 'leaving') {
    return { tx: ZONES.door.x, ty: ZONES.door.y, facing: 'down', seated: false, zone: 'door', deskId: null };
  }

  // Idle -> Cafe & Cozy Lounge!
  if (status === 'idle') {
    const spotIdx = ent.loungeSpotIdx ?? (idx % ZONES.loungeSpots.length);
    const spot = ZONES.loungeSpots[spotIdx % ZONES.loungeSpots.length];
    return {
      tx: spot.x,
      ty: spot.y,
      facing: spot.facing,
      seated: spot.activity === 'sofa',
      zone: 'lounge',
      deskId: null,
    };
  }

  // Team sync / planning meetings gather at the Architect Suite Whiteboard & Blueprint Table
  if (status === 'meeting' || (status === 'planning' && (role === 'lead' || role === 'plan'))) {
    const spot = ZONES.architectSpots[(idx + Math.floor(ent.actionCount || 0)) % ZONES.architectSpots.length];
    return { tx: spot.x, ty: spot.y, facing: spot.facing, seated: false, zone: 'architect', deskId: null };
  }

  // Solo main agent bonus: when working alone, visit each themed wing matching the live tool!
  const isSoloLead = role === 'lead' && entities.size <= 1;
  if (isSoloLead) {
    if (status === 'terminal') {
      const d = deskById('devops-0');
      return { tx: d.chair.x, ty: d.chair.y, facing: d.facing, seated: true, zone: 'devops', deskId: d.id };
    }
    if (status === 'reading' || status === 'browsing') {
      const d = deskById('explore-0');
      return { tx: d.chair.x, ty: d.chair.y, facing: d.facing, seated: true, zone: 'research', deskId: d.id };
    }
    if (status === 'coding') {
      const d = deskById('coder-0');
      return { tx: d.chair.x, ty: d.chair.y, facing: d.facing, seated: true, zone: 'coding', deskId: d.id };
    }
  }

  // Role-specific interactive props inside each specialist's own wing!
  if (role === 'explore' && status === 'reading' && (ent.actionCount % 2 === 1)) {
    const spot = ZONES.researchSpots[(idx + ent.actionCount) % ZONES.researchSpots.length];
    return { tx: spot.x, ty: spot.y, facing: spot.facing, seated: false, zone: 'research', deskId: null };
  }

  if (role === 'devops' && status === 'terminal' && (ent.actionCount % 2 === 1)) {
    const spot = ZONES.devopsSpots[(idx + ent.actionCount) % ZONES.devopsSpots.length];
    return { tx: spot.x, ty: spot.y, facing: spot.facing, seated: false, zone: 'devops', deskId: null };
  }

  if (role === 'reviewer' && (status === 'reading' || status === 'error') && (ent.actionCount % 2 === 1)) {
    const spot = ZONES.qaSpots[(idx + ent.actionCount) % ZONES.qaSpots.length];
    return { tx: spot.x, ty: spot.y, facing: spot.facing, seated: false, zone: 'qa', deskId: null };
  }

  // Otherwise sit at their role's dedicated workstation desk!
  const deskId = getOrAssignDesk(ent.id, role);
  const desk = deskById(deskId);
  return {
    tx: desk.chair.x,
    ty: desk.chair.y,
    facing: desk.facing,
    seated: true,
    zone: desk.room,
    deskId: desk.id,
  };
}

function setEntityTarget(ent, target) {
  const curTx = Math.floor(ent.x / TILE);
  const curTy = Math.floor(ent.y / TILE);
  ent.targetFacing = target.facing;
  ent.targetSeated = target.seated;
  ent.zone = target.zone;
  ent.assignedDesk = target.deskId ?? null;

  if (curTx === target.tx && curTy === target.ty) {
    ent.path = [];
    ent.walking = false;
    ent.atDestination = true;
    ent.facing = target.facing;
    ent.seated = target.seated;
    return;
  }

  const path = findPath(curTx, curTy, target.tx, target.ty);
  ent.path = path;
  ent.walking = path.length > 0;
  ent.atDestination = path.length === 0;
  if (ent.walking) ent.seated = false;
}

function syncSnapshot(snapshot) {
  latestSnapshot = snapshot;
  const incomingIds = new Set();

  for (const a of snapshot.agents) {
    incomingIds.add(a.id);
    let ent = entities.get(a.id);

    if (!ent) {
      const doorPos = tileCenter(ZONES.door.x, ZONES.door.y);
      ent = {
        ...a,
        x: doorPos.x + (Math.random() * 8 - 4),
        y: doorPos.y,
        path: [],
        walking: false,
        atDestination: false,
        facing: 'up',
        targetFacing: 'up',
        seated: false,
        targetSeated: false,
        assignedDesk: null,
        zone: 'foyer',
        actionCount: 0,
        loungeSpotIdx: Math.floor(Math.random() * ZONES.loungeSpots.length),
        wanderTimer: 6 + Math.random() * 8,
      };
      entities.set(a.id, ent);
      const target = chooseTargetForAgent(ent);
      setEntityTarget(ent, target);
      sfx.chimeJoin();
      renderer.spawnParticle(ent.x - 10, ent.y - 24, '+JOIN', '#64e38c');
    } else {
      const prevStatus = ent.status;
      const prevDetail = ent.detail;
      Object.assign(ent, a);

      if (prevStatus !== a.status || prevDetail !== a.detail) {
        ent.actionCount = (ent.actionCount || 0) + 1;
        if (prevStatus !== a.status) {
          if (a.status === 'done') {
            sfx.chimeDone();
            renderer.spawnParticle(ent.x - 6, ent.y - 26, 'DONE!', '#64e38c');
          } else if (a.status === 'permission') {
            sfx.chimePermission();
            renderer.spawnParticle(ent.x - 6, ent.y - 26, '? OK', '#ffbe55');
          } else if (a.status === 'error') {
            sfx.chimeError();
            renderer.spawnParticle(ent.x - 6, ent.y - 26, 'ERR!', '#ff595e');
          } else if (a.status === 'coding' || a.status === 'terminal') {
            sfx.softClick();
          }
        } else if (['coding', 'terminal', 'reading'].includes(a.status)) {
          sfx.softClick();
        }
        const target = chooseTargetForAgent(ent);
        setEntityTarget(ent, target);
      }
    }
  }

  for (const id of [...entities.keys()]) {
    if (!incomingIds.has(id)) {
      entities.delete(id);
      deskAssignments.delete(id);
      if (selectedId === id) {
        selectedId = null;
        inspector.hidden = true;
      }
    }
  }

  updateUI();
}

function updateUI() {
  const list = latestSnapshot.agents || [];
  const busyCount = list.filter((a) => !['idle', 'done', 'leaving'].includes(a.status)).length;

  statAgents.textContent = String(list.length);
  statBusy.textContent = String(busyCount);
  statTools.textContent = String(latestSnapshot.totalToolsExecuted || 0);
  rosterCount.textContent = String(list.length);

  if (latestSnapshot.demoRunning) {
    modeBadge.textContent = 'DEMO';
    modeBadge.classList.add('demo');
    btnDemo.textContent = '■ STOP DEMO';
    btnDemo.classList.add('running');
  } else {
    modeBadge.textContent = 'LIVE';
    modeBadge.classList.remove('demo');
    btnDemo.textContent = '▶ DEMO TEAM';
    btnDemo.classList.remove('running');
  }

  emptyBanner.hidden = list.length > 0;

  rosterList.innerHTML = '';
  if (list.length === 0) {
    rosterList.innerHTML = '<div style="padding:8px;color:#8e86ad;font-size:15px;">Waiting for Claude CLI agents...</div>';
  } else {
    for (const a of list) {
      const item = document.createElement('div');
      item.className = `roster-item${a.id === selectedId ? ' selected' : ''}`;
      item.innerHTML = `
        <div>
          <div class="roster-name">${escapeHtml(a.name)}</div>
          <div class="roster-detail">${escapeHtml(a.detail || a.project)}</div>
        </div>
        <span class="status-pill st-${escapeHtml(a.status)}">${escapeHtml(a.status)}</span>
      `;
      item.addEventListener('click', () => selectAgent(a.id));
      rosterList.appendChild(item);
    }
  }

  feedList.innerHTML = '';
  const logs = latestSnapshot.activityLog || [];
  if (logs.length === 0) {
    feedList.innerHTML = '<div style="padding:8px;color:#8e86ad;font-size:15px;">No tool events yet.</div>';
  } else {
    for (const log of logs) {
      const div = document.createElement('div');
      div.className = `feed-item st-${escapeHtml(log.status || 'idle')}`;
      const timeStr = new Date(log.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      div.innerHTML = `
        <div class="feed-meta">
          <span class="feed-agent">${escapeHtml(log.agentName || 'Agent')}</span>
          <span>${timeStr}</span>
        </div>
        <div>${escapeHtml(log.text || '')}</div>
      `;
      feedList.appendChild(div);
    }
  }

  if (selectedId) renderInspector();
}

function selectAgent(id) {
  selectedId = id;
  inspector.hidden = !id;
  updateUI();
}

function renderInspector() {
  const agent = (latestSnapshot.agents || []).find((a) => a.id === selectedId);
  if (!agent) {
    inspector.hidden = true;
    return;
  }
  const ent = entities.get(selectedId);
  const uptimeSec = Math.max(1, Math.floor((Date.now() - agent.startedAt) / 1000));
  const uptimeStr = uptimeSec >= 60 ? `${Math.floor(uptimeSec / 60)}m ${uptimeSec % 60}s` : `${uptimeSec}s`;

  const histHtml = (agent.history || []).slice(0, 6).map((h) => {
    const tStr = new Date(h.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    return `<div>[${tStr}] ${escapeHtml(h.detail || h.tool || h.status)}</div>`;
  }).join('') || '<div>No recent actions</div>';

  inspectorBody.innerHTML = `
    <div class="insp-row"><span class="insp-key">Name</span><span>${escapeHtml(agent.name)} (${escapeHtml(agent.role)})</span></div>
    <div class="insp-row"><span class="insp-key">Room</span><span style="text-transform:uppercase">${escapeHtml(ent?.zone || 'office')}</span></div>
    <div class="insp-row"><span class="insp-key">Project</span><span>${escapeHtml(agent.project)}</span></div>
    <div class="insp-row"><span class="insp-key">Status</span><span class="status-pill st-${escapeHtml(agent.status)}">${escapeHtml(agent.status)}</span></div>
    <div class="insp-row"><span class="insp-key">Action</span><span>${escapeHtml(agent.detail || '—')}</span></div>
    <div class="insp-row"><span class="insp-key">Session</span><span>${escapeHtml(agent.source)} · ${uptimeStr}</span></div>
    <div class="insp-hist">${histHtml}</div>
  `;
}

function escapeHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// --- 60fps Simulation Loop ---
let lastTime = performance.now();
function tick(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const t = now / 1000;

  const walkSpeed = 58;
  for (const ent of entities.values()) {
    if (ent.path && ent.path.length > 0) {
      const next = tileCenter(ent.path[0].x, ent.path[0].y);
      const dx = next.x - ent.x;
      const dy = next.y - ent.y;
      const dist = Math.hypot(dx, dy);

      if (Math.abs(dx) > Math.abs(dy)) ent.facing = dx > 0 ? 'right' : 'left';
      else ent.facing = dy > 0 ? 'down' : 'up';

      if (dist <= walkSpeed * dt + 0.5) {
        ent.x = next.x;
        ent.y = next.y;
        ent.path.shift();
        if (ent.path.length === 0) {
          ent.walking = false;
          ent.atDestination = true;
          ent.facing = ent.targetFacing;
          ent.seated = ent.targetSeated;
        }
      } else {
        ent.x += (dx / dist) * walkSpeed * dt;
        ent.y += (dy / dist) * walkSpeed * dt;
        ent.walking = true;
      }
    } else if (ent.status === 'idle') {
      ent.wanderTimer -= dt;
      if (ent.wanderTimer <= 0) {
        ent.wanderTimer = 9 + Math.random() * 10;
        ent.loungeSpotIdx = Math.floor(Math.random() * ZONES.loungeSpots.length);
        const target = chooseTargetForAgent(ent);
        setEntityTarget(ent, target);
      }
    }
  }

  // Office Cat AI (stays inside Cafe Lounge rug area)
  cat.timer -= dt;
  if (cat.state === 'sleep' && cat.timer <= 0) {
    cat.state = 'walk';
    cat.tx = (24 + Math.random() * 4) * TILE;
    cat.ty = (16.5 + Math.random() * 1.8) * TILE;
    cat.timer = 6;
  } else if (cat.state === 'walk') {
    const dx = cat.tx - cat.x;
    const dy = cat.ty - cat.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 2 || cat.timer <= 0) {
      cat.state = 'sleep';
      cat.timer = 8 + Math.random() * 10;
    } else {
      cat.x += (dx / dist) * 18 * dt;
      cat.y += (dy / dist) * 18 * dt;
    }
  }

  renderer.render({
    entities: [...entities.values()],
    cat,
    selectedId,
    hoveredId,
    t,
    dt,
  });

  requestAnimationFrame(tick);
}

// --- Canvas Interaction ---
function findAgentAt(wx, wy) {
  let closest = null;
  let minD = 16;
  for (const ent of entities.values()) {
    const d = Math.hypot(wx - ent.x, wy - (ent.y - 10));
    if (d < minD) {
      minD = d;
      closest = ent;
    }
  }
  return closest;
}

canvas.addEventListener('mousemove', (e) => {
  const { x, y } = renderer.screenToWorld(e.clientX, e.clientY);
  const hit = findAgentAt(x, y);
  hoveredId = hit ? hit.id : null;
  canvas.style.cursor = hit ? 'pointer' : 'default';
});

canvas.addEventListener('click', (e) => {
  const { x, y } = renderer.screenToWorld(e.clientX, e.clientY);
  const hit = findAgentAt(x, y);
  if (hit) selectAgent(hit.id);
  else {
    selectedId = null;
    inspector.hidden = true;
    updateUI();
  }
});

// --- Controls ---
const THEMES = [
  { id: 'night', label: '🌙 NIGHT' },
  { id: 'sunset', label: '🌇 SUNSET' },
  { id: 'day', label: '☀ DAY' },
];
let themeIdx = 0;

btnTheme.addEventListener('click', () => {
  themeIdx = (themeIdx + 1) % THEMES.length;
  renderer.theme = THEMES[themeIdx].id;
  btnTheme.textContent = THEMES[themeIdx].label;
});

btnSound.addEventListener('click', () => {
  const on = sfx.toggle();
  btnSound.textContent = on ? '🔊 SFX' : '🔇 SFX';
  btnSound.classList.toggle('active', on);
});

async function toggleDemo() {
  await fetch('/api/demo/toggle', { method: 'POST' });
}
btnDemo.addEventListener('click', toggleDemo);
btnEmptyDemo.addEventListener('click', toggleDemo);

btnSpawn.addEventListener('click', async () => {
  await fetch('/api/demo/spawn', { method: 'POST' });
});

btnPanel.addEventListener('click', () => {
  sidePanel.classList.toggle('collapsed');
  btnPanel.classList.toggle('active', !sidePanel.classList.contains('collapsed'));
  setTimeout(() => renderer.resize(), 40);
});

btnCloseInspector.addEventListener('click', () => {
  selectedId = null;
  inspector.hidden = true;
  updateUI();
});

window.addEventListener('resize', () => renderer.resize());

// --- Real-Time SSE ---
function connectSSE() {
  const es = new EventSource('/api/events');
  es.addEventListener('open', () => connDot.classList.remove('offline'));
  es.addEventListener('state', (ev) => {
    try { syncSnapshot(JSON.parse(ev.data)); } catch {}
  });
  es.addEventListener('error', () => connDot.classList.add('offline'));
}

connectSSE();
requestAnimationFrame(tick);
