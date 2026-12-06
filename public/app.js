import { TILE, ZONES, FURNITURE, findPath } from './office-map.js';
import { OfficeRenderer } from './renderer.js';
import { AquariumEngine, FISH_SPECIES, getGrowthStage, getDisplayFishName } from './aquarium.js';
import { sfx } from './sound.js';
import { initStudioTerminal } from './terminal-ui.js';

const canvas = document.getElementById('office-canvas');
const renderer = new OfficeRenderer(canvas);

// UI elements — Shared HUD
const appFavicon = document.getElementById('app-favicon');
const brandLogo = document.getElementById('brand-logo');
const brandTitle = document.getElementById('brand-title');
const provClaudeBtn = document.getElementById('prov-claude');
const provAgyBtn = document.getElementById('prov-agy');
const emptyHint = document.getElementById('empty-hint');
const aquaLegendCli = document.getElementById('aqua-legend-cli');
const aquaTip = document.getElementById('aqua-tip');
const decorStatueIcon = document.getElementById('decor-statue-icon');
const decorStatueLabel = document.getElementById('decor-statue-label');
const connDot = document.getElementById('conn-dot');
const modeBadge = document.getElementById('mode-badge');
const statAgents = document.getElementById('stat-agents');
const statBusy = document.getElementById('stat-busy');
const statTools = document.getElementById('stat-tools');
const officeStats = document.getElementById('office-stats');
const emptyBanner = document.getElementById('empty-banner');
const officeLegend = document.getElementById('office-legend');
const aquariumLegend = document.getElementById('aquarium-legend');
const sidePanel = document.getElementById('side-panel');

// Sidebar containers
const officeSidebar = document.getElementById('office-sidebar');
const aquariumSidebar = document.getElementById('aquarium-sidebar');

// Office sidebar elements
const rosterList = document.getElementById('roster-list');
const rosterCount = document.getElementById('roster-count');
const feedList = document.getElementById('feed-list');
const inspector = document.getElementById('inspector');
const inspectorBody = document.getElementById('inspector-body');

// Aquarium sidebar elements
const aquaCoinsSide = document.getElementById('aqua-coins-side');
const fishCountEl = document.getElementById('fish-count');
const fishRosterEl = document.getElementById('fish-roster');
const fishShopEl = document.getElementById('fish-shop');
const adoptNameInput = document.getElementById('adopt-name-input');
const fishInspector = document.getElementById('fish-inspector');
const fishInspectorBody = document.getElementById('fish-inspector-body');
const decorGrid = document.getElementById('decor-grid');
const btnAutofeed = document.getElementById('btn-autofeed');

// Controls
const btnTheme = document.getElementById('btn-theme');
const btnSound = document.getElementById('btn-sound');
const btnDemo = document.getElementById('btn-demo');
const btnEmptyDemo = document.getElementById('btn-empty-demo');
const btnSpawn = document.getElementById('btn-spawn');
const btnBackOffice = document.getElementById('btn-back-office');
const btnFeed = document.getElementById('btn-feed');
const btnPanel = document.getElementById('btn-panel');
const btnCloseInspector = document.getElementById('btn-close-inspector');
const btnCloseFishInspector = document.getElementById('btn-close-fish-inspector');

let activeTab = 'office'; // 'office' | 'aquarium'
let activeProvider = 'agy'; // 'claude' | 'agy'
let studioTerminal = null;
try {
  const savedProv = localStorage.getItem('agent_office_provider_v1');
  if (savedProv === 'claude' || savedProv === 'agy') activeProvider = savedProv;
} catch {}

const PROVIDER_META = {
  claude: {
    pageTitle: 'Claude Agent Office — 2D Pixel HQ',
    brandTitle: 'CLAUDE OFFICE',
    icon: '/favicon.svg',
    cliName: 'claude',
    cliLabel: 'Claude CLI',
    statueLabel: 'Claude',
    mascotName: 'Claude Crab',
    mascotDesc: 'Legendary Claude crab roaming the sand!',
    mascotSprite: './assets/aquarium/clawd_crab.png?v=3',
  },
  agy: {
    pageTitle: 'AGY Agent Office — 2D Pixel HQ',
    brandTitle: 'AGY OFFICE',
    icon: '/favicon-agy.svg',
    cliName: 'agy',
    cliLabel: 'agy CLI',
    statueLabel: 'Agy',
    mascotName: 'Agy Manta',
    mascotDesc: 'Glowing Antigravity manta gliding the reef!',
    mascotSprite: './assets/aquarium/agy_mascot.png',
  },
};

