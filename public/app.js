import { TILE, ROOMS, ZONES, FURNITURE, findPath, applyOfficeMapMode, isWalkable } from './office-map.js';
import { steinsGatePlugin } from './plugins/steins-gate-plugin.js';
import { femmeBarPlugin, FEMME_DRUNK_LINES, FEMME_SOBER_LINES } from './plugins/femme-bar-plugin.js';
import { OfficeRenderer } from './renderer.js';
import { AquariumEngine, FISH_SPECIES, getGrowthStage, getDisplayFishName } from './aquarium.js';
import { RetroArcade, ARCADE_GAMES } from './arcade.js';
import { InteractionDirector } from './interactions.js';
import { LabVisitorDirector } from './lab-visitors.js';
import { KyoumaCutscene } from './kyouma-cutscene.js';
import { KurisuCutscene } from './kurisu-cutscene.js';
import { StudioGroupChat } from './group-chat.js';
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
const provOpencodeBtn = document.getElementById('prov-opencode');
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
const statTokens = document.getElementById('stat-tokens');
const statTokenRate = document.getElementById('stat-token-rate');
const chipTokens = document.getElementById('chip-tokens');
const officeStats = document.getElementById('office-stats');
const emptyBanner = document.getElementById('empty-banner');
const officeLegend = document.getElementById('office-legend');
const aquariumLegend = document.getElementById('aquarium-legend');
const arcadeLegend = document.getElementById('arcade-legend');
const roomZoomBar = document.getElementById('room-zoom-bar');
const roomZoomRooms = document.getElementById('room-zoom-rooms');
const btnZoomOut = document.getElementById('btn-zoom-out');
const btnZoomIn = document.getElementById('btn-zoom-in');
const btnZoomReset = document.getElementById('btn-zoom-reset');
const sidePanel = document.getElementById('side-panel');

// Model Usage sidebar elements
const usageTabs = Array.from(document.querySelectorAll('[data-usage-scope]'));
const usageTotEl = document.getElementById('usage-tot');
const usageOutEl = document.getElementById('usage-out');
const usageCacheEl = document.getElementById('usage-cache');
const usageRateEl = document.getElementById('usage-rate');
const usageListEl = document.getElementById('usage-list');

// Sidebar containers
const officeSidebar = document.getElementById('office-sidebar');
const aquariumSidebar = document.getElementById('aquarium-sidebar');
const arcadeSidebar = document.getElementById('arcade-sidebar');

// Arcade stage & sidebar elements
const arcadeStageEl = document.getElementById('arcade-stage');
const arcadeIframeWrapEl = document.getElementById('arcade-iframe-wrap');
const arcadeIframeEl = document.getElementById('arcade-iframe');
const arcadeCanvasEl = document.getElementById('arcade-canvas');
const arcadeMarqueeTitleEl = document.getElementById('arcade-marquee-title');
const arcadeMarqueeBadgeEl = document.getElementById('arcade-marquee-badge');
const arcadeScanlinesEl = document.getElementById('arcade-scanlines');
const arcadeGameListEl = document.getElementById('arcade-game-list');
const arcadeControlsListEl = document.getElementById('arcade-controls-list');
const arcadeCtrlGameEl = document.getElementById('arcade-ctrl-game');
const btnArcadeReset = document.getElementById('btn-arcade-reset');
const btnArcadeResetSide = document.getElementById('btn-arcade-reset-side');
const btnArcadeScanlines = document.getElementById('btn-arcade-scanlines');
const btnArcadeSound = document.getElementById('btn-arcade-sound');
const btnArcadeFocus = document.getElementById('btn-arcade-focus');

// Office sidebar elements
const rosterList = document.getElementById('roster-list');
const rosterCount = document.getElementById('roster-count');
const feedList = document.getElementById('feed-list');
const inspector = document.getElementById('inspector');
const inspectorBody = document.getElementById('inspector-body');

// Aquarium sidebar elements
const aquaCoinsSide = document.getElementById('aqua-coins-side');
const aquaCleanVal = document.getElementById('aqua-clean-val');
const aquaCleanBar = document.getElementById('aqua-clean-bar');
const aquaSpeciesVal = document.getElementById('aqua-species-val');
const aquaToolGrid = document.getElementById('aqua-tool-grid');
const aquaLightGrid = document.getElementById('aqua-light-grid');
const fishCountEl = document.getElementById('fish-count');
const fishRosterEl = document.getElementById('fish-roster');
const fishShopEl = document.getElementById('fish-shop');
const adoptNameInput = document.getElementById('adopt-name-input');
const fishInspector = document.getElementById('fish-inspector');
const fishInspectorBody = document.getElementById('fish-inspector-body');
const decorGrid = document.getElementById('decor-grid');
const btnAutofeed = document.getElementById('btn-autofeed');

// Controls
const btnPluginSg = document.getElementById('btn-plugin-sg');
const pluginSgLbl = document.getElementById('plugin-sg-lbl');
const btnPluginBar = document.getElementById('btn-plugin-bar');
const pluginBarLbl = document.getElementById('plugin-bar-lbl');
const btnWorldline = document.getElementById('btn-worldline');
const worldlineValEl = document.getElementById('worldline-val');
const btnTheme = document.getElementById('btn-theme');
const btnSound = document.getElementById('btn-sound');
const btnDemo = document.getElementById('btn-demo');
const btnEmptyDemo = document.getElementById('btn-empty-demo');
const btnSpawn = document.getElementById('btn-spawn');
const btnHuddle = document.getElementById('btn-huddle');
const btnVisit = document.getElementById('btn-visit');
const btnKyouma = document.getElementById('btn-kyouma');
const btnKurisu = document.getElementById('btn-kurisu');
const btnBackOffice = document.getElementById('btn-back-office');
const btnFeed = document.getElementById('btn-feed');
const btnGoldenTreat = document.getElementById('btn-golden-treat');
const btnCleanTank = document.getElementById('btn-clean-tank');
const btnCollectCoins = document.getElementById('btn-collect-coins');
const btnPanel = document.getElementById('btn-panel');
const btnCloseInspector = document.getElementById('btn-close-inspector');
const btnCloseFishInspector = document.getElementById('btn-close-fish-inspector');

let activeTab = 'office'; // 'office' | 'aquarium' | 'arcade'
document.body.dataset.tab = activeTab;
let activeProvider = 'agy'; // 'claude' | 'agy' | 'opencode'
let activeWorldline = 'sg'; // 'sg' (1.048596) | 'sg0' (1.130205 Beta / Black Okabe)
let hoveredLabProp = null;
let hoveredDoor = null;
let hoveredPlaqueId = null;
let panDrag = { active: false, moved: false, startX: 0, startY: 0, lastX: 0, lastY: 0 };
let lastZoomPctText = '100%';
let lastZoomRoomId = '__init__';

const ROOM_SHORT_LABEL = {
  architect: () => (steinsGatePlugin.isEnabled() ? 'LAB' : 'ARCH'),
  research:  () => 'LIB',
  devops:    () => 'BUILD',
  coding:    () => 'STUDIO',
  qa:        () => 'QA',
  lounge:    () => 'CAFE',
  reflux_bar:() => 'BAR',
};

function getZoomableRooms() {
  return ROOMS.filter((r) => r.id !== 'foyer');
}

function focusRoomZoom(roomId, playSfx = true) {
  if (!roomId || roomId === 'all') {
    renderer.resetZoom();
  } else if (renderer.camera.roomId === roomId && renderer.camera.targetZoom > 1.08) {
    renderer.resetZoom();
  } else {
    renderer.zoomToRoom(roomId);
  }
  syncRoomZoomUI(true);
  if (playSfx && activeTab === 'office') sfx.softClick();
}

function renderRoomZoomBar() {
  if (!roomZoomRooms) return;
  const rooms = getZoomableRooms();
  const frag = document.createDocumentFragment();

  const allBtn = document.createElement('button');
  allBtn.type = 'button';
  allBtn.className = 'rz-btn';
  allBtn.dataset.roomId = 'all';
  allBtn.style.setProperty('--rz-accent', 'var(--accent-active)');
  allBtn.title = 'Full Office Overview (Key 0 / Esc)';
  allBtn.textContent = 'ALL';
  allBtn.addEventListener('click', () => {
    renderer.resetZoom();
    syncRoomZoomUI(true);
    if (activeTab === 'office') sfx.softClick();
  });
  frag.appendChild(allBtn);

  rooms.forEach((room, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'rz-btn';
    btn.dataset.roomId = room.id;
    btn.style.setProperty('--rz-accent', room.accent || '#ffbd59');
    btn.title = `Zoom into ${room.label} (Key ${idx + 1})`;
    const dot = document.createElement('span');
    dot.className = 'rz-dot';
    const lbl = document.createElement('span');
    const shortFn = ROOM_SHORT_LABEL[room.id];
    lbl.textContent = shortFn ? shortFn() : room.label.slice(0, 6);
    btn.appendChild(dot);
    btn.appendChild(lbl);
    btn.addEventListener('click', () => focusRoomZoom(room.id, true));
    frag.appendChild(btn);
  });

  roomZoomRooms.replaceChildren(frag);
  syncRoomZoomUI(true);
}

function syncRoomZoomUI(force = false) {
  const zoomed = renderer.camera.targetZoom > 1.04;
  const pct = `${Math.round(renderer.camera.zoom * 100)}%`;
  const activeRoomId = zoomed ? (renderer.camera.roomId || '__custom__') : 'all';

  if (btnZoomReset && (force || pct !== lastZoomPctText)) {
    lastZoomPctText = pct;
    btnZoomReset.textContent = pct;
    btnZoomReset.classList.toggle('zoomed', zoomed);
  }
  if (roomZoomRooms && (force || activeRoomId !== lastZoomRoomId)) {
    lastZoomRoomId = activeRoomId;
    roomZoomRooms.querySelectorAll('.rz-btn[data-room-id]').forEach((btn) => {
      const id = btn.dataset.roomId;
      btn.classList.toggle('active', id === activeRoomId);
    });
  }
  canvas.classList.toggle('can-pan', activeTab === 'office' && renderer.camera.zoom > 1.04);
}

if (btnZoomIn) {
  btnZoomIn.addEventListener('click', () => {
    renderer.zoomBy(0.4);
    syncRoomZoomUI(true);
    if (activeTab === 'office') sfx.softClick();
  });
}
if (btnZoomOut) {
  btnZoomOut.addEventListener('click', () => {
    renderer.zoomBy(-0.4);
    syncRoomZoomUI(true);
    if (activeTab === 'office') sfx.softClick();
  });
}
if (btnZoomReset) {
  btnZoomReset.addEventListener('click', () => {
    renderer.resetZoom();
    syncRoomZoomUI(true);
    if (activeTab === 'office') sfx.softClick();
  });
}
let studioTerminal = null;
try {
  const savedProv = localStorage.getItem('agent_office_provider_v1');
  if (savedProv === 'claude' || savedProv === 'agy' || savedProv === 'opencode') activeProvider = savedProv;
} catch {}

