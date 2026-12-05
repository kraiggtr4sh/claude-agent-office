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

// Local animated entities (one per agent from server)
const entities = new Map();
const deskAssignments = new Map(); // agentId -> deskId
let latestSnapshot = { agents: [], activityLog: [], demoRunning: false, totalToolsExecuted: 0 };
let selectedId = null;
let hoveredId = null;

// Adorable Office Cat state
const cat = {
  x: 23.5 * TILE,
  y: 17 * TILE,
  tx: 23.5 * TILE,
  ty: 17 * TILE,
  state: 'sleep',
  timer: 6,
};

function tileCenter(tx, ty) {
  return { x: (tx + 0.5) * TILE, y: (ty + 0.72) * TILE };
}

function getOrAssignDesk(agentId, role) {
  if (deskAssignments.has(agentId)) return deskAssignments.get(agentId);
  const used = new Set(deskAssignments.values());
  // Lead agent prefers Desk #0
  if (role === 'lead' && !used.has(0)) {
    deskAssignments.set(agentId, 0);
    return 0;
  }
  for (const d of ZONES.desks) {
    if (!used.has(d.id)) {
      deskAssignments.set(agentId, d.id);
      return d.id;
    }
  }
  // Overflow: share desk slot deterministically
  const fallback = Math.abs(agentId.split('').reduce((a, c) => a + c.charCodeAt(0), 0)) % ZONES.desks.length;
  deskAssignments.set(agentId, fallback);
  return fallback;
}

function chooseTargetForAgent(ent) {
  const status = ent.status;
  if (status === 'leaving') {
    return { tx: ZONES.door.x, ty: ZONES.door.y, facing: 'down', seated: false, zone: 'door' };
  }

  const idxHash = Math.abs(ent.id.split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7));

  if (status === 'planning' || status === 'meeting') {
    const spot = ZONES.whiteboardSpots[idxHash % ZONES.whiteboardSpots.length];
    return { tx: spot.x, ty: spot.y, facing: spot.facing, seated: false, zone: 'whiteboard' };
  }

  if (status === 'terminal' && ent.role === 'devops') {
    const spot = ZONES.serverSpots[idxHash % ZONES.serverSpots.length];
    return { tx: spot.x, ty: spot.y, facing: spot.facing, seated: false, zone: 'server' };
  }

  if (status === 'reading' && ent.role === 'explore') {
    const spot = ZONES.librarySpots[idxHash % ZONES.librarySpots.length];
    return { tx: spot.x, ty: spot.y, facing: spot.facing, seated: false, zone: 'library' };
  }

  if (status === 'idle') {
    const spotIdx = ent.loungeSpotIdx ?? (idxHash % ZONES.loungeSpots.length);
    const spot = ZONES.loungeSpots[spotIdx % ZONES.loungeSpots.length];
    return { tx: spot.x, ty: spot.y, facing: spot.facing, seated: spot.activity === 'sofa', zone: 'lounge' };
  }

  // Default working states (coding, reading, terminal, browsing, thinking, permission, error, done):
  // Go to assigned workstation desk!
  const deskId = getOrAssignDesk(ent.id, ent.role);
  const desk = ZONES.desks[deskId];
  ent.assignedDesk = deskId;
  return { tx: desk.chair.x, ty: desk.chair.y, facing: desk.facing, seated: true, zone: 'desk' };
}

function setEntityTarget(ent, target) {
  const curTx = Math.floor(ent.x / TILE);
  const curTy = Math.floor(ent.y / TILE);
  ent.targetFacing = target.facing;
  ent.targetSeated = target.seated;
  ent.zone = target.zone;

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
      // Spawn at the entrance door and walk in!
      const doorPos = tileCenter(ZONES.door.x, ZONES.door.y);
      ent = {
        ...a,
        x: doorPos.x + (Math.random() * 10 - 5),
        y: doorPos.y,
        path: [],
        walking: false,
        atDestination: false,
        facing: 'up',
        targetFacing: 'up',
        seated: false,
        targetSeated: false,
        assignedDesk: null,
        zone: 'door',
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
        const target = chooseTargetForAgent(ent);
        setEntityTarget(ent, target);
      } else if (prevDetail !== a.detail && ['coding', 'terminal', 'reading'].includes(a.status)) {
        sfx.softClick();
      }
    }
  }

  // Clean up departed agents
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

  // Mode badge & demo button state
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

  // Roster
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

  // Activity Log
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
  const uptimeSec = Math.max(1, Math.floor((Date.now() - agent.startedAt) / 1000));
  const uptimeStr = uptimeSec >= 60 ? `${Math.floor(uptimeSec / 60)}m ${uptimeSec % 60}s` : `${uptimeSec}s`;

  const histHtml = (agent.history || []).slice(0, 6).map((h) => {
    const tStr = new Date(h.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    return `<div>[${tStr}] ${escapeHtml(h.detail || h.tool || h.status)}</div>`;
  }).join('') || '<div>No recent actions</div>';

  inspectorBody.innerHTML = `
    <div class="insp-row"><span class="insp-key">Name</span><span>${escapeHtml(agent.name)} (${escapeHtml(agent.role)})</span></div>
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

// --- Simulation Tick (60fps smooth walking, idle coffee wandering, office cat) ---
let lastTime = performance.now();
function tick(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const t = now / 1000;

  // Move agents along their A* path
  const walkSpeed = 52; // px/sec in logical pixel space
  for (const ent of entities.values()) {
    if (ent.path && ent.path.length > 0) {
      const next = tileCenter(ent.path[0].x, ent.path[0].y);
      const dx = next.x - ent.x;
      const dy = next.y - ent.y;
      const dist = Math.hypot(dx, dy);

      if (Math.abs(dx) > Math.abs(dy)) {
        ent.facing = dx > 0 ? 'right' : 'left';
      } else {
        ent.facing = dy > 0 ? 'down' : 'up';
      }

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
      // Gently wander between coffee bar, sofa, and arcade while idle!
      ent.wanderTimer -= dt;
      if (ent.wanderTimer <= 0) {
        ent.wanderTimer = 9 + Math.random() * 11;
        ent.loungeSpotIdx = Math.floor(Math.random() * ZONES.loungeSpots.length);
        const target = chooseTargetForAgent(ent);
        setEntityTarget(ent, target);
      }
    }
  }

  // Update Office Cat AI (naps on rug, occasionally strolls around lounge)
  cat.timer -= dt;
  if (cat.state === 'sleep' && cat.timer <= 0) {
    cat.state = 'walk';
    cat.tx = (21.5 + Math.random() * 5.5) * TILE;
    cat.ty = (15.5 + Math.random() * 2.5) * TILE;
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

// --- Canvas Interaction (Hover & Click to inspect an Agent) ---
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
  if (hit) {
    selectAgent(hit.id);
  } else {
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

// --- Real-Time SSE Connection ---
function connectSSE() {
  const es = new EventSource('/api/events');
  es.addEventListener('open', () => {
    connDot.classList.remove('offline');
  });
  es.addEventListener('state', (ev) => {
    try {
      const data = JSON.parse(ev.data);
      syncSnapshot(data);
    } catch {}
  });
  es.addEventListener('error', () => {
    connDot.classList.add('offline');
  });
}

connectSSE();
requestAnimationFrame(tick);