const aquarium = new AquariumEngine(canvas, (data) => {
  updateAquariumUI(data);
});

// Load saved aquarium state immediately (localStorage first for instant paint, then server authoritative)
try {
  const cached = localStorage.getItem('claude_aquarium_v1');
  if (cached) aquarium.applyPersistedData(JSON.parse(cached));
} catch {}

fetch('/api/aquarium')
  .then((r) => (r.ok ? r.json() : null))
  .then((data) => { if (data) aquarium.applyPersistedData(data); })
  .catch(() => {});

const entities = new Map();
const deskAssignments = new Map();
let latestRawSnapshot = { agents: [], activityLog: [], demoRunning: false, totalToolsExecuted: 0 };
let latestSnapshot = { agents: [], activityLog: [], demoRunning: false, totalToolsExecuted: 0 };
let selectedId = null;
let hoveredId = null;
let fishTankHovered = false;

const FISH_TANK_ITEM = FURNITURE.find((f) => f.type === 'fish_tank') || { x: 28, y: 16, w: 3, h: 2 };
function isInsideFishTank(wx, wy) {
  const x0 = FISH_TANK_ITEM.x * TILE;
  const y0 = FISH_TANK_ITEM.y * TILE - 2;
  const x1 = (FISH_TANK_ITEM.x + FISH_TANK_ITEM.w) * TILE;
  const y1 = (FISH_TANK_ITEM.y + FISH_TANK_ITEM.h) * TILE + 2;
  return wx >= x0 && wx <= x1 && wy >= y0 && wy <= y1;
}

function filterSnapshotForProvider(raw) {
  const allAgents = raw?.agents || [];
  const filteredAgents = allAgents
    .filter((a) => a.isDemo || (a.provider || 'claude') === activeProvider)
    .map((a) => (a.isDemo && a.id === 'demo-opus' && activeProvider === 'agy'
      ? { ...a, name: 'Agy Lead' }
      : a));

  const visibleIds = new Set(filteredAgents.map((a) => a.id));
  const filteredLogs = (raw?.activityLog || [])
    .filter((l) => visibleIds.has(l.agentId) || l.provider === 'demo' || (l.provider || 'claude') === activeProvider)
    .map((l) => (l.agentId === 'demo-opus' && activeProvider === 'agy'
      ? { ...l, agentName: 'Agy Lead' }
      : l));

  return {
    ...raw,
    agents: filteredAgents,
    activityLog: filteredLogs,
  };
}

const pxIcon = (name) => `<img src="/assets/icons/${name}.svg" alt="" class="px-icon" />`;

function setProvider(mode, playSfx = true) {
  activeProvider = mode === 'agy' ? 'agy' : 'claude';
  const meta = PROVIDER_META[activeProvider];
  try { localStorage.setItem('agent_office_provider_v1', activeProvider); } catch {}

  document.body.dataset.provider = activeProvider;
  document.title = meta.pageTitle;
  if (appFavicon) appFavicon.href = meta.icon;
  if (brandLogo) {
    brandLogo.src = meta.icon;
    brandLogo.alt = `${meta.brandTitle} Logo`;
  }
  if (brandTitle) brandTitle.textContent = meta.brandTitle;
  if (provClaudeBtn) provClaudeBtn.classList.toggle('active', activeProvider === 'claude');
  if (provAgyBtn) provAgyBtn.classList.toggle('active', activeProvider === 'agy');
  if (emptyHint) {
    emptyHint.innerHTML = `Start vibe coding in <code>${meta.cliName}</code> CLI and your agents will walk in automatically!`;
  }
  if (aquaLegendCli) aquaLegendCli.innerHTML = `${pxIcon('coin')}${escapeHtml(meta.cliLabel)} tools earn +5 coins`;
  if (aquaTip) aquaTip.innerHTML = `Saved automatically · Coding in ${escapeHtml(meta.cliLabel)} earns +5 ${pxIcon('coin')} per tool!`;
  if (decorStatueIcon) decorStatueIcon.src = meta.icon;
  if (decorStatueLabel) decorStatueLabel.textContent = meta.statueLabel;

  renderer.provider = activeProvider;
  aquarium.provider = activeProvider;
  if (studioTerminal) studioTerminal.setProvider(activeProvider);

  syncSnapshot(latestRawSnapshot);
  updateAquariumUI(aquarium.data);
  if (playSfx) sfx.softClick();
}