const PROVIDER_META = {
  claude: {
    pageTitle: 'CLAUDE AGENT OFFICE — 2D Pixel HQ',
    brandTitle: 'CLAUDE AGENT OFFICE',
    icon: '/favicon.svg',
    cliName: 'claude',
    cliLabel: 'Claude CLI',
    statueLabel: 'Claude',
    mascotName: 'Claude Crab',
    mascotDesc: 'Legendary Claude crab roaming the sand!',
    mascotSprite: './assets/aquarium/clawd_crab.png?v=3',
  },
  agy: {
    pageTitle: 'AGY AGENT OFFICE — 2D Pixel HQ',
    brandTitle: 'AGY AGENT OFFICE',
    icon: '/favicon-agy.svg',
    cliName: 'agy',
    cliLabel: 'agy CLI',
    statueLabel: 'Agy',
    mascotName: 'Agy Manta',
    mascotDesc: 'Glowing Antigravity manta gliding the reef!',
    mascotSprite: './assets/aquarium/agy_mascot.png',
  },
  opencode: {
    pageTitle: 'OPENCODE AGENT OFFICE — 2D Pixel HQ',
    brandTitle: 'OPENCODE AGENT OFFICE',
    icon: '/favicon-opencode.svg',
    cliName: 'opencode',
    cliLabel: 'OpenCode CLI',
    statueLabel: 'OpenCode',
    mascotName: 'OpenCode Crab',
    mascotDesc: 'Terminal-savvy crab patrolling the reef!',
    mascotSprite: './assets/aquarium/clawd_crab.png?v=3',
  },
};

const aquarium = new AquariumEngine(canvas, (data) => {
  updateAquariumUI(data);
});

