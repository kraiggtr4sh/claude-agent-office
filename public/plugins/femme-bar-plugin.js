// C:\Users\lamng\claude-agent-office\public\plugins\femme-bar-plugin.js
// JavaScript (ESM) / femme-bar-plugin.js / Browser / claude-agent-office
// Modular Drunken Goddess Reflux — Femme Soule's Bar Plugin (independent of Steins;Gate plugin).

const STORAGE_KEY = 'agent_office_plugin_femme_bar_v1';

export const BAR_EXTRA_COLS = 10; // Expands map from 36 cols -> 46 cols (x=36..44 interior, x=45 east wall)

function loadSavedEnabled() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === '0' || raw === 'false') return false;
    if (raw === '1' || raw === 'true') return true;
  } catch {}
  return true;
}

export const BAR_WING_CONFIG = {
  room: {
    id: 'reflux_bar',
    label: "FEMME SOULE'S BAR",
    accent: '#ff6ec7',
    x: 36,
    y: 3,
    w: 9,
    h: 18,
    floor: 'bar',
  },
  partitionWalls: [
    // Separates Build Bench (top) & Cafe/Arcade (bottom) from Femme Soule's Bar; doorway aligned with corridor at y=11
    { x: 35, y: 3,  w: 1, h: 8, orient: 'v' },
    { x: 35, y: 12, w: 1, h: 9, orient: 'v' },
  ],
  furniture: [
    { type: 'bar_back_shelf', x: 37, y: 1,  w: 7, h: 2, solid: false, wallMounted: true },
    { type: 'bar_counter',    x: 37, y: 5,  w: 7, h: 2, solid: true, interactive: true },
    { type: 'bar_barrel',     x: 36, y: 7,  w: 1, h: 2, solid: true },
    { type: 'bar_stool',      x: 38, y: 7,  w: 1, h: 1, solid: false },
    { type: 'bar_stool',      x: 40, y: 7,  w: 1, h: 1, solid: false },
    { type: 'bar_stool',      x: 42, y: 7,  w: 1, h: 1, solid: false },
    { type: 'bar_booth',      x: 37, y: 13, w: 3, h: 2, solid: false },
    { type: 'bar_table',      x: 37, y: 15, w: 3, h: 1, solid: true },
    { type: 'bar_jukebox',    x: 43, y: 13, w: 2, h: 2, solid: true, interactive: true },
    { type: 'bar_barrel',     x: 36, y: 17, w: 1, h: 2, solid: true },
    { type: 'bar_booth',      x: 41, y: 17, w: 3, h: 2, solid: false },
    { type: 'bar_table',      x: 41, y: 19, w: 3, h: 1, solid: true },
    { type: 'plant',          x: 44, y: 19, w: 1, h: 2, solid: true },
  ],
  femmeSpots: [
    { x: 38, y: 4,  facing: 'down',  activity: 'tend',    detail: 'Mixing Reflux Pink Elixir' },
    { x: 40, y: 4,  facing: 'down',  activity: 'read',    detail: 'Reading cocktail grimoire' },
    { x: 42, y: 4,  facing: 'down',  activity: 'drunk',   detail: 'Sampling the pink vintage~' },
    { x: 39, y: 9,  facing: 'down',  activity: 'drunk',   detail: 'Tipsy bar patrol~ *hic*' },
    { x: 38, y: 14, facing: 'down',  activity: 'booth',   detail: 'Lounging in VIP booth' },
    { x: 42, y: 14, facing: 'right', activity: 'jukebox', detail: 'Queueing midnight jazz' },
    { x: 42, y: 18, facing: 'down',  activity: 'booth',   detail: 'Sipping Reflux reserve' },
  ],
  guestBarSpots: [
    { x: 38, y: 7,  facing: 'up',   activity: 'bar_stool' },
    { x: 40, y: 7,  facing: 'up',   activity: 'bar_stool' },
    { x: 42, y: 7,  facing: 'up',   activity: 'bar_stool' },
    { x: 37, y: 14, facing: 'down', activity: 'sofa' },
    { x: 41, y: 18, facing: 'down', activity: 'sofa' },
  ],
  interactiveProps: [
    { type: 'bar_counter', x: 37, y: 5,  w: 7, h: 2, accent: '#ff6ec7' },
    { type: 'bar_jukebox', x: 43, y: 13, w: 2, h: 2, accent: '#ffb86c' },
  ],
};

export const FEMME_DRUNK_LINES = [
  'Hic~ One more Reflux special for the hardest-working devs~!',
  'Who tilted the bar floor...? Oh, right, that was me~',
  'Cheers! Zero bugs, infinite refills tonight~!',
  'Mmm~ This pink vintage hits different after a long deploy~',
  'Hey~ Pull up a stool, the night is still young~ *hic*',
];

export const FEMME_SOBER_LINES = [
  'Welcome to Reflux Bar~ What are we celebrating tonight?',
  'Fresh Reflux Pink Elixir chilled and ready on tap.',
  'Checking the cocktail grimoire... ah, extra sparkle for this batch.',
  'Need a break from the terminal? First glass is on the house~',
];

class FemmeBarPlugin {
  constructor() {
    this.id = 'femme-bar';
    this.name = "Femme Soule's Bar";
    this.enabled = loadSavedEnabled();
    this.listeners = new Set();
  }

  isEnabled() {
    return this.enabled;
  }

  setEnabled(next) {
    const val = Boolean(next);
    if (this.enabled === val) return false;
    this.enabled = val;
    try {
      localStorage.setItem(STORAGE_KEY, val ? '1' : '0');
    } catch {}
    for (const cb of this.listeners) {
      try { cb(val); } catch {}
    }
    return true;
  }

  toggle() {
    this.setEnabled(!this.enabled);
    return this.enabled;
  }

  onChange(cb) {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  getInteractiveProps() {
    return this.enabled ? BAR_WING_CONFIG.interactiveProps : [];
  }

  injectResident(snapshot) {
    if (!this.enabled) {
      return {
        ...snapshot,
        agents: (snapshot.agents || []).filter((a) => a.id !== 'resident-femme' && a.role !== 'bar_femme'),
      };
    }
    const agents = [...(snapshot.agents || [])];
    if (!agents.some((a) => a.id === 'resident-femme' || a.role === 'bar_femme')) {
      agents.push({
        id: 'resident-femme',
        sessionId: 'resident-femme',
        parentId: null,
        name: 'Femme Soule',
        role: 'bar_femme',
        provider: 'all',
        project: 'reflux-bar',
        model: '',
        status: 'reading',
        tool: 'Reflux',
        detail: 'Mixing Reflux Pink Elixir',
        avatarIndex: 12,
        deskSlot: null,
        startedAt: 3,
        lastActiveAt: snapshot.now || Date.now(),
        history: [],
        isDemo: false,
        isResident: true,
        source: 'resident',
      });
    }
    return { ...snapshot, agents };
  }
}

export const femmeBarPlugin = new FemmeBarPlugin();