// Office Cat hangs out on the Cafe Lounge woven rug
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
  const fallback = preferred[0] || ZONES.desks[0].id;
  deskAssignments.set(agentId, fallback);
  return fallback;
}

function chooseTargetForAgent(ent) {
  const { status, role } = ent;
  const idx = hashId(ent.id);

  if (status === 'leaving') {
    return { tx: ZONES.door.x, ty: ZONES.door.y, facing: 'down', seated: false, zone: 'door', deskId: null };
  }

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

  if (status === 'meeting' || (status === 'planning' && (role === 'lead' || role === 'plan'))) {
    const spot = ZONES.architectSpots[(idx + Math.floor(ent.actionCount || 0)) % ZONES.architectSpots.length];
    return { tx: spot.x, ty: spot.y, facing: spot.facing, seated: false, zone: 'architect', deskId: null };
  }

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

function syncSnapshot(rawSnapshot) {
  latestRawSnapshot = rawSnapshot || { agents: [], activityLog: [], demoRunning: false, totalToolsExecuted: 0 };
  const snapshot = filterSnapshotForProvider(latestRawSnapshot);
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
      setEntityTarget(ent, chooseTargetForAgent(ent));
      if (activeTab === 'office') sfx.chimeJoin();
      renderer.spawnParticle(ent.x - 10, ent.y - 24, '+JOIN', '#64e38c');
    } else {
      const prevStatus = ent.status;
      const prevDetail = ent.detail;
      Object.assign(ent, a);

      if (prevStatus !== a.status || prevDetail !== a.detail) {
        ent.actionCount = (ent.actionCount || 0) + 1;
        if (prevStatus !== a.status && activeTab === 'office') {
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
        }
        setEntityTarget(ent, chooseTargetForAgent(ent));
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

  updateOfficeUI();
}

function updateOfficeUI() {
  const list = latestSnapshot.agents || [];
  const busyCount = list.filter((a) => !['idle', 'done', 'leaving'].includes(a.status)).length;

  statAgents.textContent = String(list.length);
  statBusy.textContent = String(busyCount);
  statTools.textContent = String(latestSnapshot.totalToolsExecuted || 0);
  rosterCount.textContent = String(list.length);

  if (latestSnapshot.demoRunning) {
    modeBadge.textContent = 'DEMO';
    modeBadge.classList.add('demo');
    btnDemo.innerHTML = `${pxIcon('stop')}STOP DEMO`;
    btnDemo.classList.add('running');
  } else {
    modeBadge.textContent = 'LIVE';
    modeBadge.classList.remove('demo');
    btnDemo.innerHTML = `${pxIcon('play')}DEMO TEAM`;
    btnDemo.classList.remove('running');
  }

  emptyBanner.hidden = activeTab !== 'office' || list.length > 0;

  rosterList.innerHTML = '';
  if (list.length === 0) {
    const cliLabel = PROVIDER_META[activeProvider].cliLabel;
    rosterList.innerHTML = `<div style="padding:8px;color:#8e86ad;font-size:15px;">Waiting for ${escapeHtml(cliLabel)} agents...</div>`;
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
  updateOfficeUI();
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

// ============================================================================
// AQUARIUM SIDEBAR & TAB UI
// ============================================================================

function updateAquariumUI(data) {
  aquaCoinsSide.innerHTML = `${pxIcon('coin')} ${data.coins}`;
  fishCountEl.textContent = `${data.fish.length}/24`;

  // Update decor toggle states
  decorGrid.querySelectorAll('[data-decor]').forEach((btn) => {
    const key = btn.getAttribute('data-decor');
    btn.classList.toggle('on', Boolean(data.decor?.[key]));
  });
  btnAutofeed.classList.toggle('on', Boolean(data.autoFeed));

  // My Fish Roster
  fishRosterEl.innerHTML = '';
  if (data.fish.length === 0) {
    fishRosterEl.innerHTML = '<div style="padding:8px;color:#8e86ad;font-size:15px;">Your tank is empty — adopt a fish below!</div>';
  } else {
    for (const f of data.fish) {
      const sp = FISH_SPECIES.find((s) => s.id === f.species);
      const spLabel = f.species === 'clawd_crab' ? PROVIDER_META[activeProvider].mascotName : (sp?.label || f.species);
      const dispName = getDisplayFishName(f, activeProvider);
      const stage = getGrowthStage(f.xp);
      const item = document.createElement('div');
      item.className = `roster-item${f.id === aquarium.selectedFishId ? ' selected' : ''}`;
      item.innerHTML = `
        <div>
          <div class="roster-name">${escapeHtml(dispName)}</div>
          <div class="roster-detail">${escapeHtml(spLabel)} · ${stage.label}</div>
        </div>
        <span class="status-pill ${(f.hunger ?? 80) < 40 ? 'st-permission' : 'st-reading'}">${Math.round(f.hunger ?? 80)}%</span>
      `;
      item.addEventListener('click', () => {
        aquarium.selectedFishId = f.id;
        updateAquariumUI(aquarium.data);
      });
      fishRosterEl.appendChild(item);
    }
  }

  // Fish Adopt Shop
  fishShopEl.innerHTML = '';
  const meta = PROVIDER_META[activeProvider];
  for (const sp of FISH_SPECIES) {
    const canAfford = data.coins >= sp.cost && data.fish.length < 24;
    const isMascot = sp.id === 'clawd_crab';
    const label = isMascot ? meta.mascotName : sp.label;
    const desc = isMascot ? meta.mascotDesc : sp.desc;
    const imgSrc = isMascot ? meta.mascotSprite : `./assets/aquarium/${encodeURIComponent(sp.id)}.png?v=3`;
    const row = document.createElement('div');
    row.className = 'shop-item';
    row.innerHTML = `
      <div style="display:flex;align-items:center;gap:8px;min-width:0;">
        <img src="${imgSrc}" alt="" style="width:32px;height:24px;object-fit:contain;image-rendering:pixelated;flex-shrink:0;" />
        <div class="shop-meta">
          <div class="shop-name">${escapeHtml(label)}</div>
          <div class="shop-desc">${escapeHtml(desc)}</div>
        </div>
      </div>
      <button class="shop-buy" ${canAfford ? '' : 'disabled'}>${pxIcon('coin')}${sp.cost}</button>
    `;
    row.querySelector('.shop-buy').addEventListener('click', () => {
      const custom = adoptNameInput.value;
      const res = aquarium.adoptFish(sp.id, custom);
      if (res.ok) adoptNameInput.value = '';
    });
    fishShopEl.appendChild(row);
  }

  renderFishInspector();
}

function renderFishInspector() {
  const f = aquarium.data.fish.find((x) => x.id === aquarium.selectedFishId);
  if (!f) {
    fishInspector.hidden = true;
    return;
  }
  fishInspector.hidden = false;
  const sp = FISH_SPECIES.find((s) => s.id === f.species);
  const spLabel = f.species === 'clawd_crab' ? PROVIDER_META[activeProvider].mascotName : (sp?.label || f.species);
  const dispName = getDisplayFishName(f, activeProvider);
  const stage = getGrowthStage(f.xp);
  const ageMin = Math.max(1, Math.floor((Date.now() - (f.adoptedAt || Date.now())) / 60000));
  const ageStr = ageMin >= 1440
    ? `${Math.floor(ageMin / 1440)}d`
    : ageMin >= 60
      ? `${Math.floor(ageMin / 60)}h ${ageMin % 60}m`
      : `${ageMin}m`;

  fishInspectorBody.innerHTML = `
    <div class="insp-row"><span class="insp-key">Species</span><span>${escapeHtml(spLabel)}</span></div>
    <div class="insp-row"><span class="insp-key">Stage</span><span>${escapeHtml(stage.label)} (${f.xp} XP${stage.next ? ` / ${stage.next}` : ''})</span></div>
    <div class="insp-row"><span class="insp-key">Age</span><span>${ageStr}</span></div>
    <div class="insp-row"><span class="insp-key">Hunger</span><span>${Math.round(f.hunger ?? 80)}%</span></div>
    <div class="meter-bar"><div class="meter-fill" style="width:${Math.round(f.hunger ?? 80)}%;background:${(f.hunger ?? 80) < 40 ? '#ff595e' : '#64e38c'}"></div></div>
    <div class="insp-row"><span class="insp-key">Happy</span><span>${Math.round(f.happiness ?? 85)}%</span></div>
    <div class="meter-bar"><div class="meter-fill" style="width:${Math.round(f.happiness ?? 85)}%;background:#5ce1e6"></div></div>
    <div class="fish-rename-row">
      <input type="text" id="rename-fish-input" class="px-input" maxlength="18" value="${escapeHtml(dispName)}" />
      <button class="px-btn" id="btn-rename-fish">SAVE</button>
    </div>
    <div style="display:flex;justify-content:space-between;margin-top:6px;">
      <button class="px-btn btn-aqua" id="btn-treat-fish">${pxIcon('food')}TREAT</button>
      <button class="px-btn-danger" id="btn-release-fish">RELEASE (+50% ${pxIcon('coin')})</button>
    </div>
  `;

  document.getElementById('btn-rename-fish').addEventListener('click', () => {
    const val = document.getElementById('rename-fish-input').value;
    aquarium.renameFish(f.id, val);
  });
  document.getElementById('btn-treat-fish').addEventListener('click', () => {
    const sw = aquarium.swimmers.get(f.id);
    if (sw) aquarium.dropFood(sw.x, Math.max(42, sw.y - 26), 2);
  });
  document.getElementById('btn-release-fish').addEventListener('click', () => {
    aquarium.releaseFish(f.id);
  });
}

function switchTab(tab) {
  activeTab = tab;
  const isOffice = tab === 'office';
  if (!isOffice) fishTankHovered = false;

  officeSidebar.hidden = !isOffice;
  aquariumSidebar.hidden = isOffice;
  officeStats.hidden = !isOffice;
  officeLegend.hidden = !isOffice;
  aquariumLegend.hidden = isOffice;
  btnDemo.hidden = !isOffice;
  btnSpawn.hidden = !isOffice;
  if (btnBackOffice) btnBackOffice.hidden = isOffice;
  btnFeed.hidden = isOffice;
  emptyBanner.hidden = !isOffice || (latestSnapshot.agents || []).length > 0;

  if (!isOffice) {
    aquarium.resize();
    updateAquariumUI(aquarium.data);
    sfx.bloop();
  } else {
    renderer.resize();
    sfx.softClick();
  }
}

if (btnBackOffice) btnBackOffice.addEventListener('click', () => switchTab('office'));
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && activeTab === 'aquarium') {
    switchTab('office');
  }
});
if (provClaudeBtn) provClaudeBtn.addEventListener('click', () => setProvider('claude', true));
if (provAgyBtn) provAgyBtn.addEventListener('click', () => setProvider('agy', true));
setProvider(activeProvider, false);

decorGrid.querySelectorAll('[data-decor]').forEach((btn) => {
  btn.addEventListener('click', () => aquarium.toggleDecor(btn.getAttribute('data-decor')));
});
btnAutofeed.addEventListener('click', () => aquarium.toggleAutoFeed());
btnFeed.addEventListener('click', () => aquarium.feedAll());
btnCloseFishInspector.addEventListener('click', () => {
  aquarium.selectedFishId = null;
  fishInspector.hidden = true;
  updateAquariumUI(aquarium.data);
});

function escapeHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// --- 60fps Unified Loop (keeps both Office agents and Aquarium alive in background!) ---
let lastTime = performance.now();
function tick(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const t = now / 1000;

  // Always update Office agent movement so switching tabs shows live progress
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
        setEntityTarget(ent, chooseTargetForAgent(ent));
      }
    }
  }

  // Office Cat AI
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

  if (activeTab === 'office') {
    // Still gently simulate aquarium fish in the background!
    aquarium.update(dt, t);
    renderer.render({
      entities: [...entities.values()],
      cat,
      selectedId,
      hoveredId,
      fishTankHovered,
      fishList: aquarium.data.fish || [],
      t,
      dt,
    });
  } else {
    aquarium.render(t, dt);
  }

  requestAnimationFrame(tick);
}