const arcade = new RetroArcade({
  stageEl: arcadeStageEl,
  iframeWrapEl: arcadeIframeWrapEl,
  iframeEl: arcadeIframeEl,
  canvasEl: arcadeCanvasEl,
  marqueeTitleEl: arcadeMarqueeTitleEl,
  marqueeBadgeEl: arcadeMarqueeBadgeEl,
  scanlinesEl: arcadeScanlinesEl,
  onStateChange: (snap) => updateArcadeUI(snap),
  onRequestExit: () => switchTab('office'),
  onRewardCoins: (amount) => {
    aquarium.data.coins = Math.min(99999, (aquarium.data.coins || 0) + amount);
    aquarium.scheduleSave();
    updateAquariumUI(aquarium.data);
  },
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
window.__officeDebug = { entities, overlays: true };
let latestRawSnapshot = { agents: [], activityLog: [], demoRunning: false, totalToolsExecuted: 0 };
let latestSnapshot = { agents: [], activityLog: [], demoRunning: false, totalToolsExecuted: 0 };
let latestUsage = { updatedAt: 0, windowHours: 24, models: [], totals: { all: {}, claude: {}, agy: {}, opencode: {} } };
let usageScope = 'all'; // 'all' | 'claude' | 'agy' | 'opencode'
let selectedId = null;
let hoveredId = null;
let fishTankHovered = false;
let hoveredArcade = null;

function formatCompactTokens(n) {
  const num = Number(n) || 0;
  if (num >= 1_000_000_000) return `${(num / 1_000_000_000).toFixed(1)}B`;
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(num >= 10_000_000 ? 1 : 2)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(num >= 100_000 ? 0 : 1)}k`;
  return String(Math.round(num));
}

function getModelFamilyClass(modelName, provider) {
  const lower = String(modelName || '').toLowerCase();
  if (provider === 'opencode') return 'fam-opencode';
  if (lower.includes('flash') || lower.includes('haiku')) return 'fam-flash';
  if (lower.includes('claude') || provider === 'claude') return 'fam-claude';
  return 'fam-gemini';
}

function renderModelUsage() {
  if (!usageListEl) return;
  const allModels = Array.isArray(latestUsage?.models) ? latestUsage.models : [];
  const scopedModels = usageScope === 'all'
    ? allModels
    : allModels.filter((m) => m.provider === usageScope);

  const totals = usageScope === 'all'
    ? (latestUsage?.totals?.all || {})
    : (latestUsage?.totals?.[usageScope] || {});

  for (const tab of usageTabs) {
    const isActive = tab.dataset.usageScope === usageScope;
    tab.classList.toggle('active', isActive);
    tab.setAttribute('aria-selected', isActive ? 'true' : 'false');
  }

  const totTok = totals.totalTokens || 0;
  const outTok = totals.outputTokens || 0;
  const cachePct = totals.cacheHitRate || 0;
  const rateTok = totals.tokensPerMin || 0;

  if (usageTotEl) usageTotEl.textContent = formatCompactTokens(totTok);
  if (usageOutEl) usageOutEl.textContent = formatCompactTokens(outTok);
  if (usageCacheEl) usageCacheEl.textContent = `${cachePct}%`;
  if (usageRateEl) usageRateEl.textContent = `${formatCompactTokens(rateTok)}/m`;

  if (statTokens) statTokens.textContent = formatCompactTokens(totTok);
  if (statTokenRate) statTokenRate.textContent = `${formatCompactTokens(rateTok)}/m`;
  if (chipTokens) {
    chipTokens.title = `24h Model Usage (${usageScope === 'all' ? 'All' : usageScope.toUpperCase()}) · Total ${formatCompactTokens(totTok)} · Out ${formatCompactTokens(outTok)} · Cache ${cachePct}% · ${formatCompactTokens(rateTok)} tok/min`;
  }

  usageListEl.replaceChildren();
  if (scopedModels.length === 0) {
    const empty = document.createElement('div');
    empty.style.cssText = 'padding:6px 4px;color:#8e86ad;font-size:15px;';
    empty.textContent = usageScope === 'all'
      ? 'No model token usage recorded in last 24h.'
      : `No ${usageScope.toUpperCase()} model usage in last 24h.`;
    usageListEl.appendChild(empty);
    return;
  }

  const maxTok = Math.max(1, ...scopedModels.map((m) => m.totalTokens || 0));
  for (const m of scopedModels.slice(0, 8)) {
    const card = document.createElement('div');
    const fam = getModelFamilyClass(m.model, m.provider);
    card.className = `usage-card ${fam}${m.active ? ' active' : ''}`;
    card.title = `${m.label} (${m.model})\nRequests: ${m.requests}\nInput: ${formatCompactTokens(m.inputTokens)} · Cache Read: ${formatCompactTokens(m.cacheReadTokens)} · Output: ${formatCompactTokens(m.outputTokens)}\nLatest Context: ${formatCompactTokens(m.lastContextTokens)} · Cache Hit: ${m.cacheHitRate}%`;

    const top = document.createElement('div');
    top.className = 'usage-top';

    const nameWrap = document.createElement('div');
    nameWrap.className = 'usage-name-wrap';
    if (m.active) {
      const dot = document.createElement('span');
      dot.className = 'usage-live-dot';
      dot.title = 'Active now';
      nameWrap.appendChild(dot);
    }
    const nameEl = document.createElement('span');
    nameEl.className = 'usage-name';
    nameEl.textContent = m.label || m.model;
    nameWrap.appendChild(nameEl);

    const reqs = document.createElement('span');
    reqs.className = 'usage-reqs';
    reqs.textContent = `${m.requests}r`;

    top.append(nameWrap, reqs);

    const track = document.createElement('div');
    track.className = 'usage-bar-track';
    const fill = document.createElement('div');
    fill.className = 'usage-bar-fill';
    const pct = Math.max(4, Math.round(((m.totalTokens || 0) / maxTok) * 100));
    fill.style.width = `${pct}%`;
    track.appendChild(fill);

    const meta = document.createElement('div');
    meta.className = 'usage-meta';

    const statsSpan = document.createElement('span');
    statsSpan.textContent = `${formatCompactTokens(m.totalTokens)} · OUT ${formatCompactTokens(m.outputTokens)} · CTX ${formatCompactTokens(m.lastContextTokens)}`;
    meta.appendChild(statsSpan);

    if (m.tokensPerMin > 0) {
      const ratePill = document.createElement('span');
      ratePill.className = 'usage-rate-pill';
      ratePill.textContent = `${formatCompactTokens(m.tokensPerMin)}/m`;
      meta.appendChild(ratePill);
    } else {
      const cacheSpan = document.createElement('span');
      cacheSpan.textContent = `${m.cacheHitRate}%C`;
      meta.appendChild(cacheSpan);
    }

    card.append(top, track, meta);
    usageListEl.appendChild(card);
  }
}

for (const tab of usageTabs) {
  tab.addEventListener('click', () => {
    usageScope = tab.dataset.usageScope || 'all';
    renderModelUsage();
  });
}

fetch('/api/usage')
  .then((r) => (r.ok ? r.json() : null))
  .then((data) => {
    if (data && Array.isArray(data.models)) {
      latestUsage = data;
      renderModelUsage();
    }
  })
  .catch(() => {});

const FISH_TANK_ITEM = FURNITURE.find((f) => f.type === 'fish_tank') || { x: 31, y: 17, w: 3, h: 2 };
const ARCADE_ITEMS = FURNITURE.filter((f) => f.type === 'arcade');

function isInsideFishTank(wx, wy) {
  const x0 = FISH_TANK_ITEM.x * TILE;
  const y0 = FISH_TANK_ITEM.y * TILE - 2;
  const x1 = (FISH_TANK_ITEM.x + FISH_TANK_ITEM.w) * TILE;
  const y1 = (FISH_TANK_ITEM.y + FISH_TANK_ITEM.h) * TILE + 2;
  return wx >= x0 && wx <= x1 && wy >= y0 && wy <= y1;
}

function findArcadeAt(wx, wy) {
  for (const cab of ARCADE_ITEMS) {
    const x0 = cab.x * TILE + 2;
    const y0 = cab.y * TILE - 2;
    const x1 = (cab.x + cab.w) * TILE - 2;
    const y1 = (cab.y + cab.h) * TILE + 2;
    if (wx >= x0 && wx <= x1 && wy >= y0 && wy <= y1) return cab;
  }
  return null;
}

function filterSnapshotForProvider(raw) {
  return femmeBarPlugin.injectResident(steinsGatePlugin.filterSnapshot(raw, activeProvider));
}

const pxIcon = (name) => `<img src="/assets/icons/${name}.svg" alt="" class="px-icon" />`;

function setProvider(mode, playSfx = true) {
  activeProvider = mode === 'agy' || mode === 'opencode' ? mode : 'claude';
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
  if (provOpencodeBtn) provOpencodeBtn.classList.toggle('active', activeProvider === 'opencode');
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
  if (groupChat) groupChat.setProvider(activeProvider);

  syncSnapshot(latestRawSnapshot);
  renderModelUsage();
  updateAquariumUI(aquarium.data);
  if (playSfx) sfx.softClick();
}

// Office Cat hangs out on the expanded Cafe Lounge woven rug
const cat = {
  x: 25.5 * TILE,
  y: 18.8 * TILE,
  tx: 25.5 * TILE,
  ty: 18.8 * TILE,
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
  const sgOn = steinsGatePlugin.isEnabled();
  const roleOrder = {
    lead:     sgOn ? ['lead-0'] : ['lead-0', 'lead-1'],
    lab_daru: ['daru-0'],
    plan:     sgOn ? ['explore-0', 'coder-0', 'coder-1'] : ['lead-1', 'explore-0', 'coder-0'],
    explore:  ['explore-0', 'coder-1', 'qa-0'],
    devops:   ['devops-0', 'coder-1', 'coder-0'],
    coder:    ['coder-0', 'coder-1', 'explore-0'],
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
  const fallback = preferred[0] || 'coder-0';
  deskAssignments.set(agentId, fallback);
  return fallback;
}

function isFutureGadgetLabMember(ent) {
  if (!steinsGatePlugin.isEnabled()) return false;
  return ent.avatarIndex === 0
    || ent.avatarIndex === 6
    || ent.avatarIndex === 7
    || ent.role === 'lead'
    || ent.role === 'lab_okabe'
    || ent.role === 'lab_daru';
}

function chooseTargetForAgent(ent) {
  const { status, role } = ent;
  const idx = hashId(ent.id);

  if (status === 'leaving') {
    return { tx: ZONES.door.x, ty: ZONES.door.y, facing: 'down', seated: false, zone: 'door', deskId: null };
  }

  // --- Femme Soule (Drunken Goddess Reflux): tends Reflux Bar, lounges in VIP booths & pours drinks ---
  if (femmeBarPlugin.isEnabled() && (role === 'bar_femme' || ent.avatarIndex === 12) && ZONES.femmeSpots.length > 0) {
    const spot = ZONES.femmeSpots[(ent.barSpotIdx ?? 0) % ZONES.femmeSpots.length];
    return {
      tx: spot.x,
      ty: spot.y,
      facing: spot.facing,
      seated: spot.activity === 'booth',
      zone: 'reflux_bar',
      deskId: null,
    };
  }

  // --- Okabe Rintaro (Lab Member 001): paces Future Gadget Lab (only when Steins;Gate plugin is ON) ---
  if (steinsGatePlugin.isEnabled() && (role === 'lab_okabe' || ent.avatarIndex === 6) && ZONES.okabeSpots.length > 0) {
    const spot = ZONES.okabeSpots[(ent.labSpotIdx ?? 0) % ZONES.okabeSpots.length];
    return {
      tx: spot.x,
      ty: spot.y,
      facing: spot.facing,
      seated: spot.activity === 'sofa',
      zone: 'architect',
      deskId: null,
    };
  }

  // --- Itaru "Daru" Hashida (Lab Member 003): hacks at his X68000 desk (only when Steins;Gate plugin is ON) ---
  if (steinsGatePlugin.isEnabled() && (role === 'lab_daru' || ent.avatarIndex === 7) && ZONES.daruSpots.length > 0) {
    const step = (ent.labSpotIdx ?? 0) % 5;
    if (step <= 2) {
      const d = deskById('daru-0');
      return { tx: d.chair.x, ty: d.chair.y, facing: d.facing, seated: true, zone: 'architect', deskId: d.id };
    }
    const spot = ZONES.daruSpots[1 + ((step - 3) % (ZONES.daruSpots.length - 1))];
    return { tx: spot.x, ty: spot.y, facing: spot.facing, seated: false, zone: 'architect', deskId: null };
  }

  // --- Primary Lead / Architect (Kurisu in Lab mode, Executive Lead in Normal Office mode) ---
  if (role === 'lead' || ent.avatarIndex === 0) {
    if (status === 'idle') {
      const mode = (ent.labSpotIdx ?? 0) % 4;
      if (mode === 0) {
        const d = deskById(getOrAssignDesk(ent.id, role));
        return { tx: d.chair.x, ty: d.chair.y, facing: d.facing, seated: true, zone: 'architect', deskId: d.id };
      }
      if (mode === 1 && ZONES.labSofaSpots.length > 0) {
        const s = ZONES.labSofaSpots[0];
        return { tx: s.x, ty: s.y, facing: s.facing, seated: true, zone: 'architect', deskId: null };
      }
      const spot = ZONES.architectSpots[(mode + Math.floor(ent.actionCount || 0)) % ZONES.architectSpots.length];
      return { tx: spot.x, ty: spot.y, facing: spot.facing, seated: false, zone: 'architect', deskId: null };
    }
    if (status === 'meeting' || status === 'planning' || (status === 'reading' && (ent.actionCount % 3 === 1))) {
      const spot = ZONES.architectSpots[(idx + Math.floor(ent.actionCount || 0)) % ZONES.architectSpots.length];
      return { tx: spot.x, ty: spot.y, facing: spot.facing, seated: false, zone: 'architect', deskId: null };
    }
    const d = deskById(getOrAssignDesk(ent.id, role));
    return { tx: d.chair.x, ty: d.chair.y, facing: d.facing, seated: true, zone: 'architect', deskId: d.id };
  }

  if (status === 'idle') {
    const idlePool = (femmeBarPlugin.isEnabled() && ZONES.barSpots.length > 0)
      ? [...ZONES.loungeSpots, ...ZONES.barSpots]
      : ZONES.loungeSpots;
    const spotIdx = ent.loungeSpotIdx ?? (idx % idlePool.length);
    const spot = idlePool[spotIdx % idlePool.length];
    const inBar = spot.x >= 36;
    return {
      tx: spot.x,
      ty: spot.y,
      facing: spot.facing,
      seated: spot.activity === 'sofa' || spot.activity === 'bar_stool',
      zone: inBar ? 'reflux_bar' : 'lounge',
      deskId: null,
    };
  }

  if (status === 'meeting') {
    const spot = ZONES.researchSpots[(idx + Math.floor(ent.actionCount || 0)) % ZONES.researchSpots.length];
    return { tx: spot.x, ty: spot.y, facing: spot.facing, seated: false, zone: 'research', deskId: null };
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
  // Hard confinement guard: Femme Soule always stays inside Reflux Bar (x >= 36)
  if (
    femmeBarPlugin.isEnabled()
    && (ent.id === 'resident-femme' || ent.role === 'bar_femme' || ent.avatarIndex === 12)
    && target.tx < 36
    && ZONES.femmeSpots.length > 0
  ) {
    const sp = ZONES.femmeSpots[(ent.barSpotIdx ?? 0) % ZONES.femmeSpots.length];
    target = {
      tx: sp.x,
      ty: sp.y,
      facing: sp.facing,
      seated: sp.activity === 'booth',
      zone: 'reflux_bar',
      deskId: null,
    };
  }
  const curTx = Math.floor(ent.x / TILE);
  const curTy = Math.floor(ent.y / TILE);
  ent.targetFacing = target.facing;
  ent.targetSeated = target.seated;
  ent.zone = target.zone;
  ent.assignedDesk = target.deskId ?? null;

  if (curTx === target.tx && curTy === target.ty) {
    const pos = tileCenter(target.tx, target.ty);
    if (target.seated) {
      ent.x = pos.x;
      ent.y = pos.y;
    }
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

let groupChat = null;
let labVisitors = null;
let kyoumaCutscene = null;
let kurisuCutscene = null;

const interactions = new InteractionDirector({
  renderer,
  sfx,
  setEntityTarget,
  chooseTargetForAgent,
  onChatEvent: (ev) => {
    if (!groupChat || !ev) return;
    if (ev.kind === 'system') {
      groupChat.postSystem(ev.text);
    } else if (ev.kind === 'typing') {
      groupChat.setTyping(ev.name, ev.durationMs);
    } else if (ev.kind === 'message') {
      groupChat.postAgentMessage(ev);
    }
  },
});

groupChat = new StudioGroupChat({
  listEl: document.getElementById('gchat-list'),
  typingEl: document.getElementById('gchat-typing'),
  formEl: document.getElementById('gchat-form'),
  inputEl: document.getElementById('gchat-input'),
  unreadBadgeEl: document.getElementById('chat-unread'),
  channelLabelEl: document.getElementById('chat-channel-label'),
  quickButtons: document.querySelectorAll('[data-chat-prompt]'),
  getEntities: () => entities,
  onSelectAgent: (id) => selectAgent(id),
  onUserPromptActions: (action) => {
    const nowSec = performance.now() / 1000;
    if (!action) return;
    if (action.type === 'huddle') {
      interactions.triggerTeamHuddle(entities, nowSec, activeTab === 'office');
    } else if (action.type === 'wave' && Array.isArray(action.agents)) {
      for (const a of action.agents) {
        a.waveUntil = nowSec + 1.3;
        renderer.spawnParticle(a.x, a.y - 28, 'HEY!', '#ffcf70', 'spark');
      }
    } else if (action.type === 'cheer' && Array.isArray(action.agents)) {
      for (const a of action.agents) {
        a.waveUntil = nowSec + 1.6;
        renderer.spawnParticle(a.x, a.y - 28, 'SHIP IT!', '#64e38c', 'spark');
      }
    } else if (action.type === 'note' && action.from) {
      action.from.waveUntil = nowSec + 1.1;
      if (action.to) {
        renderer.spawnPacket(action.from, action.to, 'note', 'CHAT');
      }
    } else if (action.type === 'worldline') {
      requestWorldlineShift(action.worldline, true, action.worldline === 'sg0' ? 'Manual shift to Steins;Gate 0' : '');
    } else if (action.type === 'roundtable') {
      interactions.triggerLabRoundTable(entities, nowSec, activeTab === 'office');
    } else if (action.type === 'phonewave') {
      interactWithLabProp({ type: 'phonewave_bench', x: 4, y: 7, w: 3, h: 2 }, nowSec);
    } else if (action.type === 'visit') {
      labVisitors.startVisit(action.visitor || null, entities, nowSec, activeTab === 'office', true);
    } else if (action.type === 'bar_drink') {
      if (femmeBarPlugin.isEnabled()) {
        triggerFemmeDrink(nowSec, true);
      }
    } else if (action.type === 'kyouma') {
      triggerKyoumaCutscene();
    } else if (action.type === 'kurisu') {
      triggerKurisuCutscene();
    }
  },
  sfx,
});
groupChat.setProvider(activeProvider);

// Office sidebar 4-tab switcher: usage | office | chat | log
const officeSideTabBtns = document.querySelectorAll('.office-side-tab[data-office-tab]');
const officeSidePanes = document.querySelectorAll('.office-tab-pane[data-office-pane]');
const VALID_OFFICE_SIDE_TABS = new Set(['usage', 'office', 'chat', 'log']);
let activeOfficeSideTab = 'usage';

function setOfficeSideTab(tab, opts = {}) {
  const next = VALID_OFFICE_SIDE_TABS.has(tab) ? tab : 'usage';
  activeOfficeSideTab = next;
  for (const btn of officeSideTabBtns) {
    const isActive = btn.dataset.officeTab === next;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
  }
  for (const pane of officeSidePanes) {
    pane.hidden = pane.dataset.officePane !== next;
  }
  if (groupChat) groupChat.setPane(next);
  if (!opts.silent) {
    try { localStorage.setItem('agent_office_side_tab_v1', next); } catch {}
  }
}

for (const btn of officeSideTabBtns) {
  btn.addEventListener('click', () => {
    setOfficeSideTab(btn.dataset.officeTab);
    sfx.softClick();
  });
}

{
  let savedTab = 'usage';
  try {
    const stored = localStorage.getItem('agent_office_side_tab_v1');
    if (VALID_OFFICE_SIDE_TABS.has(stored)) savedTab = stored;
  } catch {}
  setOfficeSideTab(savedTab, { silent: true });
}

function triggerKyoumaCutscene() {
  if (!steinsGatePlugin.isEnabled() || !kyoumaCutscene) return;
  if (kurisuCutscene && kurisuCutscene.isPlaying()) kurisuCutscene.skip();
  if (activeTab !== 'office') switchTab('office');
  const okabe = entities.get('resident-okabe');
  const nowSec = performance.now() / 1000;
  if (okabe) {
    okabe.facing = 'down';
    okabe.waveUntil = nowSec + 2.2;
    okabe.status = 'reading';
    okabe.detail = activeWorldline === 'sg0' ? 'Hououin Kyouma... Re-Awake!' : 'Waga na wa Hououin Kyouma!!';
    renderer.spawnPixelSparks(okabe.x, okabe.y - 16, '#ffdf5e', 14);
  }
  kyoumaCutscene.start(activeWorldline, activeTab === 'office');
}

kyoumaCutscene = new KyoumaCutscene({
  sfx,
  onFinish: ({ worldline, skipped }) => {
    const nowSec = performance.now() / 1000;
    const okabe = entities.get('resident-okabe');
    const kurisu = [...entities.values()].find((e) => e.avatarIndex === 0 || e.id === 'resident-kurisu');
    const daru = entities.get('resident-daru');
    const isZero = worldline === 'sg0';

    if (okabe) {
      okabe.waveUntil = nowSec + 1.8;
      okabe.socialBubble = {
        text: 'El Psy Kongroo.',
        style: 'huddle',
        until: nowSec + 3.4,
      };
      renderer.spawnPixelSparks(okabe.x, okabe.y - 18, '#ffbd59', 14);
      renderer.spawnParticle(okabe.x - 22, okabe.y - 30, 'EL PSY KONGROO', '#ffdf5e', 'spark');
    }

    if (!skipped && groupChat) {
      if (okabe) {
        groupChat.postAgentMessage({
          agent: okabe,
          text: isZero
            ? 'Waga na wa Hououin Kyouma!! Operation Skuld begins now. El Psy Kongroo!'
            : 'Fwahaha! Waga na wa Hououin Kyouma! Everything is the choice of Steins;Gate. El Psy Kongroo!',
          tag: 'TEAM',
        });
      }
      if (kurisu) {
        setTimeout(() => {
          groupChat.postAgentMessage({
            agent: kurisu,
            mention: 'Okabe',
            text: isZero
              ? '[Amadeus Kurisu]: Welcome back, Hououin Kyouma... I knew you were still in there.'
              : 'Honestly, how many times are you going to do that pose in the lab?!',
            tag: 'CHAT',
          });
        }, 1100);
      }
      if (daru) {
        setTimeout(() => {
          groupChat.postAgentMessage({
            agent: daru,
            text: isZero ? 'Whoa—Okarin is BACK! Firing up the X68000!' : 'Classic Okarin. 10/10 chuuni form.',
            tag: 'TEAM',
          });
        }, 2100);
      }
    }
  },
});

function triggerKurisuCutscene() {
  if (!steinsGatePlugin.isEnabled() || !kurisuCutscene) return;
  if (kyoumaCutscene && kyoumaCutscene.isPlaying()) kyoumaCutscene.skip();
  if (activeTab !== 'office') switchTab('office');
  const kurisu = [...entities.values()].find((e) => e.avatarIndex === 0 || e.id === 'resident-kurisu');
  const nowSec = performance.now() / 1000;
  if (kurisu) {
    kurisu.facing = 'down';
    kurisu.waveUntil = nowSec + 2.0;
    renderer.spawnPixelSparks(kurisu.x, kurisu.y - 16, activeWorldline === 'sg0' ? '#5ce1e6' : '#ff7a9e', 14);
  }
  kurisuCutscene.start(activeWorldline, activeTab === 'office');
}

kurisuCutscene = new KurisuCutscene({
  sfx,
  onFinish: ({ worldline, skipped }) => {
    const nowSec = performance.now() / 1000;
    const okabe = entities.get('resident-okabe');
    const kurisu = [...entities.values()].find((e) => e.avatarIndex === 0 || e.id === 'resident-kurisu');
    const daru = entities.get('resident-daru');
    const isZero = worldline === 'sg0';

    if (kurisu) {
      kurisu.waveUntil = nowSec + 1.6;
      kurisu.socialBubble = {
        text: isZero ? '[Amadeus]: Online.' : 'Tina mo kinshi!!',
        style: 'chat',
        until: nowSec + 3.4,
      };
      renderer.spawnPixelSparks(kurisu.x, kurisu.y - 18, isZero ? '#7ef2ff' : '#ff9ec2', 14);
      renderer.spawnParticle(kurisu.x - 24, kurisu.y - 30, isZero ? 'AMADEUS [OK]' : 'TINA MO KINSHI!', isZero ? '#7ef2ff' : '#ff9ec2', 'spark');
    }

    if (!skipped && groupChat) {
      if (kurisu) {
        groupChat.postAgentMessage({
          agent: kurisu,
          mention: 'Okabe',
          text: isZero
            ? '[Amadeus Kurisu]: Even on 1.130205%, "-tina" is still forbidden, Okabe.'
            : 'Seriously, stop calling me Christina or The Zombie! Now get back to work, Assistant!',
          tag: 'TEAM',
        });
      }
      if (okabe) {
        setTimeout(() => {
          groupChat.postAgentMessage({
            agent: okabe,
            mention: 'Kurisu',
            text: isZero
              ? 'Heh... even as Amadeus, you still yell at me the same way, Kurisu.'
              : 'Fwahaha! That tsundere impression of Hououin Kyouma was magnificent, Christina!',
            tag: 'CHAT',
          });
        }, 1100);
      }
      if (daru) {
        setTimeout(() => {
          groupChat.postAgentMessage({
            agent: daru,
            text: 'Makise-shi doing the Kyouma laugh... blessed timeline confirmed.',
            tag: 'TEAM',
          });
        }, 2100);
      }
    }
  },
});

labVisitors = new LabVisitorDirector({
  renderer,
  sfx,
  setEntityTarget,
  tileCenter,
  onChatEvent: (ev) => {
    if (!groupChat || !ev) return;
    if (ev.kind === 'system') groupChat.postSystem(ev.text);
    else if (ev.kind === 'message') groupChat.postAgentMessage(ev);
  },
  onRewardCoins: (amount) => {
    aquarium.data.coins = Math.min(99999, (aquarium.data.coins || 0) + amount);
    aquarium.scheduleSave();
    updateAquariumUI(aquarium.data);
  },
  onRosterChange: () => updateOfficeUI(),
});

function applyWorldline(nextWl, reason = '', animate = true) {
  const sgOn = steinsGatePlugin.isEnabled();
  const normalized = sgOn && nextWl === 'sg0' ? 'sg0' : 'sg';
  const changed = normalized !== activeWorldline;
  activeWorldline = normalized;
  const isZero = activeWorldline === 'sg0';

  if (btnWorldline) {
    btnWorldline.classList.toggle('sg0', isZero);
    btnWorldline.title = isZero
      ? 'Steins;Gate 0 Beta Worldline (1.130205 β · Black Okabe) — Click to return to Steins;Gate (1.048596)'
      : 'Steins;Gate Worldline (1.048596) — Click to shift into Steins;Gate 0 (1.130205 β · Black Okabe)';
  }
  if (worldlineValEl) {
    worldlineValEl.textContent = isZero ? '1.130205 β' : '1.048596';
  }

  interactions.setWorldline(activeWorldline);
  groupChat.setWorldline(activeWorldline);
  if (labVisitors) labVisitors.setWorldline(activeWorldline);

  if (sgOn && changed && animate) {
    renderer.triggerReadingSteiner(activeWorldline);
    if (activeTab === 'office') sfx.readingSteiner(isZero);

    const okabe = entities.get('resident-okabe');
    const kurisu = [...entities.values()].find((e) => e.avatarIndex === 0 || e.id === 'resident-kurisu');
    const daru = entities.get('resident-daru');
    if (okabe) {
      okabe.detail = isZero ? 'Amadeus... quota is gone' : 'El Psy Kongroo...';
      okabe.status = 'reading';
      okabe.socialBubble = {
        text: isZero ? '1.130205%... Reading Steiner!' : '1.048596%... Steins Gate!',
        style: isZero ? 'chat' : 'huddle',
        until: performance.now() / 1000 + 3.4,
      };
    }
    if (daru) {
      daru.detail = isZero ? 'Patching Amadeus (X68000)' : 'Hacking SERN (X68000)';
    }
    if (kurisu && kurisu.isResident) {
      kurisu.detail = isZero ? 'Amadeus [Kurisu] · Standby' : 'Ready in Future Gadget Lab';
    }

    groupChat.postSystem(
      isZero
        ? `READING STEINER -> Worldline shifted to 1.130205% β (Steins;Gate 0 · Black Okabe).${reason ? ` ${reason}` : ''}`
        : 'READING STEINER -> Worldline restored to 1.048596% (Steins;Gate).',
    );
    if (okabe) {
      setTimeout(() => {
        groupChat.postAgentMessage({
          agent: okabe,
          text: isZero
            ? 'Quota hit zero... We slipped onto the β worldline (1.130205%). Hououin Kyouma is sealed.'
            : 'Fwahaha! Reading Steiner confirmed — we are back on the Steins;Gate worldline (1.048596%)! El Psy Kongroo!',
          tag: 'TEAM',
        });
      }, 650);
    }
    if (kurisu) {
      setTimeout(() => {
        groupChat.postAgentMessage({
          agent: kurisu,
          mention: 'Okabe',
          text: isZero
            ? '[Amadeus Kurisu] Connecting via Amadeus terminal... I am still here with you, Okabe.'
            : 'Welcome back to 1.048596%. Now stop monologuing and help me check the PhoneWave.',
          tag: 'SYNC',
        });
      }, 1500);
    }
  } else {
    renderer.worldline = activeWorldline;
  }
}

async function requestWorldlineShift(target = 'toggle', manual = true, reason = '') {
  try {
    const res = await fetch('/api/worldline', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ worldline: target, manual, reason }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.worldline) applyWorldline(data.worldline, reason, true);
      return;
    }
  } catch {}
  const fallback = target === 'toggle' ? (activeWorldline === 'sg0' ? 'sg' : 'sg0') : target;
  applyWorldline(fallback, reason, true);
}

let femmeDrinkToggle = 0;
function triggerFemmeDrink(nowSec, chatAnnounce = true) {
  if (!femmeBarPlugin.isEnabled()) return;
  const femme = entities.get('resident-femme');
  if (activeTab === 'office') {
    sfx.barPour();
    sfx.femmeVoice(femmeDrinkToggle++ % 3 === 2 ? 'darling' : 'kanpai', true);
  }
  if (!femme) return;
  femme.drunkUntil = nowSec + 10.5;
  femme.status = 'idle';
  femme.seated = false;
  femme.waveUntil = nowSec + 1.1;
  const line = FEMME_DRUNK_LINES[Math.floor(Math.random() * FEMME_DRUNK_LINES.length)];
  femme.detail = 'Drunken Goddess Reflux~ *hic*';
  femme.socialBubble = { text: line, style: 'chat', until: nowSec + 4.2 };
  renderer.spawnPixelSparks(femme.x, femme.y - 14, '#ff6ec7', 12);
  renderer.spawnParticle(femme.x - 16, femme.y - 28, 'REFLUX~!', '#ff85d4', 'spark');
  if (chatAnnounce && groupChat) {
    groupChat.postAgentMessage({ agent: femme, text: line, tag: 'CAFE' });
  }
}

function findLabPropAt(wx, wy) {
  const isZero = activeWorldline === 'sg0';
  const props = [
    ...steinsGatePlugin.getInteractiveProps(),
    ...femmeBarPlugin.getInteractiveProps(),
  ];
  for (const p of props) {
    const x0 = p.x * TILE;
    const y0 = p.type === 'lab_whiteboard' ? 6 : p.y * TILE;
    const x1 = (p.x + p.w) * TILE;
    const y1 = p.type === 'lab_whiteboard' ? 36 : (p.y + p.h) * TILE;
    if (wx >= x0 && wx <= x1 && wy >= y0 && wy <= y1) {
      const labels = {
        lab_coffee_table: isZero
          ? 'DIVERGENCE 1.130205 β · SHIFT TO STEINS;GATE'
          : 'DIVERGENCE 1.048596 · SHIFT TO STEINS;GATE 0',
        phonewave_bench: isZero
          ? 'PHONEWAVE (DECOMMISSIONED β) · INSPECT'
          : 'PHONEWAVE (TEMP) · FIRE D-MAIL EXPERIMENT',
        lab_crt_fridge: 'DR PEPPER FRIDGE & BRAUN CRT · CLICK',
        lab_whiteboard: isZero
          ? 'OPERATION SKULD BOARD · LAB BRIEFING'
          : 'WORLDLINE BOARD · LAB ROUND TABLE',
        lab_shelf: 'FUTURE GADGETS & LAB COAT · INSPECT',
        bar_counter: 'REFLUX BAR · POUR PINK ELIXIR FOR FEMME SOULE',
        bar_jukebox: 'REFLUX JUKEBOX · SPIN MIDNIGHT JAZZ',
      };
      return { ...p, label: labels[p.type] };
    }
  }
  return null;
}

function interactWithLabProp(prop, nowSec) {
  if (!prop) return;
  const cx = (prop.x + prop.w / 2) * TILE;
  const cy = prop.y * TILE;
  if (prop.type === 'bar_counter') {
    if (!femmeBarPlugin.isEnabled()) return;
    renderer.spawnPixelSparks(cx, cy + 6, '#ff6ec7', 12);
    renderer.spawnParticle(cx - 20, cy - 8, 'PINK ELIXIR!', '#ff85d4', 'spark');
    triggerFemmeDrink(nowSec, true);
    return;
  }
  if (prop.type === 'bar_jukebox') {
    if (!femmeBarPlugin.isEnabled()) return;
    if (activeTab === 'office') sfx.chimeJoin();
    renderer.spawnPixelSparks(cx, cy + 4, '#ffcf70', 10);
    renderer.spawnParticle(cx - 18, cy - 8, 'MIDNIGHT JAZZ', '#ffcf70', 'spark');
    const femme = entities.get('resident-femme');
    if (femme) {
      femme.waveUntil = nowSec + 1.2;
      femme.socialBubble = { text: 'Ooh, my favorite track~!', style: 'chat', until: nowSec + 3.2 };
    }
    return;
  }
  if (!steinsGatePlugin.isEnabled()) return;
  if (prop.type === 'lab_coffee_table') {
    requestWorldlineShift('toggle', true, activeWorldline === 'sg0' ? '' : 'Manual Divergence Meter shift');
    return;
  }
  if (prop.type === 'phonewave_bench') {
    if (activeWorldline === 'sg0') {
      renderer.spawnParticle(cx - 22, cy - 8, 'OFFLINE (β)', '#ff6b6b');
      if (activeTab === 'office') sfx.softClick();
    } else {
      renderer.phoneWaveBurst = 2.4;
      renderer.spawnPixelSparks(cx - 10, cy + 8, '#64e38c', 12);
      renderer.spawnPixelSparks(cx + 8, cy + 8, '#5ce1e6', 8);
      renderer.spawnParticle(cx - 18, cy - 8, 'GEL-NANA!', '#64e38c', 'spark');
      if (activeTab === 'office') sfx.phoneWave();
    }
    interactions.triggerLabPropReaction('phonewave_bench', entities, nowSec, activeTab === 'office');
    return;
  }
  if (prop.type === 'lab_crt_fridge') {
    renderer.crtChannel = (renderer.crtChannel + 1) % 3;
    renderer.spawnParticle(cx - 12, cy - 6, 'DR PEPPER!', '#ff6b6b');
    interactions.triggerLabPropReaction('lab_crt_fridge', entities, nowSec, activeTab === 'office');
    return;
  }
  if (prop.type === 'lab_whiteboard') {
    renderer.spawnParticle(cx - 18, 22, activeWorldline === 'sg0' ? 'SKULD BRIEF' : 'ROUND TABLE!', '#ffbd59', 'spark');
    interactions.triggerLabPropReaction('lab_whiteboard', entities, nowSec, activeTab === 'office');
    return;
  }
  if (prop.type === 'lab_shelf') {
    renderer.spawnPixelSparks(cx - 6, cy + 8, '#e8f0ff', 8);
    renderer.spawnParticle(cx - 16, cy - 6, activeWorldline === 'sg0' ? 'LAB COAT' : 'METAL UPA!', '#ffdf5e', 'spark');
    interactions.triggerLabPropReaction('lab_shelf', entities, nowSec, activeTab === 'office');
  }
}

function syncSnapshot(rawSnapshot) {
  latestRawSnapshot = rawSnapshot || { agents: [], activityLog: [], demoRunning: false, totalToolsExecuted: 0 };
  if (latestRawSnapshot.worldline) {
    applyWorldline(latestRawSnapshot.worldline, latestRawSnapshot.worldlineReason || '', entities.size > 0);
  }
  const snapshot = filterSnapshotForProvider(latestRawSnapshot);
  latestSnapshot = snapshot;
  const incomingIds = new Set();

  for (const a of snapshot.agents) {
    incomingIds.add(a.id);
    let ent = entities.get(a.id);

    if (!ent) {
      const isLabRes = a.isResident && isFutureGadgetLabMember(a);
      const isBarRes = a.isResident && (a.role === 'bar_femme' || a.avatarIndex === 12);
      const spawnTile = isBarRes
        ? { x: 40, y: 4 }
        : isLabRes
          ? (a.avatarIndex === 7
            ? { x: 10, y: 9 }
            : a.avatarIndex === 6
              ? { x: 7, y: 6 }
              : { x: 2, y: 9 })
          : ZONES.door;
      const spawnPos = tileCenter(spawnTile.x, spawnTile.y);
      ent = {
        ...a,
        x: spawnPos.x + ((isLabRes || isBarRes) ? 0 : (Math.random() * 8 - 4)),
        y: spawnPos.y,
        path: [],
        walking: false,
        atDestination: false,
        facing: isBarRes ? 'down' : 'up',
        targetFacing: isBarRes ? 'down' : 'up',
        seated: false,
        targetSeated: false,
        assignedDesk: null,
        zone: isBarRes ? 'reflux_bar' : isLabRes ? 'architect' : 'foyer',
        actionCount: 0,
        loungeSpotIdx: Math.floor(Math.random() * ZONES.loungeSpots.length),
        barSpotIdx: 0,
        drunkUntil: 0,
        labSpotIdx: 0,
        wanderTimer: 7 + Math.random() * 7,
        socialLock: false,
        socialBubble: null,
        waveUntil: 0,
      };
      entities.set(a.id, ent);
      setEntityTarget(ent, chooseTargetForAgent(ent));
      if (!isLabRes) {
        if (activeTab === 'office') sfx.chimeJoin();
        renderer.spawnParticle(ent.x - 10, ent.y - 24, '+JOIN', '#64e38c');
        interactions.onAgentJoined(ent, entities, performance.now() / 1000);
      }
    } else {
      const prevStatus = ent.status;
      const prevDetail = ent.detail;
      // Preserve live autonomous resident status/detail for Okabe, Daru & Femme Soule
      if (a.isResident && (a.role === 'lab_okabe' || a.role === 'lab_daru' || a.role === 'bar_femme')) {
        Object.assign(ent, a, { status: ent.status, detail: ent.detail });
      } else {
        Object.assign(ent, a);
      }

      if (prevStatus !== a.status || prevDetail !== a.detail) {
        ent.actionCount = (ent.actionCount || 0) + 1;
        const nowSec = performance.now() / 1000;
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
        interactions.onAgentStatusChanged(ent, prevStatus, entities, nowSec, activeTab === 'office');
        // Don't interrupt an active desk review / chat unless urgent or transitioning from idle into active desk work
        const urgentChange = ['leaving', 'permission', 'error'].includes(a.status);
        const wakingFromIdle = (prevStatus === 'idle' || prevStatus === 'done') && !['idle', 'done'].includes(a.status);
        if (!ent.socialLock || urgentChange || wakingFromIdle) {
          if (ent.socialLock && (urgentChange || wakingFromIdle)) {
            interactions.endInteractionFor(ent.id, entities);
          }
          setEntityTarget(ent, chooseTargetForAgent(ent));
        }
      }
    }
  }

  for (const id of [...entities.keys()]) {
    const existing = entities.get(id);
    if (existing && existing.isVisitor) continue;
    if (!incomingIds.has(id)) {
      interactions.endInteractionFor(id, entities);
      entities.delete(id);
      deskAssignments.delete(id);
      if (selectedId === id) {
        selectedId = null;
        inspector.hidden = true;
      }
    }
  }

  interactions.handleServerCollabs(snapshot.recentCollabs, entities, performance.now() / 1000, activeTab === 'office');
  updateOfficeUI();
}

function updateOfficeUI() {
  const baseList = latestSnapshot.agents || [];
  const activeVisitor = labVisitors ? labVisitors.getActiveEntity(entities) : null;
  const list = activeVisitor ? [...baseList, activeVisitor] : baseList;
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
      item.className = `roster-item${a.isVisitor ? ' visitor-item' : ''}${a.id === selectedId ? ' selected' : ''}`;
      item.innerHTML = `
        <div>
          <div class="roster-name">${escapeHtml(a.name)}${a.isVisitor ? ' · VISITOR' : ''}</div>
          <div class="roster-detail">${escapeHtml(a.detail || a.project)}</div>
        </div>
        <span class="status-pill st-${escapeHtml(a.status)}">${escapeHtml(a.isVisitor ? (a.labNo || 'EVENT') : a.status)}</span>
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
  const ent = entities.get(selectedId);
  const agent = (latestSnapshot.agents || []).find((a) => a.id === selectedId) || (ent && ent.isVisitor ? ent : null);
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
    <div class="insp-row"><span class="insp-key">Name</span><span>${escapeHtml(agent.name)} (${escapeHtml(agent.labNo || agent.role)})</span></div>
    <div class="insp-row"><span class="insp-key">Room</span><span style="text-transform:uppercase">${escapeHtml(ent?.zone || 'office')}</span></div>
    <div class="insp-row"><span class="insp-key">Project</span><span>${escapeHtml(agent.project)}</span></div>
    <div class="insp-row"><span class="insp-key">Status</span><span class="status-pill st-${escapeHtml(agent.status)}">${escapeHtml(agent.isVisitor ? 'SPECIAL EVENT' : agent.status)}</span></div>
    <div class="insp-row"><span class="insp-key">Action</span><span>${escapeHtml(agent.detail || '—')}</span></div>
    <div class="insp-row"><span class="insp-key">Session</span><span>${escapeHtml(agent.source)} · ${uptimeStr}</span></div>
    <div class="insp-hist">${histHtml}</div>
  `;

  if (agent.isVisitor && labVisitors) {
    const actionsRow = document.createElement('div');
    actionsRow.style.display = 'flex';
    actionsRow.style.gap = '6px';
    actionsRow.style.marginTop = '8px';

    const btnChat = document.createElement('button');
    btnChat.className = 'px-btn btn-visitor';
    btnChat.textContent = 'CHAT SCENE';
    btnChat.title = 'Spark a Steins;Gate dialogue with the Future Gadget Lab!';
    btnChat.addEventListener('click', () => {
      labVisitors.triggerInstantInteraction(entities, performance.now() / 1000, activeTab === 'office');
    });

    const btnBye = document.createElement('button');
    btnBye.className = 'px-btn';
    btnBye.textContent = 'WAVE BYE';
    btnBye.title = 'Send visitor off warmly (+5 studio coins)';
    btnBye.addEventListener('click', () => {
      labVisitors.dismissVisitor(entities, performance.now() / 1000, activeTab === 'office');
    });

    actionsRow.append(btnChat, btnBye);
    inspectorBody.appendChild(actionsRow);
  } else if (entities.size >= 2 || agent.role === 'bar_femme' || agent.avatarIndex === 12) {
    const actionsRow = document.createElement('div');
    actionsRow.style.display = 'flex';
    actionsRow.style.gap = '6px';
    actionsRow.style.marginTop = '8px';

    if (entities.size >= 2) {
      const btnPair = document.createElement('button');
      btnPair.className = 'px-btn';
      btnPair.textContent = 'PAIR UP';
      btnPair.title = 'Send a teammate over to pair & review';
      btnPair.addEventListener('click', () => {
        interactions.triggerManualPair(agent.id, entities, performance.now() / 1000, activeTab === 'office');
      });

      const btnNote = document.createElement('button');
      btnNote.className = 'px-btn';
      btnNote.textContent = 'SEND NOTE';
      btnNote.title = 'Toss a pixel note packet to a teammate';
      btnNote.addEventListener('click', () => {
        interactions.triggerManualNote(agent.id, entities, performance.now() / 1000, activeTab === 'office');
      });

      actionsRow.append(btnPair, btnNote);
    }
    if (femmeBarPlugin.isEnabled() && (agent.role === 'bar_femme' || agent.avatarIndex === 12)) {
      const btnDrink = document.createElement('button');
      btnDrink.className = 'px-btn btn-plugin-bar active';
      btnDrink.textContent = 'POUR DRINK!';
      btnDrink.title = 'Serve Femme Soule a Reflux Pink Elixir (triggers drunk animation!)';
      btnDrink.addEventListener('click', () => triggerFemmeDrink(performance.now() / 1000, true));
      actionsRow.appendChild(btnDrink);
    }
    if (steinsGatePlugin.isEnabled()) {
      if (agent.role === 'lab_okabe' || agent.avatarIndex === 6) {
        const btnSpeech = document.createElement('button');
        btnSpeech.className = 'px-btn btn-kyouma';
        btnSpeech.textContent = 'KYOUMA!';
        btnSpeech.title = 'Play Okabe\'s animated Hououin Kyouma cutscene!';
        btnSpeech.addEventListener('click', () => triggerKyoumaCutscene());
        actionsRow.appendChild(btnSpeech);
      } else if (agent.role === 'lead' || agent.avatarIndex === 0) {
        const btnKurisuScene = document.createElement('button');
        btnKurisuScene.className = 'px-btn btn-kurisu';
        btnKurisuScene.textContent = 'KURISU!';
        btnKurisuScene.title = 'Play Makise Kurisu\'s animated cutscene!';
        btnKurisuScene.addEventListener('click', () => triggerKurisuCutscene());
        actionsRow.appendChild(btnKurisuScene);
      }
    }
    inspectorBody.appendChild(actionsRow);
  }
}

// ============================================================================
// AQUARIUM SIDEBAR & TAB UI
// ============================================================================

function updateAquariumUI(data) {
  aquaCoinsSide.innerHTML = `${pxIcon('coin')} ${data.coins}`;
  fishCountEl.textContent = `${data.fish.length}/24`;

  // Update cleanliness meter, species collection counter, tool & LED light active states
  const cleanPct = Math.round(data.cleanliness ?? 100);
  if (aquaCleanVal) aquaCleanVal.textContent = `${cleanPct}%`;
  if (aquaCleanBar) {
    aquaCleanBar.style.width = `${cleanPct}%`;
    aquaCleanBar.style.background = cleanPct < 50 ? '#ff7b7b' : cleanPct < 75 ? '#ffbe55' : '#5ce1e6';
  }
  const uniqueSpecies = new Set((data.fish || []).map((f) => f.species)).size;
  if (aquaSpeciesVal) aquaSpeciesVal.textContent = `${uniqueSpecies}/${FISH_SPECIES.length} SPECIES`;

  if (aquaToolGrid) {
    aquaToolGrid.querySelectorAll('[data-tool]').forEach((btn) => {
      btn.classList.toggle('on', btn.getAttribute('data-tool') === aquarium.tool);
    });
  }
  if (aquaLightGrid) {
    aquaLightGrid.querySelectorAll('[data-light]').forEach((btn) => {
      btn.classList.toggle('on', btn.getAttribute('data-light') === (data.lighting || 'reef'));
    });
  }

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

  // Safe DOM Breeding control (unlocked when you have 2+ Adult/Elder fish of same species!)
  const breedRow = document.createElement('div');
  breedRow.style.display = 'flex';
  breedRow.style.justifyContent = 'space-between';
  breedRow.style.alignItems = 'center';
  breedRow.style.marginTop = '6px';
  breedRow.style.gap = '6px';

  const canBreed = aquarium.canBreedFish(f.id);
  const btnBreed = document.createElement('button');
  btnBreed.className = 'px-btn';
  btnBreed.textContent = 'BREED EGG';
  btnBreed.disabled = !canBreed;
  btnBreed.title = canBreed
    ? 'Spawn a baby egg of this species!'
    : 'Needs 2+ Adult (55+ XP) fish of same species & Happy >= 70%';
  btnBreed.addEventListener('click', () => {
    aquarium.breedFish(f.id);
  });

  const breedHint = document.createElement('span');
  breedHint.style.fontSize = '12px';
  breedHint.style.color = canBreed ? '#7ef2ff' : '#8e86ad';
  breedHint.textContent = canBreed ? 'Ready to hatch!' : 'Needs 2 Adults';

  breedRow.append(btnBreed, breedHint);
  fishInspectorBody.appendChild(breedRow);
}

function updateArcadeUI(snap) {
  if (!arcadeGameListEl) return;

  if (btnArcadeScanlines) btnArcadeScanlines.classList.toggle('on', Boolean(snap.scanlines));
  if (btnArcadeSound) {
    btnArcadeSound.classList.toggle('on', !snap.muted);
    btnArcadeSound.textContent = snap.muted ? 'Audio Muted' : 'Game Audio';
  }

  arcadeGameListEl.replaceChildren();
  for (const g of ARCADE_GAMES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `arcade-card${g.id === snap.currentGameId ? ' active' : ''}`;
    btn.style.borderLeftColor = g.accent;

    const top = document.createElement('div');
    top.className = 'arcade-card-top';

    const title = document.createElement('span');
    title.className = 'arcade-card-title';
    title.textContent = g.shortTitle;

    const tag = document.createElement('span');
    tag.className = 'arcade-card-tag';
    if (g.id === snap.currentGameId) {
      tag.textContent = 'PLAYING';
      tag.style.color = '#64e38c';
    } else if (g.type === 'canvas') {
      tag.textContent = `HI ${snap.scores[g.id] || 0}`;
    } else {
      tag.textContent = 'RPG';
      tag.style.color = g.accent;
    }

    top.append(title, tag);

    const desc = document.createElement('div');
    desc.className = 'arcade-card-desc';
    desc.textContent = g.desc;

    btn.append(top, desc);
    btn.addEventListener('click', () => {
      arcade.selectGame(g.id);
    });
    arcadeGameListEl.appendChild(btn);
  }

  const cur = snap.currentGame || ARCADE_GAMES[0];
  if (arcadeCtrlGameEl) arcadeCtrlGameEl.textContent = cur.shortTitle;
  if (arcadeControlsListEl) {
    arcadeControlsListEl.replaceChildren();
    for (const c of cur.controls || []) {
      const row = document.createElement('div');
      row.className = 'arcade-ctrl-row';
      const k = document.createElement('span');
      k.className = 'arcade-ctrl-key';
      k.textContent = c.key;
      const a = document.createElement('span');
      a.className = 'arcade-ctrl-act';
      a.textContent = c.action;
      row.append(k, a);
      arcadeControlsListEl.appendChild(row);
    }
  }
}

function switchTab(tab, opts = {}) {
  const prevTab = activeTab;
  activeTab = tab;
  document.body.dataset.tab = tab;
  const isOffice = tab === 'office';
  const isAquarium = tab === 'aquarium';
  const isArcade = tab === 'arcade';

  if (!isOffice) {
    fishTankHovered = false;
    hoveredArcade = null;
    hoveredDoor = null;
    hoveredPlaqueId = null;
  }

  if (roomZoomBar) roomZoomBar.hidden = !isOffice;

  // Trigger crisp stage & sidebar transition animation on view change
  if (prevTab !== tab) {
    const stageWrap = document.getElementById('stage-wrap');
    if (stageWrap) {
      stageWrap.classList.remove('stage-switching');
      void stageWrap.offsetWidth;
      stageWrap.classList.add('stage-switching');
    }
  }

  canvas.hidden = isArcade;
  officeSidebar.hidden = !isOffice;
  aquariumSidebar.hidden = !isAquarium;
  if (arcadeSidebar) arcadeSidebar.hidden = !isArcade;
  officeStats.hidden = !isOffice;
  officeLegend.hidden = !isOffice;
  aquariumLegend.hidden = !isAquarium;
  if (arcadeLegend) arcadeLegend.hidden = !isArcade;
  btnDemo.hidden = !isOffice;
  btnSpawn.hidden = !isOffice;
  if (btnHuddle) btnHuddle.hidden = !isOffice;
  if (btnVisit) btnVisit.hidden = !isOffice;
  if (btnKyouma) btnKyouma.hidden = !isOffice;
  if (btnKurisu) btnKurisu.hidden = !isOffice;
  if (btnBackOffice) btnBackOffice.hidden = isOffice;
  btnFeed.hidden = !isAquarium;
  if (btnGoldenTreat) btnGoldenTreat.hidden = !isAquarium;
  if (btnCleanTank) btnCleanTank.hidden = !isAquarium;
  if (btnCollectCoins) btnCollectCoins.hidden = !isAquarium;
  if (btnArcadeReset) btnArcadeReset.hidden = !isArcade;
  emptyBanner.hidden = !isOffice || (latestSnapshot.agents || []).length > 0;

  if (prevTab === 'arcade' && !isArcade) {
    arcade.close();
  }

  if (isAquarium) {
    aquarium.resize();
    updateAquariumUI(aquarium.data);
    sfx.bloop();
  } else if (isArcade) {
    arcade.open(opts.gameId || null);
    sfx.chimeJoin();
  } else {
    renderer.resize();
    sfx.softClick();
  }
}

if (btnBackOffice) btnBackOffice.addEventListener('click', () => switchTab('office'));
if (btnArcadeReset) btnArcadeReset.addEventListener('click', () => arcade.resetCurrentGame());
if (btnArcadeResetSide) btnArcadeResetSide.addEventListener('click', () => arcade.resetCurrentGame());
if (btnArcadeScanlines) btnArcadeScanlines.addEventListener('click', () => arcade.toggleScanlines());
if (btnArcadeSound) btnArcadeSound.addEventListener('click', () => arcade.toggleMute());
if (btnArcadeFocus) {
  btnArcadeFocus.addEventListener('click', () => {
    if (arcade.currentGameId === 'pokemon') {
      arcadeIframeEl?.focus();
      arcade.postToIframe({ type: 'arcade:focus' });
    } else {
      arcadeCanvasEl?.focus();
    }
  });
}
if (btnHuddle) {
  btnHuddle.addEventListener('click', () => {
    const ok = interactions.triggerTeamHuddle(entities, performance.now() / 1000, activeTab === 'office');
    if (!ok) {
      renderer.spawnParticle(256, 150, 'NEED 2+ AGENTS', '#ffbe55');
    }
  });
}
if (btnVisit) {
  btnVisit.addEventListener('click', () => {
    if (!labVisitors) return;
    const res = labVisitors.startVisit(null, entities, performance.now() / 1000, activeTab === 'office', true);
    if (res && res.visitor && btnVisit) {
      btnVisit.textContent = res.action === 'spawned' ? `${res.visitor.shortName.toUpperCase()}!` : 'LAB VISIT';
      setTimeout(() => { if (btnVisit) btnVisit.textContent = 'LAB VISIT'; }, 2400);
    }
  });
}
if (btnKyouma) {
  btnKyouma.addEventListener('click', () => {
    triggerKyoumaCutscene();
  });
}
if (btnKurisu) {
  btnKurisu.addEventListener('click', () => {
    triggerKurisuCutscene();
  });
}
window.addEventListener('keydown', (e) => {
  const activeScene = (kyoumaCutscene && kyoumaCutscene.isPlaying())
    ? kyoumaCutscene
    : (kurisuCutscene && kurisuCutscene.isPlaying())
      ? kurisuCutscene
      : null;
  if (activeScene) {
    if (e.key === 'Escape') {
      e.preventDefault();
      activeScene.skip();
      return;
    }
    if (e.key === 'm' || e.key === 'M') {
      e.preventDefault();
      activeScene.toggleVoiceMute();
      return;
    }
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      activeScene.advance(activeTab === 'office');
      return;
    }
  }
  if (e.key === 'Escape' && activeTab === 'aquarium') {
    switchTab('office');
  } else if (e.key === 'Escape' && e.shiftKey && activeTab === 'arcade') {
    switchTab('office');
  } else if (activeTab === 'office') {
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || e.target?.isContentEditable) return;
    if (e.key === 'Escape' && renderer.camera.targetZoom > 1.04) {
      e.preventDefault();
      renderer.resetZoom();
      syncRoomZoomUI(true);
      sfx.softClick();
    } else if (e.key === '0') {
      renderer.resetZoom();
      syncRoomZoomUI(true);
      sfx.softClick();
    } else if (e.key >= '1' && e.key <= '9') {
      const idx = Number(e.key) - 1;
      const rooms = getZoomableRooms();
      if (rooms[idx]) {
        focusRoomZoom(rooms[idx].id, true);
      }
    } else if (e.key === '+' || e.key === '=') {
      renderer.zoomBy(0.35);
      syncRoomZoomUI(true);
    } else if (e.key === '-' || e.key === '_') {
      renderer.zoomBy(-0.35);
      syncRoomZoomUI(true);
    }
  }
});
if (provClaudeBtn) provClaudeBtn.addEventListener('click', () => setProvider('claude', true));
if (provAgyBtn) provAgyBtn.addEventListener('click', () => setProvider('agy', true));
if (provOpencodeBtn) provOpencodeBtn.addEventListener('click', () => setProvider('opencode', true));
setProvider(activeProvider, false);

decorGrid.querySelectorAll('[data-decor]').forEach((btn) => {
  btn.addEventListener('click', () => aquarium.toggleDecor(btn.getAttribute('data-decor')));
});
if (aquaToolGrid) {
  aquaToolGrid.querySelectorAll('[data-tool]').forEach((btn) => {
    btn.addEventListener('click', () => aquarium.setTool(btn.getAttribute('data-tool')));
  });
}
if (aquaLightGrid) {
  aquaLightGrid.querySelectorAll('[data-light]').forEach((btn) => {
    btn.addEventListener('click', () => aquarium.setLighting(btn.getAttribute('data-light')));
  });
}
btnAutofeed.addEventListener('click', () => aquarium.toggleAutoFeed());
btnFeed.addEventListener('click', () => aquarium.feedAll());
if (btnGoldenTreat) btnGoldenTreat.addEventListener('click', () => aquarium.dropGoldenTreat());
if (btnCleanTank) btnCleanTank.addEventListener('click', () => aquarium.cleanTank());
if (btnCollectCoins) btnCollectCoins.addEventListener('click', () => aquarium.collectAllCoins());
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
    } else if (femmeBarPlugin.isEnabled() && !ent.socialLock && (ent.role === 'bar_femme' || ent.avatarIndex === 12) && ZONES.femmeSpots.length > 0) {
      ent.wanderTimer -= dt;
      if (ent.wanderTimer <= 0) {
        ent.barSpotIdx = ((ent.barSpotIdx || 0) + 1) % ZONES.femmeSpots.length;
        const sp = ZONES.femmeSpots[ent.barSpotIdx];
        ent.detail = sp.detail;
        if (sp.activity === 'drunk') {
          ent.drunkUntil = t + 9.5;
          ent.status = 'idle';
          ent.wanderTimer = 10 + Math.random() * 5;
          const line = FEMME_DRUNK_LINES[Math.floor(Math.random() * FEMME_DRUNK_LINES.length)];
          ent.socialBubble = { text: line, style: 'chat', until: t + 3.6 };
        } else if (sp.activity === 'read') {
          ent.drunkUntil = 0;
          ent.status = 'reading';
          ent.wanderTimer = 10 + Math.random() * 7;
        } else {
          ent.drunkUntil = 0;
          ent.status = sp.activity === 'booth' ? 'idle' : 'planning';
          ent.wanderTimer = 10 + Math.random() * 7;
          if (Math.random() < 0.35) {
            const line = FEMME_SOBER_LINES[Math.floor(Math.random() * FEMME_SOBER_LINES.length)];
            ent.socialBubble = { text: line, style: 'chat', until: t + 3.2 };
          }
        }
        setEntityTarget(ent, chooseTargetForAgent(ent));
      }
    } else if (steinsGatePlugin.isEnabled() && !ent.socialLock && (ent.role === 'lab_okabe' || ent.role === 'lab_daru') && ZONES.okabeSpots.length > 0 && ZONES.daruSpots.length > 0) {
      ent.wanderTimer -= dt;
      if (ent.wanderTimer <= 0) {
        const isZero = activeWorldline === 'sg0';
        ent.labSpotIdx = ((ent.labSpotIdx || 0) + 1) % (ent.role === 'lab_okabe' ? ZONES.okabeSpots.length : 5);
        if (ent.role === 'lab_okabe') {
          const sp = ZONES.okabeSpots[ent.labSpotIdx];
          const zeroDetails = [
            'PhoneWave unplugged...',
            'Operation Skuld notes',
            'Watching winter snow...',
            'Waiting for quota reset',
            '1.130205% β steady...',
            'Staring at lab coat...',
          ];
          ent.detail = isZero ? zeroDetails[ent.labSpotIdx % zeroDetails.length] : sp.detail;
          ent.status = sp.activity === 'sofa'
            ? 'idle'
            : sp.activity === 'window' || sp.activity === 'divergence'
              ? 'reading'
              : 'planning';
          ent.wanderTimer = 11 + Math.random() * 9;
        } else {
          const step = ent.labSpotIdx;
          if (step <= 2) {
            const daruTasks = isZero
              ? ['Patching Amadeus (X68000)', 'Time Machine blueprints', 'Checking quota reset...']
              : ['Hacking SERN (X68000)', 'Decrypting IBN 5100', 'Tuning PhoneWave timer'];
            ent.detail = daruTasks[step % daruTasks.length];
            ent.status = 'coding';
            ent.wanderTimer = 14 + Math.random() * 10;
          } else {
            const sp = ZONES.daruSpots[1 + ((step - 3) % (ZONES.daruSpots.length - 1))];
            ent.detail = isZero ? 'Checking fallback hardware' : sp.detail;
            ent.status = 'reading';
            ent.wanderTimer = 9 + Math.random() * 6;
          }
        }
        setEntityTarget(ent, chooseTargetForAgent(ent));
      }
    } else if (ent.status === 'idle' && !ent.socialLock) {
      ent.wanderTimer -= dt;
      if (ent.wanderTimer <= 0) {
        ent.wanderTimer = 9 + Math.random() * 10;
        if (ent.role === 'lead' || ent.avatarIndex === 0) {
          ent.labSpotIdx = ((ent.labSpotIdx || 0) + 1) % 4;
        } else {
          ent.loungeSpotIdx = Math.floor(Math.random() * ZONES.loungeSpots.length);
        }
        setEntityTarget(ent, chooseTargetForAgent(ent));
      }
    }
  }

  // Update social interactions (waves, desk pair reviews, lounge banter, huddles, cat petting)
  interactions.update(entities, cat, dt, t, activeTab === 'office');
  if (labVisitors) labVisitors.update(entities, dt, t, activeTab === 'office');
  if (kyoumaCutscene) kyoumaCutscene.update(dt, activeTab === 'office');
  if (kurisuCutscene) kurisuCutscene.update(dt, activeTab === 'office');
  if (groupChat) groupChat.tick(t);

  // Office Cat AI (wanders on expanded Cafe Lounge woven rug)
  cat.timer -= dt;
  if (cat.state === 'sleep' && cat.timer <= 0) {
    cat.state = 'walk';
    cat.tx = (24 + Math.random() * 4) * TILE;
    cat.ty = (17.5 + Math.random() * 2.1) * TILE;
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
    const entityList = [...entities.values()];
    renderer.updateDoors(entityList, dt, t, sfx, true);
    // Still gently simulate aquarium fish in the background!
    aquarium.update(dt, t);
    renderer.render({
      entities: entityList,
      cat,
      selectedId,
      hoveredId,
      fishTankHovered,
      hoveredArcade,
      hoveredLabProp,
      hoveredDoor,
      hoveredPlaqueId,
      fishList: aquarium.data.fish || [],
      socialLinks: interactions.getActiveLinks(entities),
      kyoumaCutscene,
      kurisuCutscene,
      t,
      dt,
    });
    syncRoomZoomUI(false);
  } else if (activeTab === 'aquarium') {
    aquarium.render(t, dt);
  } else if (activeTab === 'arcade') {
    aquarium.update(dt, t);
    arcade.tick(t, dt);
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
    if (panDrag.active) {
      const dx = e.clientX - panDrag.lastX;
      const dy = e.clientY - panDrag.lastY;
      if (Math.hypot(e.clientX - panDrag.startX, e.clientY - panDrag.startY) > 5) {
        panDrag.moved = true;
        canvas.classList.add('is-panning');
      }
      if (panDrag.moved) {
        renderer.panByScreenDelta(dx, dy);
        syncRoomZoomUI(false);
      }
      panDrag.lastX = e.clientX;
      panDrag.lastY = e.clientY;
      return;
    }
    const plaque = renderer.findPlaqueAtScreen(e.clientX, e.clientY);
    hoveredPlaqueId = plaque ? plaque.id : null;
    if (plaque) {
      hoveredId = null;
      fishTankHovered = false;
      hoveredArcade = null;
      hoveredLabProp = null;
      hoveredDoor = null;
      canvas.style.cursor = 'pointer';
      return;
    }
    const { x, y } = renderer.screenToWorld(e.clientX, e.clientY);
    const hit = findAgentAt(x, y);
    hoveredId = hit ? hit.id : null;
    fishTankHovered = !hit && isInsideFishTank(x, y);
    hoveredArcade = (!hit && !fishTankHovered) ? findArcadeAt(x, y) : null;
    hoveredLabProp = (!hit && !fishTankHovered && !hoveredArcade) ? findLabPropAt(x, y) : null;
    hoveredDoor = (!hit && !fishTankHovered && !hoveredArcade && !hoveredLabProp) ? renderer.findDoorAt(x, y) : null;
    const interactive = Boolean(hit || fishTankHovered || hoveredArcade || hoveredLabProp || hoveredDoor);
    canvas.style.cursor = interactive ? 'pointer' : (renderer.camera.zoom > 1.04 ? 'grab' : 'default');
  } else if (activeTab === 'aquarium') {
    const { x, y } = aquarium.screenToWorld(e.clientX, e.clientY);
    const hit = aquarium.handleHover(x, y);
    canvas.style.cursor = hit
      ? 'pointer'
      : (aquarium.tool === 'play' || aquarium.tool === 'scrub')
        ? 'none'
        : 'crosshair';
  }
});

canvas.addEventListener('mousedown', (e) => {
  if (activeTab === 'office') {
    if (e.button === 0 && renderer.camera.zoom > 1.04) {
      panDrag = {
        active: true,
        moved: false,
        startX: e.clientX,
        startY: e.clientY,
        lastX: e.clientX,
        lastY: e.clientY,
      };
    }
    return;
  }
  if (activeTab !== 'aquarium') return;
  const { x, y } = aquarium.screenToWorld(e.clientX, e.clientY);
  aquarium.handlePointerDown(x, y);
});

window.addEventListener('mouseup', () => {
  if (panDrag.active) {
    panDrag.active = false;
    canvas.classList.remove('is-panning');
  }
  aquarium.handlePointerUp();
});

canvas.addEventListener('mouseleave', () => {
  hoveredPlaqueId = null;
  if (panDrag.active) {
    panDrag.active = false;
    canvas.classList.remove('is-panning');
  }
  aquarium.pointer.inside = false;
  aquarium.handlePointerUp();
});

canvas.addEventListener('wheel', (e) => {
  if (activeTab !== 'office') return;
  if ((kyoumaCutscene && kyoumaCutscene.isPlaying()) || (kurisuCutscene && kurisuCutscene.isPlaying())) return;
  e.preventDefault();
  const pt = renderer.screenToWorld(e.clientX, e.clientY);
  const step = e.deltaY < 0 ? 0.3 : -0.3;
  renderer.zoomBy(step, pt.x, pt.y);
  syncRoomZoomUI(true);
}, { passive: false });

canvas.addEventListener('dblclick', (e) => {
  if (activeTab !== 'office') return;
  if ((kyoumaCutscene && kyoumaCutscene.isPlaying()) || (kurisuCutscene && kurisuCutscene.isPlaying())) return;
  const { x, y } = renderer.screenToWorld(e.clientX, e.clientY);
  if (findAgentAt(x, y) || isInsideFishTank(x, y) || findArcadeAt(x, y) || findLabPropAt(x, y) || renderer.findDoorAt(x, y)) return;
  const room = renderer.findRoomAtWorld(x, y);
  if (room) {
    focusRoomZoom(room.id, true);
  } else if (renderer.camera.targetZoom > 1.04) {
    renderer.resetZoom();
    syncRoomZoomUI(true);
    sfx.softClick();
  }
});

canvas.addEventListener('click', (e) => {
  if (activeTab === 'office') {
    if (panDrag.moved) {
      panDrag.moved = false;
      return;
    }
    if (kyoumaCutscene && kyoumaCutscene.isPlaying()) {
      kyoumaCutscene.advance(true);
      return;
    }
    if (kurisuCutscene && kurisuCutscene.isPlaying()) {
      kurisuCutscene.advance(true);
      return;
    }
    const plaque = renderer.findPlaqueAtScreen(e.clientX, e.clientY);
    if (plaque) {
      focusRoomZoom(plaque.id, true);
      return;
    }
    const { x, y } = renderer.screenToWorld(e.clientX, e.clientY);
    const hit = findAgentAt(x, y);
    if (hit) {
      selectAgent(hit.id);
      if (hit.role === 'bar_femme' || hit.avatarIndex === 12) {
        sfx.femmeVoice('darling', true);
      }
    } else if (isInsideFishTank(x, y)) {
      switchTab('aquarium');
    } else {
      const cab = findArcadeAt(x, y);
      if (cab) {
        switchTab('arcade', { gameId: cab.gameId });
      } else {
        const labProp = findLabPropAt(x, y);
        if (labProp) {
          interactWithLabProp(labProp, performance.now() / 1000);
        } else {
          const door = renderer.findDoorAt(x, y);
          if (door) {
            renderer.toggleDoor(door.id, performance.now() / 1000, sfx, true);
          } else {
            selectedId = null;
            inspector.hidden = true;
            updateOfficeUI();
          }
        }
      }
    }
  } else if (activeTab === 'aquarium') {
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

if (btnWorldline) {
  btnWorldline.addEventListener('click', () => {
    if (!steinsGatePlugin.isEnabled()) return;
    requestWorldlineShift('toggle', true, activeWorldline === 'sg0' ? '' : 'Manual Divergence Meter shift');
  });
}

// --- Steins;Gate Plugin Live Switcher (ON = Future Gadget Lab | OFF = Normal Office) ---
function applySteinsGatePlugin(enabled, opts = {}) {
  const on = Boolean(enabled);
  document.body.dataset.pluginSg = on ? 'on' : 'off';

  if (btnPluginSg) {
    btnPluginSg.classList.toggle('active', on);
    btnPluginSg.setAttribute('aria-pressed', on ? 'true' : 'false');
    btnPluginSg.title = on
      ? 'Steins;Gate Plugin: ON (Future Gadget Lab) — Click to switch to Normal Office'
      : 'Steins;Gate Plugin: OFF (Normal Office) — Click to enable Future Gadget Lab';
  }
  if (pluginSgLbl) {
    pluginSgLbl.textContent = on ? 'S;G: ON' : 'S;G: OFF';
  }

  if (!on) {
    hoveredLabProp = null;
    if (kyoumaCutscene && kyoumaCutscene.isPlaying()) kyoumaCutscene.skip();
    if (kurisuCutscene && kurisuCutscene.isPlaying()) kurisuCutscene.skip();
  }

  applyOfficeMapMode(on, femmeBarPlugin.isEnabled());
  renderer.setSteinsGateEnabled(on);
  interactions.setSteinsGateEnabled(on);
  groupChat.setSteinsGateEnabled(on);
  if (labVisitors) labVisitors.setSteinsGateEnabled(on, entities);

  if (!on) {
    applyWorldline('sg', '', false);
  } else if (latestRawSnapshot?.worldline) {
    applyWorldline(latestRawSnapshot.worldline, latestRawSnapshot.worldlineReason || '', false);
  }

  reconcileAgentsAfterPluginChange();
  renderRoomZoomBar();

  if (opts.announce && groupChat) {
    groupChat.postSystem(
      on
        ? 'Plugin [Steins;Gate] enabled — Welcome back to Future Gadget Lab #001!'
        : 'Plugin [Steins;Gate] disabled — Switched to Normal Office mode.',
    );
  }
}

// --- Drunken Goddess Reflux — Femme Soule's Bar Plugin Live Switcher (independent of S;G plugin!) ---
function applyFemmeBarPlugin(enabled, opts = {}) {
  const on = Boolean(enabled);
  document.body.dataset.pluginBar = on ? 'on' : 'off';

  if (btnPluginBar) {
    btnPluginBar.classList.toggle('active', on);
    btnPluginBar.setAttribute('aria-pressed', on ? 'true' : 'false');
    btnPluginBar.title = on
      ? "Femme Soule's Bar Plugin: ON — Click to close Reflux Bar wing"
      : "Femme Soule's Bar Plugin: OFF — Click to open Femme Soule's Bar wing";
  }
  if (pluginBarLbl) {
    pluginBarLbl.textContent = on ? 'BAR: ON' : 'BAR: OFF';
  }

  if (!on) {
    hoveredLabProp = null;
  }

  applyOfficeMapMode(steinsGatePlugin.isEnabled(), on);
  renderer.setFemmeBarEnabled(on);
  reconcileAgentsAfterPluginChange();
  renderRoomZoomBar();

  if (opts.announce && groupChat) {
    groupChat.postSystem(
      on
        ? "Plugin [Reflux Bar] enabled — Femme Soule's Bar is now open on the east wing!"
        : "Plugin [Reflux Bar] disabled — East bar wing closed.",
    );
  }
}

function reconcileAgentsAfterPluginChange() {
  deskAssignments.clear();
  if (latestRawSnapshot) {
    syncSnapshot(latestRawSnapshot);
  }
  for (const ent of entities.values()) {
    const tx = Math.floor(ent.x / TILE);
    const ty = Math.floor(ent.y / TILE);
    const target = chooseTargetForAgent(ent);
    if (!isWalkable(tx, ty)) {
      const pos = tileCenter(target.tx, target.ty);
      ent.x = pos.x;
      ent.y = pos.y;
      ent.path = [];
      ent.walking = false;
      ent.atDestination = true;
      ent.facing = target.facing;
      ent.targetFacing = target.facing;
      ent.seated = Boolean(target.seated);
      ent.targetSeated = Boolean(target.seated);
      ent.zone = target.zone;
      ent.assignedDesk = target.deskId;
    } else {
      setEntityTarget(ent, target);
    }
  }
  if (selectedId && !entities.has(selectedId)) {
    selectedId = null;
    inspector.hidden = true;
  } else if (selectedId) {
    renderInspector();
  }
  updateOfficeUI();
}

if (btnPluginSg) {
  btnPluginSg.addEventListener('click', () => {
    const next = steinsGatePlugin.toggle();
    applySteinsGatePlugin(next, { announce: true });
    sfx.softClick();
  });
}

if (btnPluginBar) {
  btnPluginBar.addEventListener('click', () => {
    const next = femmeBarPlugin.toggle();
    applyFemmeBarPlugin(next, { announce: true });
    if (next && activeTab === 'office') {
      sfx.femmeVoice('intro', true);
    } else {
      sfx.softClick();
    }
  });
}

applySteinsGatePlugin(steinsGatePlugin.isEnabled(), { announce: false });
applyFemmeBarPlugin(femmeBarPlugin.isEnabled(), { announce: false });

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
  const syncSize = () => {
    if (activeTab === 'office') renderer.resize();
    else if (activeTab === 'aquarium') aquarium.resize();
    else if (activeTab === 'arcade') {
      arcade.resize();
      arcade.postToIframe({ type: 'arcade:focus' });
    }
  };
  setTimeout(syncSize, 40);
  setTimeout(syncSize, 260);
});

// Universal tactile pixel-pop click animation for every button & interactive card
document.addEventListener('click', (ev) => {
  const btn = ev.target && ev.target.closest
    ? ev.target.closest('button, .arcade-card, .roster-item, .chip')
    : null;
  if (!btn || btn.disabled) return;
  btn.classList.remove('ui-btn-pop');
  void btn.offsetWidth;
  btn.classList.add('ui-btn-pop');
  clearTimeout(btn.__popTimer);
  btn.__popTimer = setTimeout(() => btn.classList.remove('ui-btn-pop'), 260);
}, true);

btnCloseInspector.addEventListener('click', () => {
  selectedId = null;
  inspector.hidden = true;
  updateOfficeUI();
});

window.addEventListener('resize', () => {
  if (activeTab === 'office') renderer.resize();
  else if (activeTab === 'aquarium') aquarium.resize();
  else if (activeTab === 'arcade') arcade.resize();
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
  es.addEventListener('usage', (ev) => {
    try {
      const incoming = JSON.parse(ev.data);
      if (incoming && Array.isArray(incoming.models)) {
        latestUsage = incoming;
        renderModelUsage();
      }
    } catch {}
  });
  es.addEventListener('error', () => connDot.classList.add('offline'));
}

connectSSE();
studioTerminal = initStudioTerminal({
  initialProvider: activeProvider,
  onLayoutChange: () => {
    if (activeTab === 'office') renderer.resize();
    else if (activeTab === 'aquarium') aquarium.resize();
    else if (activeTab === 'arcade') arcade.resize();
  },
});
updateArcadeUI(arcade.getSnapshot());
requestAnimationFrame(tick);