// --- Canvas Interaction (dispatches to Office or Aquarium) ---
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
  if (activeTab === 'office') {
    const { x, y } = renderer.screenToWorld(e.clientX, e.clientY);
    const hit = findAgentAt(x, y);
    hoveredId = hit ? hit.id : null;
    fishTankHovered = !hit && isInsideFishTank(x, y);
    canvas.style.cursor = (hit || fishTankHovered) ? 'pointer' : 'default';
  } else {
    const { x, y } = aquarium.screenToWorld(e.clientX, e.clientY);
    const hit = aquarium.handleHover(x, y);
    canvas.style.cursor = hit ? 'pointer' : 'crosshair';
  }
});

canvas.addEventListener('click', (e) => {
  if (activeTab === 'office') {
    const { x, y } = renderer.screenToWorld(e.clientX, e.clientY);
    const hit = findAgentAt(x, y);
    if (hit) {
      selectAgent(hit.id);
    } else if (isInsideFishTank(x, y)) {
      switchTab('aquarium');
    } else {
      selectedId = null;
      inspector.hidden = true;
      updateOfficeUI();
    }
  } else {
    const { x, y } = aquarium.screenToWorld(e.clientX, e.clientY);
    aquarium.handleClick(x, y);
  }
});

// --- Shared Controls ---
const THEMES = [
  { id: 'night', icon: 'moon', label: 'NIGHT' },
  { id: 'sunset', icon: 'sunset', label: 'SUNSET' },
  { id: 'day', icon: 'sun', label: 'DAY' },
];
let themeIdx = 0;

btnTheme.addEventListener('click', () => {
  themeIdx = (themeIdx + 1) % THEMES.length;
  const th = THEMES[themeIdx];
  renderer.theme = th.id;
  aquarium.theme = th.id;
  btnTheme.innerHTML = `${pxIcon(th.icon)}${th.label}`;
});

btnSound.addEventListener('click', () => {
  const on = sfx.toggle();
  btnSound.innerHTML = `${pxIcon(on ? 'sound-on' : 'sound-off')}SFX`;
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
  setTimeout(() => {
    renderer.resize();
    aquarium.resize();
  }, 40);
});

btnCloseInspector.addEventListener('click', () => {
  selectedId = null;
  inspector.hidden = true;
  updateOfficeUI();
});

window.addEventListener('resize', () => {
  renderer.resize();
  aquarium.resize();
});

// --- Real-Time SSE ---
function connectSSE() {
  const es = new EventSource('/api/events');
  es.addEventListener('open', () => connDot.classList.remove('offline'));
  es.addEventListener('state', (ev) => {
    try { syncSnapshot(JSON.parse(ev.data)); } catch {}
  });
  es.addEventListener('aquarium', (ev) => {
    try {
      const incoming = JSON.parse(ev.data);
      // Merge server coin updates without interrupting active swimming positions
      if (incoming && typeof incoming.coins === 'number') {
        if (aquarium.data.fish.length === 0) {
          aquarium.applyPersistedData(incoming);
        } else {
          aquarium.data.coins = incoming.coins;
          updateAquariumUI(aquarium.data);
        }
      }
    } catch {}
  });
  es.addEventListener('error', () => connDot.classList.add('offline'));
}

connectSSE();
studioTerminal = initStudioTerminal({
  initialProvider: activeProvider,
  onLayoutChange: () => {
    renderer.resize();
    aquarium.resize();
  },
});
requestAnimationFrame(tick);
