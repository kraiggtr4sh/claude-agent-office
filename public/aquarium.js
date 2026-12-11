// Cozy Indie 2D Pixel Art Virtual Aquarium (Persistent Fish Tank + Vibe-Code Coin Synergy)
// Logical pixel canvas: 512 x 320, rendered crisply onto HiDPI display canvas.

import { WORLD_W, WORLD_H } from './office-map.js';
import { sfx } from './sound.js';
import { getAsset } from './asset-loader.js';

export const FISH_SPECIES = [
  {
    id: 'clownfish',
    label: 'Clownfish',
    cost: 20,
    speed: 28,
    prefDepth: [0.22, 0.72],
    desc: 'Playful orange-striped reef classic',
    colors: ['#ff7a2f', '#ffffff', '#171324'],
  },
  {
    id: 'neon_tetra',
    label: 'Neon Tetra',
    cost: 25,
    speed: 36,
    prefDepth: [0.18, 0.58],
    desc: 'Fast electric-cyan & ruby swimmer',
    colors: ['#45f0ff', '#ff4769', '#1c2b59'],
  },
  {
    id: 'goldfish',
    label: 'Goldfish',
    cost: 35,
    speed: 24,
    prefDepth: [0.20, 0.65],
    desc: 'Graceful flowing golden tail fins',
    colors: ['#ffbe3b', '#ff8c24', '#fff2b2'],
  },
  {
    id: 'pufferfish',
    label: 'Pufferfish',
    cost: 45,
    speed: 19,
    prefDepth: [0.30, 0.76],
    desc: 'Puffs up round when you poke it!',
    colors: ['#f0c954', '#fff2cc', '#a87d28'],
  },
  {
    id: 'betta',
    label: 'Royal Betta',
    cost: 60,
    speed: 22,
    prefDepth: [0.18, 0.62],
    desc: 'Silk-finned violet & magenta beauty',
    colors: ['#9c5ce6', '#ff6b9d', '#5ce1e6'],
  },
  {
    id: 'turtle',
    label: 'Sea Turtle',
    cost: 85,
    speed: 18,
    prefDepth: [0.24, 0.72],
    desc: 'Chill ancient glider with emerald shell',
    colors: ['#47a864', '#2b6e41', '#a3e887'],
  },
  {
    id: 'jellyfish',
    label: 'Moon Jelly',
    cost: 95,
    speed: 14,
    prefDepth: [0.16, 0.60],
    desc: 'Bioluminescent glow at night!',
    colors: ['#b89cff', '#ff99d6', '#7ef2ff'],
  },
  {
    id: 'shrimp',
    label: 'Cherry Shrimp',
    cost: 30,
    speed: 22,
    prefDepth: [0.86, 0.92],
    bottomDweller: true,
    desc: 'Vibrant ruby dwarf shrimp scuttling on sand',
    colors: ['#e03c3c', '#ff7070', '#171324'],
  },
  {
    id: 'angelfish',
    label: 'Angelfish',
    cost: 40,
    speed: 20,
    prefDepth: [0.20, 0.66],
    desc: 'Classic striped silver reef glider',
    colors: ['#dce8f2', '#171324', '#8fa3b8'],
  },
  {
    id: 'koi',
    label: 'Ornamental Koi',
    cost: 50,
    speed: 25,
    prefDepth: [0.18, 0.62],
    desc: 'Spotted white & vermilion pond classic',
    colors: ['#ffffff', '#ff5733', '#171324'],
  },
  {
    id: 'crayfish',
    label: 'Ornamental Crayfish',
    cost: 55,
    speed: 19,
    prefDepth: [0.85, 0.92],
    bottomDweller: true,
    desc: 'Electric cobalt-blue pincer bottom dweller',
    colors: ['#1e7bff', '#5ca8ff', '#171324'],
  },
  {
    id: 'seahorse',
    label: 'Golden Seahorse',
    cost: 65,
    speed: 15,
    prefDepth: [0.26, 0.72],
    desc: 'Upright amber drifter weaving through kelp',
    colors: ['#e8a638', '#ffd269', '#8c5a14'],
  },
  {
    id: 'axolotl',
    label: 'Axolotl',
    cost: 90,
    speed: 18,
    prefDepth: [0.58, 0.85],
    desc: 'Pink salamander with crimson feathery gills',
    colors: ['#ffb59e', '#d9384a', '#171324'],
  },
  {
    id: 'clawd_crab',
    label: 'Claude Crab',
    cost: 120,
    speed: 20,
    prefDepth: [0.85, 0.90],
    bottomDweller: true,
    desc: 'Legendary Claude crab roaming the sand!',
    colors: ['#d97757', '#f09373', '#171324'],
  },
];

const SPECIES_MAP = new Map(FISH_SPECIES.map((s) => [s.id, s]));

const DEFAULT_NAMES = {
  clownfish: ['Nemo', 'Coral', 'Mochi', 'Clementine'],
  neon_tetra: ['Neon', 'Bolt', 'Spark', 'Prism'],
  goldfish: ['Sunny', 'Nugget', 'Gilded', 'Midas'],
  pufferfish: ['Puffy', 'Boba', 'Spiky', 'Chonk'],
  betta: ['Velvet', 'Iris', 'Amethyst', 'Nova'],
  turtle: ['Shelly', 'Crush', 'Zen', 'Moss'],
  jellyfish: ['Luna', 'Wisp', 'Glimmer', 'Aura'],
  shrimp: ['Cherry', 'Ruby', 'Pip', 'Scuttle'],
  angelfish: ['Halo', 'Stripe', 'Silver', 'Zebra'],
  koi: ['Kohaku', 'Sanke', 'Koi', 'Yuki'],
  crayfish: ['Cobalt', 'Pincher', 'Azure', 'Claw'],
  seahorse: ['Amber', 'Saddle', 'Coral', 'Drift'],
  axolotl: ['Lotl', 'Mudkip', 'Peach', 'Gill'],
  clawd_crab: ['Claude', 'Opus Crab', 'Pinchy', 'Claude Jr.'],
};

const AGY_MASCOT_NAMES = ['Agy', 'Orbit Ray', 'Manta', 'Agy Jr.'];
const OPENCODE_MASCOT_NAMES = ['OpenCode', 'Violet Claw', 'Shell', 'OpenCode Jr.'];

const CLAUDE_TO_AGY_NAME = {
  Claude: 'Agy',
  Clawd: 'Agy',
  'Opus Crab': 'Orbit Ray',
  Pinchy: 'Manta',
  'Claude Jr.': 'Agy Jr.',
};

const CLAUDE_TO_OPENCODE_NAME = {
  Claude: 'OpenCode',
  Clawd: 'OpenCode',
  'Opus Crab': 'Violet Claw',
  Pinchy: 'Shell',
  'Claude Jr.': 'OpenCode Jr.',
};

const OPENCODE_TO_CLAUDE_NAME = {
  OpenCode: 'Claude',
  'Violet Claw': 'Opus Crab',
  Shell: 'Pinchy',
  'OpenCode Jr.': 'Claude Jr.',
};

const AGY_TO_OPENCODE_NAME = {
  Agy: 'OpenCode',
  'Orbit Ray': 'Violet Claw',
  Orbit: 'Violet Claw',
  Manta: 'Shell',
  'Nova Ray': 'Shell',
  'Gemini Ray': 'Violet Claw',
  'Agy Jr.': 'OpenCode Jr.',
};

const AGY_TO_CLAUDE_NAME = {
  Agy: 'Claude',
  'Orbit Ray': 'Opus Crab',
  Orbit: 'Opus Crab',
  Manta: 'Pinchy',
  'Nova Ray': 'Pinchy',
  'Gemini Ray': 'Opus Crab',
  'Agy Jr.': 'Claude Jr.',
};

export function getDisplayFishName(fish, provider = 'claude') {
  if (!fish) return '';
  if (fish.species !== 'clawd_crab') return fish.name;
  if (provider === 'opencode') {
    return CLAUDE_TO_OPENCODE_NAME[fish.name]
      || AGY_TO_OPENCODE_NAME[fish.name]
      || OPENCODE_TO_CLAUDE_NAME[fish.name]
      || fish.name;
  }
  if (provider === 'agy') return CLAUDE_TO_AGY_NAME[fish.name] || fish.name;
  return AGY_TO_CLAUDE_NAME[fish.name] || OPENCODE_TO_CLAUDE_NAME[fish.name] || fish.name;
}

const WATER_TOP = 34;
const SAND_Y = WORLD_H - 46;
const OUT = '#131020';

function px(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

export function getGrowthStage(xp = 0) {
  if (xp >= 120) return { label: 'Elder', scale: 0.88, next: null };
  if (xp >= 55)  return { label: 'Adult',   scale: 0.76, next: 120 };
  if (xp >= 20)  return { label: 'Young',   scale: 0.65, next: 55 };
  return { label: 'Baby', scale: 0.55, next: 20 };
}

export class AquariumEngine {
  constructor(canvas, onStateChange) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.offscreen = document.createElement('canvas');
    this.offscreen.width = WORLD_W;
    this.offscreen.height = WORLD_H;
    this.octx = this.offscreen.getContext('2d');
    this.octx.imageSmoothingEnabled = false;

    this.onStateChange = onStateChange;
    this.theme = 'night'; // synced with office HUD theme!
    this.provider = 'claude'; // synced with CLI provider switcher!
    this.scale = 2;
    this.dpr = window.devicePixelRatio || 1;
    this.cssW = WORLD_W * 2;
    this.cssH = WORLD_H * 2;

    // Persistent data mirrored to server + localStorage
    this.data = {
      coins: 120,
      totalFed: 0,
      autoFeed: false,
      cleanliness: 96,
      lighting: 'reef', // 'reef' | 'warm' | 'deep' | 'sakura'
      decor: {
        bubbler: true,
        treasure: true,
        coral: true,
        clawdStatue: true,
        driftwood: true,
        clam: true,
        duckweed: true,
      },
      fish: [],
    };

    // Runtime simulation objects
    this.swimmers = new Map(); // id -> runtime physics & animation state
    this.pellets = [];
    this.bubbles = [];
    this.floatingCoins = [];
    this.particles = [];
    this.ripples = [];
    this.algaeSpots = [];
    this.eggs = [];
    this.selectedFishId = null;
    this.hoveredFishId = null;
    this.tool = 'feed'; // 'feed' | 'play' | 'scrub' | 'tap'
    this.pointer = { x: WORLD_W / 2, y: WORLD_H / 2, inside: false, down: false };
    this.playHeartCooldown = 0;
    this.chestOpenTimer = 0;
    this.chestCooldown = 14;
    this.chestClickCooldown = 0;
    this.clamOpenTimer = 0;
    this.clamHasPearl = false;
    this.clamCooldown = 12;
    this.autoFeedTimer = 18;
    this.saveDebounce = null;
    this.hungerTick = 0;
    this.algaeTick = 0;

    // Gentle drifting underwater plankton / bioluminescent motes
    this.plankton = Array.from({ length: 24 }, (_, i) => ({
      x: (i * 53 + 27) % (WORLD_W - 44) + 22,
      y: WATER_TOP + 16 + ((i * 31) % (SAND_Y - WATER_TOP - 32)),
      phase: i * 1.13,
      speed: 0.4 + (i % 4) * 0.18,
    }));

    // Floating surface duckweed pads
    this.duckweedPads = [
      { x: 38, w: 12, phase: 0.2 },
      { x: 56, w: 8,  phase: 1.1 },
      { x: 146, w: 10, phase: 2.0 },
      { x: 162, w: 7,  phase: 2.8 },
      { x: 334, w: 11, phase: 0.9 },
      { x: 350, w: 8,  phase: 1.7 },
      { x: 446, w: 12, phase: 2.5 },
      { x: 466, w: 8,  phase: 0.4 },
    ];

    // Pre-generate kelp & sea grass sprite placements along the seabed
    this.kelp = [
      { x: 32,             h: 86, phase: 0.2, color: '#2b8a57', sprite: 'aq_kelp_tall',      flip: false },
      { x: 60,             h: 42, phase: 1.4, color: '#39a86b', sprite: 'aq_seagrass_short', flip: false },
      { x: 118,            h: 62, phase: 2.1, color: '#24754a', sprite: 'aq_seagrass_med',   flip: false },
      { x: 204,            h: 42, phase: 3.0, color: '#2b8a57', sprite: 'aq_seagrass_short', flip: true },
      { x: WORLD_W - 130,  h: 62, phase: 0.8, color: '#2b8a57', sprite: 'aq_seagrass_med',   flip: true },
      { x: WORLD_W - 54,   h: 86, phase: 1.9, color: '#39a86b', sprite: 'aq_kelp_tall',      flip: true },
      { x: WORLD_W - 28,   h: 42, phase: 2.8, color: '#24754a', sprite: 'aq_seagrass_short', flip: false },
    ];
    this.pebbles = Array.from({ length: 28 }, (_, i) => ({
      x: (i * 37 + 19) % (WORLD_W - 24) + 12,
      y: SAND_Y + 8 + ((i * 13) % 28),
      w: 3 + (i % 4),
      h: 2 + (i % 2),
      color: i % 3 === 0 ? '#b89463' : i % 3 === 1 ? '#8c6e49' : '#d6b482',
    }));

    this.resize();
  }

  resize() {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const availW = parent.clientWidth - 24;
    const availH = parent.clientHeight - 46;
    const fitScale = Math.min(availW / WORLD_W, availH / WORLD_H);
    this.scale = Math.max(1, Math.min(3, fitScale >= 2 ? Math.floor(fitScale * 2) / 2 : fitScale));
    this.dpr = Math.min(window.devicePixelRatio || 1, 3);
    this.cssW = Math.round(WORLD_W * this.scale);
    this.cssH = Math.round(WORLD_H * this.scale);
    this.canvas.style.width = `${this.cssW}px`;
    this.canvas.style.height = `${this.cssH}px`;
    this.canvas.width = Math.round(this.cssW * this.dpr);
    this.canvas.height = Math.round(this.cssH * this.dpr);
    this.ctx.imageSmoothingEnabled = false;
  }

  screenToWorld(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * WORLD_W,
      y: ((clientY - rect.top) / rect.height) * WORLD_H,
    };
  }

  // Load persisted tank data from server (or localStorage backup)
  applyPersistedData(incoming) {
    if (!incoming || !Array.isArray(incoming.fish)) return;
    this.data = {
      coins: Number(incoming.coins ?? 120),
      totalFed: Number(incoming.totalFed ?? 0),
      autoFeed: Boolean(incoming.autoFeed),
      cleanliness: Math.max(0, Math.min(100, Number(incoming.cleanliness ?? 96))),
      lighting: ['reef', 'warm', 'deep', 'sakura'].includes(incoming.lighting) ? incoming.lighting : 'reef',
      decor: {
        bubbler: incoming.decor?.bubbler ?? true,
        treasure: incoming.decor?.treasure ?? true,
        coral: incoming.decor?.coral ?? true,
        clawdStatue: incoming.decor?.clawdStatue ?? true,
        driftwood: incoming.decor?.driftwood ?? true,
        clam: incoming.decor?.clam ?? true,
        duckweed: incoming.decor?.duckweed ?? true,
      },
      fish: incoming.fish.map((f) => ({ ...f })),
    };
    this.syncAlgaeCount();

    const activeIds = new Set();
    for (const f of this.data.fish) {
      activeIds.add(f.id);
      if (!this.swimmers.has(f.id)) {
        const sp = SPECIES_MAP.get(f.species) || FISH_SPECIES[0];
        const minY = WATER_TOP + 22 + sp.prefDepth[0] * (SAND_Y - WATER_TOP - 32);
        const maxY = WATER_TOP + 22 + sp.prefDepth[1] * (SAND_Y - WATER_TOP - 32);
        this.swimmers.set(f.id, {
          x: 60 + Math.random() * (WORLD_W - 120),
          y: sp.bottomDweller ? SAND_Y - 2 : minY + Math.random() * (maxY - minY),
          vx: (Math.random() > 0.5 ? 1 : -1) * sp.speed,
          vy: 0,
          facing: Math.random() > 0.5 ? 1 : -1,
          targetX: 80 + Math.random() * (WORLD_W - 160),
          targetY: sp.bottomDweller ? SAND_Y - 2 : minY + Math.random() * (maxY - minY),
          retargetTimer: 2 + Math.random() * 4,
          puffTimer: 0,
          coinTimer: 16 + Math.random() * 18,
          phase: Math.random() * 6.28,
        });
      }
    }

    for (const id of [...this.swimmers.keys()]) {
      if (!activeIds.has(id)) this.swimmers.delete(id);
    }

    try { localStorage.setItem('claude_aquarium_v1', JSON.stringify(this.data)); } catch {}
    if (this.onStateChange) this.onStateChange(this.data);
  }

  scheduleSave(immediate = false) {
    try { localStorage.setItem('claude_aquarium_v1', JSON.stringify(this.data)); } catch {}
    if (this.onStateChange) this.onStateChange(this.data);
    clearTimeout(this.saveDebounce);
    const persist = () => {
      fetch('/api/aquarium/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(this.data),
      }).catch(() => {});
    };
    if (immediate) persist();
    else this.saveDebounce = setTimeout(persist, 650);
  }

  adoptFish(speciesId, customName = '') {
    const sp = SPECIES_MAP.get(speciesId);
    if (!sp) return { ok: false, reason: 'Unknown species' };
    if (this.data.coins < sp.cost) return { ok: false, reason: 'Not enough Shell Coins' };
    if (this.data.fish.length >= 24) return { ok: false, reason: 'Tank is full (max 24 fish)!' };

    this.data.coins -= sp.cost;
    const pool = speciesId === 'clawd_crab'
      ? (this.provider === 'agy' ? AGY_MASCOT_NAMES
        : this.provider === 'opencode' ? OPENCODE_MASCOT_NAMES
          : (DEFAULT_NAMES[speciesId] || ['Bubbles']))
      : (DEFAULT_NAMES[speciesId] || ['Bubbles']);
    const defaultName = pool[Math.floor(Math.random() * pool.length)];
    const fish = {
      id: `fish-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      species: speciesId,
      name: (customName || '').trim().slice(0, 18) || defaultName,
      xp: 0,
      hunger: 95,
      happiness: 100,
      adoptedAt: Date.now(),
    };
    this.data.fish.push(fish);

    // Splash in from the top surface!
    const spawnX = 90 + Math.random() * (WORLD_W - 180);
    this.swimmers.set(fish.id, {
      x: spawnX,
      y: sp.bottomDweller ? WATER_TOP + 30 : WATER_TOP + 24,
      vx: (Math.random() > 0.5 ? 1 : -1) * sp.speed,
      vy: 24,
      facing: 1,
      targetX: 100 + Math.random() * (WORLD_W - 200),
      targetY: sp.bottomDweller ? SAND_Y - 2 : 120 + Math.random() * 100,
      retargetTimer: 2,
      puffTimer: 0,
      coinTimer: 18,
      phase: Math.random() * 6.28,
    });

    for (let i = 0; i < 6; i++) {
      this.spawnBubble(spawnX + (Math.random() * 18 - 9), WATER_TOP + 18);
    }
    this.spawnParticle(spawnX - 12, WATER_TOP + 22, `+${fish.name}!`, '#64e38c');
    sfx.bloop();
    this.selectedFishId = fish.id;
    this.scheduleSave(true);
    return { ok: true, fish };
  }

  renameFish(fishId, newName) {
    const f = this.data.fish.find((x) => x.id === fishId);
    if (!f) return;
    const cleaned = String(newName || '').trim().slice(0, 18);
    if (!cleaned) return;
    f.name = cleaned;
    this.scheduleSave(true);
  }

  releaseFish(fishId) {
    const idx = this.data.fish.findIndex((x) => x.id === fishId);
    if (idx === -1) return;
    const f = this.data.fish[idx];
    const sp = SPECIES_MAP.get(f.species);
    // Refund 50% coins when releasing to ocean
    const refund = Math.round((sp?.cost || 20) * 0.5);
    this.data.coins += refund;
    this.data.fish.splice(idx, 1);
    this.swimmers.delete(fishId);
    if (this.selectedFishId === fishId) this.selectedFishId = null;
    sfx.bloop();
    this.scheduleSave(true);
  }

  toggleDecor(key) {
    if (!(key in this.data.decor)) return;
    this.data.decor[key] = !this.data.decor[key];
    sfx.softClick();
    this.scheduleSave(true);
  }

  toggleAutoFeed() {
    this.data.autoFeed = !this.data.autoFeed;
    sfx.softClick();
    this.scheduleSave(true);
  }

  setTool(tool) {
    if (['feed', 'play', 'scrub', 'tap'].includes(tool)) {
      this.tool = tool;
      sfx.softClick();
      if (this.onStateChange) this.onStateChange(this.data);
    }
  }

  setLighting(mode) {
    if (['reef', 'warm', 'deep', 'sakura'].includes(mode)) {
      this.data.lighting = mode;
      sfx.softClick();
      this.scheduleSave(true);
    }
  }

  syncAlgaeCount() {
    const clean = this.data.cleanliness ?? 96;
    const desired = Math.max(0, Math.min(10, Math.floor((100 - clean) / 9)));
    while (this.algaeSpots.length < desired) {
      this.algaeSpots.push({
        x: 28 + Math.random() * (WORLD_W - 56),
        y: WATER_TOP + 22 + Math.random() * (SAND_Y - WATER_TOP - 44),
        r: 6 + Math.floor(Math.random() * 5),
        seed: Math.floor(Math.random() * 100),
      });
    }
    if (this.algaeSpots.length > desired) {
      this.algaeSpots.length = desired;
    }
  }

  scrubAt(wx, wy) {
    let scrubbed = 0;
    for (let i = this.algaeSpots.length - 1; i >= 0; i--) {
      const a = this.algaeSpots[i];
      if (Math.hypot(wx - a.x, wy - a.y) < a.r + 14) {
        this.algaeSpots.splice(i, 1);
        this.data.cleanliness = Math.min(100, (this.data.cleanliness ?? 90) + 10);
        this.data.coins += 2;
        scrubbed++;
        for (let b = 0; b < 4; b++) {
          this.spawnBubble(a.x + (Math.random() * 12 - 6), a.y + (Math.random() * 8 - 4), 2);
        }
        this.spawnParticle(a.x - 8, a.y - 8, '+2 CLEAN!', '#7ef2ff', 'coin');
      }
    }
    if (scrubbed > 0) {
      for (const f of this.data.fish) {
        f.happiness = Math.min(100, (f.happiness || 80) + 3);
      }
      sfx.coin();
      this.scheduleSave();
      return true;
    }
    return false;
  }

  cleanTank() {
    const hadDirt = (this.data.cleanliness ?? 100) < 98 || this.algaeSpots.length > 0;
    const bonus = this.algaeSpots.length * 2;
    this.algaeSpots = [];
    this.data.cleanliness = 100;
    if (bonus > 0) this.data.coins += bonus;
    for (let i = 0; i < 14; i++) {
      this.spawnBubble(34 + Math.random() * (WORLD_W - 68), WATER_TOP + 24 + Math.random() * (SAND_Y - WATER_TOP - 40), 2);
    }
    for (const f of this.data.fish) {
      f.happiness = Math.min(100, (f.happiness || 80) + 8);
    }
    this.spawnParticle(WORLD_W / 2 - 28, WATER_TOP + 42, bonus > 0 ? `SPARKLING! +${bonus}` : 'SPARKLING CLEAN!', '#7ef2ff', bonus > 0 ? 'coin' : null);
    if (hadDirt) sfx.chimeDone();
    else sfx.bloop();
    this.scheduleSave(true);
  }

  collectAllCoins() {
    if (this.floatingCoins.length === 0 && !this.clamHasPearl) return 0;
    let total = 0;
    for (const c of this.floatingCoins) {
      total += c.value;
      this.spawnParticle(c.x - 6, c.y - 6, `+${c.value}`, '#ffdf5e', 'coin');
    }
    this.floatingCoins = [];
    if (this.clamHasPearl && this.data.decor.clam) {
      total += 15;
      this.clamHasPearl = false;
      this.clamOpenTimer = 0;
      this.clamCooldown = 28;
      this.spawnParticle(282, SAND_Y - 26, '+15 PEARL!', '#ffe4ff', 'coin');
    }
    if (total > 0) {
      this.data.coins += total;
      sfx.coin();
      this.scheduleSave(true);
    }
    return total;
  }

  dropFood(wx, wy = WATER_TOP + 8, count = 3, golden = false) {
    for (let i = 0; i < count; i++) {
      if (this.pellets.length > 28) this.pellets.shift();
      this.pellets.push({
        x: Math.max(24, Math.min(WORLD_W - 24, wx + (Math.random() * 24 - 12))),
        y: Math.max(WATER_TOP + 6, Math.min(SAND_Y - 12, wy + (Math.random() * 8 - 4))),
        vy: golden ? 12 + Math.random() * 4 : 14 + Math.random() * 6,
        sway: Math.random() * 6.28,
        golden,
      });
    }
    sfx.bloop();
  }

  dropGoldenTreat() {
    if (this.data.coins < 10) {
      this.spawnParticle(WORLD_W / 2 - 28, WATER_TOP + 36, 'NEED 10 COINS', '#ff7b7b');
      sfx.chimeError();
      return false;
    }
    this.data.coins -= 10;
    for (let i = 0; i < 4; i++) {
      this.dropFood(110 + i * 95, WATER_TOP + 10, 1, true);
    }
    this.spawnParticle(WORLD_W / 2 - 32, WATER_TOP + 26, 'GOLDEN FEAST!', '#ffdf5e');
    sfx.chimeDone();
    this.scheduleSave(true);
    return true;
  }

  canBreedFish(fishId) {
    if (this.data.fish.length + this.eggs.length >= 24) return false;
    const f = this.data.fish.find((x) => x.id === fishId);
    if (!f || (f.xp || 0) < 55 || (f.happiness || 0) < 70) return false;
    const partner = this.data.fish.find((x) => x.id !== f.id && x.species === f.species && (x.xp || 0) >= 55);
    return Boolean(partner);
  }

  breedFish(fishId) {
    if (!this.canBreedFish(fishId)) return false;
    const parent = this.data.fish.find((x) => x.id === fishId);
    const sw = this.swimmers.get(fishId);
    const sp = SPECIES_MAP.get(parent.species);
    if (!sp) return false;
    const eggX = Math.max(54, Math.min(WORLD_W - 54, (sw?.x || 220) + (Math.random() * 24 - 12)));
    this.eggs.push({
      id: `egg-${Date.now().toString(36)}`,
      species: parent.species,
      x: eggX,
      y: SAND_Y - 4,
      timer: 6.0,
      color: sp.colors?.[0] || '#ffe0a3',
      accent: sp.colors?.[1] || '#ffffff',
    });
    for (let i = 0; i < 6; i++) {
      this.spawnBubble(eggX + (Math.random() * 14 - 7), SAND_Y - 10, 2);
    }
    this.spawnParticle(eggX - 18, SAND_Y - 22, 'NEW EGG!', '#ff9db2', 'heart');
    sfx.chimeJoin();
    if (this.onStateChange) this.onStateChange(this.data);
    return true;
  }

  tapGlassAt(wx, wy) {
    if (wy <= WATER_TOP || wy >= SAND_Y) return;
    this.ripples.push({ x: wx, y: wy, r: 4, maxR: 46, life: 0.75, maxLife: 0.75 });
    for (let i = 0; i < 3; i++) {
      this.spawnBubble(wx + (Math.random() * 12 - 6), wy + (Math.random() * 8 - 4), 2);
    }
    for (const f of this.data.fish) {
      const sw = this.swimmers.get(f.id);
      if (!sw) continue;
      const dx = sw.x - wx;
      const dy = sw.y - wy;
      const dist = Math.hypot(dx, dy);
      if (dist < 75 && dist > 1) {
        sw.vx = (dx / dist) * 62;
        sw.vy = (dy / dist) * 42;
        sw.retargetTimer = 1.6;
        if (f.species === 'pufferfish') {
          sw.puffTimer = 3.2;
          this.spawnParticle(sw.x - 10, sw.y - 16, 'PUFF!', '#ffdf5e');
        }
      }
    }
    sfx.bloop();
  }

  feedAll() {
    for (let i = 0; i < 6; i++) {
      this.dropFood(70 + i * 74, WATER_TOP + 10, 1, false);
    }
  }

  spawnBubble(x, y, size = 2) {
    if (this.bubbles.length > 55) return;
    this.bubbles.push({
      x,
      y,
      vy: 16 + Math.random() * 14,
      size: size + (Math.random() > 0.7 ? 1 : 0),
      phase: Math.random() * 6.28,
    });
  }

  spawnParticle(x, y, text, color, icon = null) {
    this.particles.push({ x, y, vy: -14, life: 1.5, maxLife: 1.5, text, color, icon });
  }

  findFishAt(wx, wy) {
    let closest = null;
    let minD = 18;
    for (const f of this.data.fish) {
      const sw = this.swimmers.get(f.id);
      if (!sw) continue;
      const d = Math.hypot(wx - sw.x, wy - sw.y);
      if (d < minD) {
        minD = d;
        closest = f;
      }
    }
    return closest;
  }

  handleClick(wx, wy) {
    // 1. Check floating clickable Shell Coins first!
    for (let i = this.floatingCoins.length - 1; i >= 0; i--) {
      const c = this.floatingCoins[i];
      if (Math.hypot(wx - c.x, wy - c.y) < 16) {
        this.data.coins += c.value;
        this.spawnParticle(c.x - 6, c.y - 6, `+${c.value}`, '#ffdf5e', 'coin');
        this.floatingCoins.splice(i, 1);
        sfx.coin();
        this.scheduleSave();
        return;
      }
    }

    // 1b. Check clickable Giant Clam Pearl!
    if (this.data.decor.clam && this.clamHasPearl && Math.hypot(wx - 294, wy - (SAND_Y - 8)) < 18) {
      this.clamHasPearl = false;
      this.clamOpenTimer = 0;
      this.clamCooldown = 28;
      this.data.coins += 15;
      for (let i = 0; i < 6; i++) this.spawnBubble(294 + (Math.random() * 12 - 6), SAND_Y - 12, 2);
      this.spawnParticle(276, SAND_Y - 26, '+15 PEARL!', '#ffe4ff', 'coin');
      sfx.coin();
      this.scheduleSave(true);
      return;
    }

    // 1c. Check clickable Treasure Chest!
    if (this.data.decor.treasure && this.chestClickCooldown <= 0 && Math.hypot(wx - 346, wy - (SAND_Y - 10)) < 20) {
      this.chestOpenTimer = 3.5;
      this.chestClickCooldown = 12;
      this.chestCooldown = 24;
      for (let i = 0; i < 7; i++) this.spawnBubble(346 + (Math.random() * 16 - 8), SAND_Y - 10, 2);
      this.floatingCoins.push({ x: 346, y: SAND_Y - 16, vy: -9, value: 8, life: 16 });
      this.spawnParticle(328, SAND_Y - 28, 'TREASURE!', '#ffdf5e');
      sfx.coin();
      return;
    }

    // 2. Active tool overrides: SCRUB / TAP / PLAY
    if (this.tool === 'scrub') {
      if (this.scrubAt(wx, wy)) return;
      this.spawnBubble(wx, wy, 2);
      return;
    }

    if (this.tool === 'tap') {
      this.tapGlassAt(wx, wy);
      return;
    }

    // 3. Check clicking a fish (pet / inspect / puff up!)
    const hit = this.findFishAt(wx, wy);
    if (hit) {
      this.selectedFishId = hit.id;
      const sw = this.swimmers.get(hit.id);
      hit.happiness = Math.min(100, (hit.happiness || 80) + 6);
      if (hit.species === 'pufferfish' && sw) {
        sw.puffTimer = 3.2;
        this.spawnParticle(sw.x - 8, sw.y - 16, 'PUFF!', '#ffdf5e');
      } else if (sw) {
        this.spawnParticle(sw.x - 4, sw.y - 14, '', '#ff6b9d', 'heart');
      }
      sfx.bloop();
      this.scheduleSave();
      return;
    }

    // 4. In PLAY mode, clicking drops a playful bubble burst; in FEED mode drops pellets
    if (wy > WATER_TOP && wy < SAND_Y) {
      if (this.tool === 'play') {
        for (let i = 0; i < 5; i++) this.spawnBubble(wx + (Math.random() * 14 - 7), wy + (Math.random() * 10 - 5), 2);
        sfx.bloop();
      } else {
        this.dropFood(wx, wy, 3, false);
      }
    }
  }

  handleHover(wx, wy) {
    this.pointer.x = wx;
    this.pointer.y = wy;
    this.pointer.inside = wy > WATER_TOP && wy < SAND_Y && wx > 12 && wx < WORLD_W - 12;

    if (this.tool === 'scrub' && this.pointer.down && this.pointer.inside) {
      this.scrubAt(wx, wy);
    }

    const hit = this.findFishAt(wx, wy);
    this.hoveredFishId = hit ? hit.id : null;
    const overPearl = this.data.decor.clam && this.clamHasPearl && Math.hypot(wx - 294, wy - (SAND_Y - 8)) < 18;
    const overCoin = this.floatingCoins.some((c) => Math.hypot(wx - c.x, wy - c.y) < 16);
    return Boolean(hit || overPearl || overCoin);
  }

  handlePointerDown(wx, wy) {
    this.pointer.down = true;
    this.pointer.x = wx;
    this.pointer.y = wy;
    if (this.tool === 'scrub') this.scrubAt(wx, wy);
  }

  handlePointerUp() {
    this.pointer.down = false;
  }

  // --- Simulation Update ---
  update(dt, t) {
    // Ambient air-stone bubbles rising from the bubbler rock vent
    if (this.data.decor.bubbler && Math.random() < dt * 3.5) {
      this.spawnBubble(84 + (Math.random() * 6 - 3), SAND_Y - 18, 2);
    }

    // Treasure chest periodic bubble burst + bonus coin!
    if (this.chestClickCooldown > 0) this.chestClickCooldown -= dt;
    if (this.data.decor.treasure) {
      this.chestCooldown -= dt;
      if (this.chestCooldown <= 0) {
        this.chestOpenTimer = 3.5;
        this.chestCooldown = 22 + Math.random() * 14;
        for (let i = 0; i < 6; i++) {
          this.spawnBubble(346 + (Math.random() * 16 - 8), SAND_Y - 8, 2);
        }
        if (this.floatingCoins.length < 5) {
          this.floatingCoins.push({ x: 346, y: SAND_Y - 16, vy: -8, value: 10, life: 16 });
        }
      }
      if (this.chestOpenTimer > 0) this.chestOpenTimer -= dt;
    }

    // Giant Clam pearl cycle (opens to reveal a clickable +15 Coin Pearl!)
    if (this.data.decor.clam) {
      if (this.clamOpenTimer > 0) {
        this.clamOpenTimer -= dt;
        if (this.clamOpenTimer <= 0) {
          this.clamHasPearl = false;
          this.clamCooldown = 20 + Math.random() * 14;
        }
      } else {
        this.clamCooldown -= dt;
        if (this.clamCooldown <= 0) {
          this.clamOpenTimer = 14;
          this.clamHasPearl = true;
          for (let i = 0; i < 4; i++) this.spawnBubble(294 + (Math.random() * 10 - 5), SAND_Y - 8, 2);
        }
      }
    }

    // Update glass tap ripples
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const rp = this.ripples[i];
      rp.life -= dt;
      rp.r += 58 * dt;
      if (rp.life <= 0) this.ripples.splice(i, 1);
    }

    // Update hatching fish eggs!
    for (let i = this.eggs.length - 1; i >= 0; i--) {
      const egg = this.eggs[i];
      egg.timer -= dt;
      if (egg.timer <= 0) {
        this.eggs.splice(i, 1);
        const sp = SPECIES_MAP.get(egg.species) || FISH_SPECIES[0];
        const pool = egg.species === 'clawd_crab'
          ? (this.provider === 'agy' ? AGY_MASCOT_NAMES
            : this.provider === 'opencode' ? OPENCODE_MASCOT_NAMES
              : (DEFAULT_NAMES[egg.species] || ['Bubbles']))
          : (DEFAULT_NAMES[egg.species] || ['Bubbles']);
        const babyName = `${pool[Math.floor(Math.random() * pool.length)]} Jr`;
        const baby = {
          id: `fish-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
          species: egg.species,
          name: babyName.slice(0, 18),
          xp: 0,
          hunger: 100,
          happiness: 100,
          adoptedAt: Date.now(),
        };
        if (this.data.fish.length < 24) {
          this.data.fish.push(baby);
          this.swimmers.set(baby.id, {
            x: egg.x,
            y: sp.bottomDweller ? SAND_Y - 2 : SAND_Y - 18,
            vx: (Math.random() > 0.5 ? 1 : -1) * sp.speed,
            vy: -18,
            facing: 1,
            targetX: 80 + Math.random() * (WORLD_W - 160),
            targetY: sp.bottomDweller ? SAND_Y - 2 : 120 + Math.random() * 90,
            retargetTimer: 2,
            puffTimer: 0,
            coinTimer: 18,
            phase: Math.random() * 6.28,
          });
          for (let b = 0; b < 8; b++) this.spawnBubble(egg.x + (Math.random() * 18 - 9), SAND_Y - 12, 2);
          this.spawnParticle(egg.x - 24, SAND_Y - 26, `HATCHED ${baby.name}!`, '#ffdf5e', 'heart');
          sfx.chimeDone();
          this.scheduleSave(true);
        }
      }
    }

    // Gentle algae / cleanliness drift (Cherry Shrimp & Crayfish help keep the tank clean!)
    this.algaeTick += dt;
    if (this.algaeTick >= 22) {
      this.algaeTick = 0;
      const cleaners = this.data.fish.filter((f) => f.species === 'shrimp' || f.species === 'crayfish').length;
      const netDecay = Math.max(0.5, 2.2 - cleaners * 0.7);
      if ((this.data.cleanliness ?? 100) > 25 && this.data.fish.length > 0) {
        this.data.cleanliness = Math.max(25, Math.round(((this.data.cleanliness ?? 100) - netDecay) * 10) / 10);
        this.syncAlgaeCount();
      }
    }

    if (this.playHeartCooldown > 0) this.playHeartCooldown -= dt;
    if (this.tool === 'play' && this.pointer.inside && Math.random() < dt * 7) {
      this.spawnBubble(this.pointer.x + (Math.random() * 6 - 3), this.pointer.y + (Math.random() * 6 - 3), 1);
    }

    // Optional Auto-Feeder
    if (this.data.autoFeed && this.data.fish.length > 0) {
      this.autoFeedTimer -= dt;
      if (this.autoFeedTimer <= 0) {
        this.autoFeedTimer = 16;
        this.dropFood(80 + Math.random() * (WORLD_W - 160), WATER_TOP + 10, 2);
      }
    }

    // Gentle hunger decay every 10s
    this.hungerTick += dt;
    if (this.hungerTick >= 10) {
      this.hungerTick = 0;
      let dirty = false;
      for (const f of this.data.fish) {
        if (f.hunger > 15) {
          f.hunger = Math.max(15, f.hunger - 1);
          dirty = true;
        }
      }
      if (dirty) this.scheduleSave();
    }

    // Update pellets
    for (let i = this.pellets.length - 1; i >= 0; i--) {
      const p = this.pellets[i];
      p.y += p.vy * dt;
      p.x += Math.sin(t * 3 + p.sway) * 6 * dt;
      if (p.y >= SAND_Y - 1) {
        this.pellets.splice(i, 1);
      }
    }

    // Update rising bubbles
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      b.y -= b.vy * dt;
      b.x += Math.sin(t * 4 + b.phase) * 5 * dt;
      if (b.y <= WATER_TOP + 2) this.bubbles.splice(i, 1);
    }

    // Update floating coins
    for (let i = this.floatingCoins.length - 1; i >= 0; i--) {
      const c = this.floatingCoins[i];
      c.life -= dt;
      if (c.y > WATER_TOP + 40) c.y += c.vy * dt;
      if (c.life <= 0) {
        // Auto-collect expired coins so player never loses them!
        this.data.coins += c.value;
        this.floatingCoins.splice(i, 1);
        this.scheduleSave();
      }
    }

    // Update each fish AI
    let shouldSave = false;
    for (const f of this.data.fish) {
      const sw = this.swimmers.get(f.id);
      if (!sw) continue;
      const sp = SPECIES_MAP.get(f.species) || FISH_SPECIES[0];
      if (sw.puffTimer > 0) sw.puffTimer -= dt;

      // Happy fish occasionally drop a Shell Coin!
      sw.coinTimer -= dt;
      if (sw.coinTimer <= 0 && (f.happiness || 50) >= 60) {
        sw.coinTimer = 26 + Math.random() * 20;
        if (this.floatingCoins.length < 6) {
          const val = f.xp >= 55 ? 8 : 5;
          this.floatingCoins.push({ x: sw.x, y: sw.y - 6, vy: -7, value: val, life: 18 });
        }
      }

      // Check for nearby food pellets
      let targetPellet = null;
      let bestDist = 140;
      for (const p of this.pellets) {
        if (sp.bottomDweller && p.y < SAND_Y - 50) continue;
        const d = Math.hypot(p.x - sw.x, p.y - sw.y);
        if (d < bestDist) {
          bestDist = d;
          targetPellet = p;
        }
      }

      if (targetPellet) {
        sw.targetX = targetPellet.x;
        sw.targetY = sp.bottomDweller ? SAND_Y - 2 : targetPellet.y;
        if (bestDist < 12) {
          const idx = this.pellets.indexOf(targetPellet);
          if (idx !== -1) this.pellets.splice(idx, 1);
          const isGolden = Boolean(targetPellet.golden);
          const prevStage = getGrowthStage(f.xp).label;
          f.hunger = Math.min(100, (f.hunger || 50) + (isGolden ? 35 : 18));
          f.happiness = Math.min(100, (f.happiness || 70) + (isGolden ? 25 : 10));
          f.xp = (f.xp || 0) + (isGolden ? 20 : 5);
          this.data.totalFed = (this.data.totalFed || 0) + 1;
          const nextStage = getGrowthStage(f.xp).label;
          if (nextStage !== prevStage) {
            this.spawnParticle(sw.x - 14, sw.y - 16, `GREW: ${nextStage}!`, '#ffdf5e');
            sfx.chimeDone();
          } else {
            this.spawnParticle(sw.x - 8, sw.y - 14, isGolden ? '+20 XP!' : '+XP', isGolden ? '#ffdf5e' : '#64e38c', 'heart');
            sfx.bloop();
          }
          shouldSave = true;
        }
      } else if (this.tool === 'play' && this.pointer.inside && !sp.bottomDweller && Math.hypot(this.pointer.x - sw.x, this.pointer.y - sw.y) < 125) {
        // Playful Bubble Wand chase!
        const angle = t * 3 + sw.phase;
        sw.targetX = this.pointer.x + Math.cos(angle) * 16;
        sw.targetY = Math.max(WATER_TOP + 18, Math.min(SAND_Y - 14, this.pointer.y + Math.sin(angle) * 12));
        if (Math.hypot(this.pointer.x - sw.x, this.pointer.y - sw.y) < 28 && this.playHeartCooldown <= 0) {
          this.playHeartCooldown = 1.8;
          f.happiness = Math.min(100, (f.happiness || 80) + 3);
          this.spawnParticle(sw.x - 4, sw.y - 14, '', '#ff8fa3', 'heart');
          shouldSave = true;
        }
      } else {
        sw.retargetTimer -= dt;
        if (sw.retargetTimer <= 0 || Math.hypot(sw.targetX - sw.x, sw.targetY - sw.y) < 12) {
          sw.retargetTimer = 3 + Math.random() * 4.5;
          const minY = WATER_TOP + 24 + sp.prefDepth[0] * (SAND_Y - WATER_TOP - 36);
          const maxY = WATER_TOP + 24 + sp.prefDepth[1] * (SAND_Y - WATER_TOP - 36);
          sw.targetX = 36 + Math.random() * (WORLD_W - 72);
          sw.targetY = sp.bottomDweller ? SAND_Y - 2 : minY + Math.random() * (maxY - minY);
        }

        // Gentle same-species schooling cohesion!
        if (!sp.bottomDweller) {
          let sx = 0, sy = 0, count = 0;
          for (const other of this.data.fish) {
            if (other.id === f.id || other.species !== f.species) continue;
            const osw = this.swimmers.get(other.id);
            if (!osw) continue;
            const d = Math.hypot(osw.x - sw.x, osw.y - sw.y);
            if (d > 18 && d < 85) {
              sx += osw.x;
              sy += osw.y;
              count++;
            }
          }
          if (count > 0) {
            sw.targetX = sw.targetX * 0.88 + (sx / count) * 0.12;
            sw.targetY = sw.targetY * 0.88 + (sy / count) * 0.12;
          }
        }
      }

      const dx = sw.targetX - sw.x;
      const dy = sw.targetY - sw.y;
      const dist = Math.hypot(dx, dy) || 1;
      const moveSpeed = sp.speed * (targetPellet ? 1.65 : 1.0);
      sw.vx += ((dx / dist) * moveSpeed - sw.vx) * Math.min(1, dt * 3.5);
      sw.vy += ((dy / dist) * moveSpeed - sw.vy) * Math.min(1, dt * 3.5);

      if (sp.id === 'jellyfish' || sp.id === 'seahorse') {
        // Gentle pulsing / bobbing float
        sw.vy += Math.sin(t * 2.5 + sw.phase) * 7 * dt;
      }

      sw.x += sw.vx * dt;
      sw.y += sp.bottomDweller ? 0 : sw.vy * dt;
      if (sp.bottomDweller) sw.y = SAND_Y - 2;

      sw.x = Math.max(22, Math.min(WORLD_W - 22, sw.x));
      sw.y = Math.max(WATER_TOP + 18, Math.min(SAND_Y - 2, sw.y));
      if (Math.abs(sw.vx) > 2) sw.facing = sw.vx > 0 ? 1 : -1;
    }

    if (shouldSave) this.scheduleSave();
  }

  // --- Pixel Art Scene Rendering ---
  render(t, dt) {
    this.update(dt, t);
    const ctx = this.octx;
    ctx.imageSmoothingEnabled = false;

    // 1. Water Backdrop & Animated God Rays
    this.drawWaterBackdrop(ctx, t);

    // 2. Swaying Kelp & Coral Reefs (behind fish)
    this.drawKelpAndDecor(ctx, t);

    // 3. Sandy Seabed & Pebbles
    this.drawSeabed(ctx);

    // 4. Sinking Food Pellets (standard + glowing golden treats!)
    for (const p of this.pellets) {
      if (p.golden) {
        const pulse = Math.floor(t * 8) % 2 === 0;
        px(ctx, p.x - 2, p.y - 2, 5, 5, OUT);
        px(ctx, p.x - 1, p.y - 1, 3, 3, pulse ? '#fff099' : '#ffbe3b');
        px(ctx, p.x, p.y - 1, 1, 1, '#ffffff');
      } else {
        px(ctx, p.x - 1, p.y - 1, 3, 3, OUT);
        px(ctx, p.x, p.y, 2, 2, '#d98a43');
      }
    }

    // 4b. Wobbling Hatching Eggs tucked on the seabed
    for (const egg of this.eggs) {
      const wob = Math.round(Math.sin(t * 14) * (egg.timer < 2 ? 1.5 : 0.6));
      const ex = Math.round(egg.x + wob);
      const ey = Math.round(egg.y);
      px(ctx, ex - 4, ey - 8, 8, 9, OUT);
      px(ctx, ex - 3, ey - 7, 6, 7, egg.color);
      px(ctx, ex - 2, ey - 6, 2, 2, egg.accent);
      px(ctx, ex + 1, ey - 4, 2, 2, egg.accent);
      px(ctx, ex - 2, ey - 7, 1, 1, '#ffffff');
    }

    // 5. Pixel Fish & Bottom Dwellers (sorted by Y)
    const sortedFish = [...this.data.fish].sort((a, b) => {
      const ya = this.swimmers.get(a.id)?.y || 0;
      const yb = this.swimmers.get(b.id)?.y || 0;
      return ya - yb;
    });

    for (const f of sortedFish) {
      const sw = this.swimmers.get(f.id);
      if (!sw) continue;
      this.drawFishSprite(ctx, f, sw, t);
    }

    // 6. Clickable Floating Shell Coins
    for (const c of this.floatingCoins) {
      const bob = Math.round(Math.sin(t * 5 + c.x) * 1.5);
      px(ctx, c.x - 4, c.y - 4 + bob, 8, 8, OUT);
      px(ctx, c.x - 3, c.y - 3 + bob, 6, 6, '#ffbe3b');
      px(ctx, c.x - 2, c.y - 2 + bob, 3, 2, '#fff5b8');
      px(ctx, c.x - 1, c.y + bob, 2, 2, '#d9841e');
    }

    // 7. Rising Pixel Bubbles & Ambient Plankton
    for (const b of this.bubbles) {
      px(ctx, b.x, b.y, b.size, b.size, 'rgba(180, 245, 255, 0.55)');
      px(ctx, b.x, b.y, 1, 1, '#ffffff');
    }
    const isDeep = this.data.lighting === 'deep';
    for (const m of this.plankton) {
      const mx = Math.round(m.x + Math.sin(t * m.speed + m.phase) * 7);
      const my = Math.round(m.y + Math.cos(t * m.speed * 0.8 + m.phase) * 5);
      const glow = 0.25 + Math.max(0, Math.sin(t * 2 + m.phase)) * (isDeep ? 0.65 : 0.25);
      ctx.fillStyle = isDeep
        ? `rgba(126, 242, 255, ${glow.toFixed(2)})`
        : this.data.lighting === 'sakura'
          ? `rgba(255, 190, 224, ${glow.toFixed(2)})`
          : `rgba(220, 252, 255, ${glow.toFixed(2)})`;
      ctx.fillRect(mx, my, 1, 1);
    }

    // 7b. Glass Tap Ripple Rings, Algae Spots, and Active Tool Cursor FX
    for (const rp of this.ripples) {
      const alpha = Math.max(0, rp.life / rp.maxLife) * 0.7;
      ctx.strokeStyle = `rgba(184, 250, 255, ${alpha.toFixed(2)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(Math.round(rp.x), Math.round(rp.y), Math.round(rp.r), 0, Math.PI * 2);
      ctx.stroke();
    }

    // Subtle murky green glass tint only if tank gets dirty (< 65%)
    const clean = this.data.cleanliness ?? 100;
    if (clean < 65) {
      const haze = ((65 - clean) / 65) * 0.2;
      ctx.fillStyle = `rgba(52, 118, 64, ${haze.toFixed(2)})`;
      ctx.fillRect(12, WATER_TOP, WORLD_W - 24, SAND_Y - WATER_TOP);
    }

    // Scrubbable pixel algae patches on front glass
    for (const a of this.algaeSpots) {
      const ax = Math.round(a.x);
      const ay = Math.round(a.y);
      px(ctx, ax - a.r, ay - 2, a.r * 2, 4, 'rgba(68, 145, 78, 0.52)');
      px(ctx, ax - 3, ay - a.r + 1, 6, a.r * 2 - 2, 'rgba(84, 168, 86, 0.48)');
      px(ctx, ax - 2, ay - 2, 3, 2, 'rgba(130, 212, 110, 0.55)');
    }

    // Active Tool visual cursor inside water (Bubble Wand Lure / Glass Sponge)
    if (this.pointer.inside) {
      const pxX = Math.round(this.pointer.x);
      const pxY = Math.round(this.pointer.y);
      if (this.tool === 'play') {
        const pulse = Math.floor(t * 8) % 2 === 0;
        px(ctx, pxX - 3, pxY - 3, 7, 7, pulse ? 'rgba(92, 225, 230, 0.4)' : 'rgba(255, 190, 85, 0.4)');
        px(ctx, pxX - 1, pxY - 1, 3, 3, '#ffffff');
        px(ctx, pxX, pxY - 4, 1, 2, '#ffdf5e');
        px(ctx, pxX, pxY + 3, 1, 2, '#ffdf5e');
        px(ctx, pxX - 4, pxY, 2, 1, '#ffdf5e');
        px(ctx, pxX + 3, pxY, 2, 1, '#ffdf5e');
      } else if (this.tool === 'scrub') {
        px(ctx, pxX - 6, pxY - 4, 12, 8, OUT);
        px(ctx, pxX - 5, pxY - 3, 10, 6, '#f5d451');
        px(ctx, pxX - 5, pxY + 1, 10, 2, '#52a866');
        px(ctx, pxX - 3, pxY - 2, 1, 1, '#c49b21');
        px(ctx, pxX + 2, pxY - 1, 1, 1, '#c49b21');
      }
    }

    // 8. Glass Tank Wooden Hood & Rim Frame
    this.drawTankFrame(ctx, t);

    // 9. Blit crisp 512x320 pixel aquarium onto HiDPI display canvas
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.imageSmoothingEnabled = false;
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.ctx.drawImage(this.offscreen, 0, 0, this.canvas.width, this.canvas.height);

    // 10. Crisp HiDPI Fish Nameplates, Hint & Floating Particles
    this.ctx.save();
    this.ctx.scale(this.dpr, this.dpr);
    this.drawHiDpiOverlays(this.ctx, dt);
    this.ctx.restore();
  }

  drawWaterBackdrop(ctx, t) {
    // Top room background above water line
    ctx.fillStyle = '#191626';
    ctx.fillRect(0, 0, WORLD_W, WATER_TOP);

    // Layered deep-water pixel bands based on custom Aquarium LED Lighting + Studio Theme
    const light = this.data.lighting || 'reef';
    let bands;
    if (light === 'warm') {
      bands = ['#3c6e78', '#2f5866', '#254657', '#1d3647', '#152736'];
    } else if (light === 'deep') {
      bands = ['#0a1d36', '#08162b', '#061124', '#050c1a', '#030812'];
    } else if (light === 'sakura') {
      bands = ['#4a3f78', '#3c3369', '#2e2757', '#221d45', '#171433'];
    } else {
      bands = this.theme === 'day'
        ? ['#2ba6c9', '#238bb0', '#1d7399', '#175c80', '#134969']
        : this.theme === 'sunset'
          ? ['#45598a', '#354878', '#273866', '#1e2c54', '#162142']
          : ['#103554', '#0e2d4a', '#0c243d', '#091c30', '#071526'];
    }

    const bandH = Math.ceil((SAND_Y - WATER_TOP) / bands.length);
    bands.forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.fillRect(0, WATER_TOP + i * bandH, WORLD_W, bandH + 1);
    });

    // Animated swaying underwater light rays (god rays)
    ctx.save();
    ctx.fillStyle = light === 'warm'
      ? 'rgba(255, 206, 130, 0.09)'
      : light === 'deep'
        ? 'rgba(92, 225, 230, 0.045)'
        : light === 'sakura'
          ? 'rgba(255, 168, 214, 0.075)'
          : this.theme === 'night'
            ? 'rgba(110, 225, 255, 0.05)'
            : 'rgba(255, 245, 200, 0.08)';
    for (let i = 0; i < 5; i++) {
      const rx = 55 + i * 96 + Math.sin(t * 0.7 + i) * 14;
      ctx.beginPath();
      ctx.moveTo(rx, WATER_TOP);
      ctx.lineTo(rx + 28, WATER_TOP);
      ctx.lineTo(rx + 64, SAND_Y);
      ctx.lineTo(rx + 18, SAND_Y);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Animated sparkling water surface wave line
    const surfCol = light === 'warm'
      ? '#ffd89b'
      : light === 'deep'
        ? '#4ed4e8'
        : light === 'sakura'
          ? '#ffb8de'
          : (this.theme === 'night' ? '#5ce1e6' : '#a8f9ff');
    for (let x = 8; x < WORLD_W - 8; x += 6) {
      const wy = WATER_TOP + Math.round(Math.sin(t * 3 + x * 0.08) * 1.5);
      px(ctx, x, wy, 5, 2, surfCol);
      px(ctx, x + 1, wy + 2, 4, 1, 'rgba(255,255,255,0.22)');
    }

    // Floating Surface Duckweed Pads
    if (this.data.decor.duckweed) {
      for (const pad of this.duckweedPads) {
        const swayX = Math.round(pad.x + Math.sin(t * 1.4 + pad.phase) * 3);
        const swayY = WATER_TOP + Math.round(Math.sin(t * 2.6 + pad.phase) * 1);
        px(ctx, swayX - 1, swayY - 1, pad.w + 2, 4, OUT);
        px(ctx, swayX, swayY, pad.w, 2, '#3ea35f');
        px(ctx, swayX + 1, swayY, Math.max(2, pad.w - 4), 1, '#79d68b');
        // Tiny hanging rootlets
        px(ctx, swayX + 2, swayY + 3, 1, 3, 'rgba(92, 178, 110, 0.55)');
        px(ctx, swayX + pad.w - 3, swayY + 3, 1, 4, 'rgba(92, 178, 110, 0.45)');
      }
    }
  }

  drawKelpAndDecor(ctx, t) {
    // Swaying 16-bit pixel kelp & sea grass clusters (rooted in sand, gentle current sway)
    for (const k of this.kelp) {
      const img = k.sprite ? getAsset(k.sprite) : null;
      if (img) {
        const skew = Math.sin(t * 1.5 + k.phase) * 0.065;
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.translate(Math.round(k.x), SAND_Y + 5);
        ctx.transform(k.flip ? -1 : 1, 0, skew, 1, 0, 0);
        ctx.drawImage(img, Math.round(-img.width / 2), -img.height);
        ctx.restore();
      } else {
        for (let seg = 0; seg < k.h; seg += 6) {
          const ratio = seg / k.h;
          const sway = Math.round(Math.sin(t * 1.8 + k.phase + ratio * 3) * (3 * ratio));
          const ky = SAND_Y - seg - 4;
          px(ctx, k.x + sway, ky, 4, 6, k.color);
          if (seg % 12 === 0) {
            px(ctx, k.x + sway - 3, ky + 1, 3, 3, '#52cc86');
          } else {
            px(ctx, k.x + sway + 4, ky + 1, 3, 3, '#52cc86');
          }
        }
      }
    }

    // Air-stone bubbler rock (left)
    if (this.data.decor.bubbler) {
      const bubblerImg = getAsset('aq_bubbler_rock');
      if (bubblerImg) {
        ctx.drawImage(bubblerImg, 66, SAND_Y - bubblerImg.height + 5);
      } else {
        px(ctx, 74, SAND_Y - 8, 20, 10, OUT);
        px(ctx, 75, SAND_Y - 7, 18, 8, '#5a6375');
        px(ctx, 78, SAND_Y - 6, 12, 3, '#8b96a8');
        px(ctx, 81, SAND_Y - 7, 6, 2, '#5ce1e6');
      }
    }

    // Colorful pixel Coral Reefs
    if (this.data.decor.coral) {
      const coralImg = getAsset('aq_coral_reef');
      const anemImg = getAsset('aq_sea_anemone');
      if (coralImg && anemImg) {
        ctx.drawImage(coralImg, 146, SAND_Y - coralImg.height + 5);
        const anemSway = Math.round(Math.sin(t * 2.2) * 0.8);
        ctx.drawImage(anemImg, WORLD_W - 110 + anemSway, SAND_Y - anemImg.height + 5);
      } else {
        // Pink brain/branch coral left-center
        px(ctx, 166, SAND_Y - 18, 6, 18, '#e05a84');
        px(ctx, 160, SAND_Y - 14, 6, 6, '#ff85a8');
        px(ctx, 172, SAND_Y - 16, 6, 8, '#ff85a8');
        px(ctx, 165, SAND_Y - 22, 4, 5, '#ffb3cb');
        // Cyan sea anemone right-center
        px(ctx, 412, SAND_Y - 14, 14, 14, '#7a45b8');
        for (let i = 0; i < 4; i++) {
          const sw = Math.round(Math.sin(t * 3 + i) * 1);
          px(ctx, 413 + i * 3 + sw, SAND_Y - 20, 2, 7, '#5ce1e6');
        }
      }
    }

    // Underwater Provider Ancient Reef Statue (Clawd Crab vs Antigravity Star Crystal)!
    if (this.data.decor.clawdStatue) {
      const isAgy = this.provider === 'agy';
      const statueImg = getAsset(isAgy ? 'aq_agy_statue' : 'aq_crab_statue');
      if (statueImg) {
        const sx = isAgy ? 236 : 232;
        const sy = SAND_Y - statueImg.height + 5;
        if (isAgy) {
          const pulse = 0.22 + Math.sin(t * 2.5) * 0.08;
          const grad = ctx.createRadialGradient(sx + statueImg.width / 2, sy + 12, 2, sx + statueImg.width / 2, sy + 12, 22);
          grad.addColorStop(0, `rgba(92, 225, 230, ${pulse})`);
          grad.addColorStop(1, 'rgba(92, 225, 230, 0)');
          ctx.fillStyle = grad;
          ctx.fillRect(sx - 12, sy - 10, 50, 44);
        }
        ctx.drawImage(statueImg, sx, sy);
      } else {
        const sx = 236, sy = SAND_Y - 26;
        // Stone pedestal
        px(ctx, sx - 2, sy + 18, 24, 9, OUT);
        px(ctx, sx - 1, sy + 19, 22, 7, '#5b6b73');
        px(ctx, sx, sy + 19, 20, 2, '#8fa3ad');
        // Mossy Clawd Crab statue!
        px(ctx, sx + 2, sy + 4, 16, 10, OUT);
        px(ctx, sx + 3, sy + 5, 14, 8, '#c77052');
        px(ctx, sx + 3, sy + 5, 14, 2, '#e38f71');
        px(ctx, sx, sy + 8, 3, 3, '#c77052');
        px(ctx, sx + 17, sy + 8, 3, 3, '#c77052');
        px(ctx, sx + 6, sy + 7, 2, 3, '#171324');
        px(ctx, sx + 12, sy + 7, 2, 3, '#171324');
        // 4 legs on pedestal
        px(ctx, sx + 4, sy + 14, 2, 4, '#a6573d');
        px(ctx, sx + 7, sy + 14, 2, 4, '#a6573d');
        px(ctx, sx + 11, sy + 14, 2, 4, '#a6573d');
        px(ctx, sx + 14, sy + 14, 2, 4, '#a6573d');
        // Cute green moss accent
        px(ctx, sx + 11, sy + 5, 4, 2, '#52cc86');
      }
    }

    // Sunken Mossy Driftwood Arch (left-center)
    if (this.data.decor.driftwood) {
      const dx = 104, dy = SAND_Y - 26;
      px(ctx, dx + 2, dy + 12, 8, 15, OUT);
      px(ctx, dx + 3, dy + 13, 6, 13, '#63422c');
      px(ctx, dx + 36, dy + 10, 8, 17, OUT);
      px(ctx, dx + 37, dy + 11, 6, 15, '#593b27');
      px(ctx, dx + 6, dy + 4, 34, 9, OUT);
      px(ctx, dx + 7, dy + 5, 32, 7, '#755036');
      px(ctx, dx + 9, dy + 5, 28, 2, '#916747');
      // Cozy moss tuft on arch
      px(ctx, dx + 13, dy + 3, 12, 3, '#3b9659');
      px(ctx, dx + 15, dy + 2, 7, 2, '#64c97d');
    }

    // Giant Pearl Clam (right-center seabed — opens to reveal a clickable +15 Coin Pearl!)
    if (this.data.decor.clam) {
      const cx = 282, cy = SAND_Y - 12;
      const isOpen = this.clamOpenTimer > 0;
      px(ctx, cx, cy + 4, 24, 9, OUT);
      px(ctx, cx + 1, cy + 5, 22, 7, '#9e88a8');
      px(ctx, cx + 3, cy + 6, 18, 3, '#c7b4d1');
      if (isOpen) {
        // Open upper shell + shimmering pearl!
        px(ctx, cx + 1, cy - 5, 22, 8, OUT);
        px(ctx, cx + 2, cy - 4, 20, 6, '#b8a0c4');
        px(ctx, cx + 4, cy - 3, 16, 2, '#dfd0e8');
        if (this.clamHasPearl) {
          const glow = Math.floor(t * 6) % 2 === 0;
          px(ctx, cx + 9, cy + 1, 6, 6, OUT);
          px(ctx, cx + 10, cy + 2, 4, 4, glow ? '#ffffff' : '#ffe6ff');
          px(ctx, cx + 11, cy + 2, 2, 2, '#c8f7ff');
        }
      } else {
        px(ctx, cx + 1, cy + 1, 22, 4, OUT);
        px(ctx, cx + 2, cy + 2, 20, 3, '#b8a0c4');
      }
    }

    // Sunken Treasure Chest (opens periodically or on click!)
    if (this.data.decor.treasure) {
      const isOpen = this.chestOpenTimer > 0;
      const chestImg = getAsset(isOpen ? 'aq_chest_open' : 'aq_chest_closed');
      if (chestImg) {
        ctx.drawImage(chestImg, 328, SAND_Y - chestImg.height + 5);
      } else {
        const cx = 332, cy = SAND_Y - 18;
        px(ctx, cx, cy, 28, 19, OUT);
        px(ctx, cx + 1, cy + 7, 26, 11, '#7d4d2c');
        px(ctx, cx + 1, cy + 7, 26, 2, '#ffbe55'); // gold trim
        px(ctx, cx + 12, cy + 8, 4, 4, '#ffdf5e'); // lock clasp
        if (isOpen) {
          // Open lid + glittering gold pile!
          px(ctx, cx + 1, cy - 4, 26, 7, '#633a1e');
          px(ctx, cx + 4, cy + 3, 20, 5, '#ffdf5e');
          px(ctx, cx + 8, cy + 2, 4, 2, '#ffffff');
          px(ctx, cx + 16, cy + 3, 3, 2, '#5ce1e6');
        } else {
          px(ctx, cx + 1, cy + 1, 26, 6, '#965d36');
          px(ctx, cx + 5, cy + 1, 2, 6, '#ffbe55');
          px(ctx, cx + 21, cy + 1, 2, 6, '#ffbe55');
        }
      }
    }
  }

  drawSeabed(ctx) {
    px(ctx, 0, SAND_Y, WORLD_W, WORLD_H - SAND_Y, '#c9a46d');
    px(ctx, 0, SAND_Y, WORLD_W, 4, '#e0bf89');
    px(ctx, 0, SAND_Y + 14, WORLD_W, WORLD_H - SAND_Y - 14, '#b38c56');
    for (const p of this.pebbles) {
      px(ctx, p.x, p.y, p.w, p.h, p.color);
    }
  }

  drawTankFrame(ctx, t) {
    // Cozy framed glass aquarium tank — wood/iron hood, glass walls, corner bevels & stand rim
    px(ctx, 0, 0, WORLD_W, 18, '#1b1626');
    px(ctx, 4, 2, WORLD_W - 8, 12, '#2a2238');
    px(ctx, 4, 13, WORLD_W - 8, 3, '#3f3454');
    // Overhead aquarium LED light bar (matches selected Aquarium LED lighting mode!)
    const ledCol = this.data.lighting === 'warm'
      ? '#ffbe55'
      : this.data.lighting === 'deep'
        ? '#7a6bff'
        : this.data.lighting === 'sakura'
          ? '#ff94c8'
          : (this.theme === 'night' ? '#5ce1e6' : this.theme === 'sunset' ? '#ffbe55' : '#ffffff');
    px(ctx, 56, 15, WORLD_W - 112, 2, ledCol);
    // Thick glass tank vertical side walls & silicone glass edge highlights
    px(ctx, 0, 0, 12, WORLD_H, '#161221');
    px(ctx, WORLD_W - 12, 0, 12, WORLD_H, '#161221');
    px(ctx, 10, 18, 2, WORLD_H - 30, '#3a5770');
    px(ctx, WORLD_W - 12, 18, 2, WORLD_H - 30, '#3a5770');
    px(ctx, 12, 18, 1, WORLD_H - 30, 'rgba(168, 249, 255, 0.28)');
    px(ctx, WORLD_W - 13, 18, 1, WORLD_H - 30, 'rgba(168, 249, 255, 0.22)');
    // Wooden aquarium base cabinet rim at bottom
    px(ctx, 0, WORLD_H - 14, WORLD_W, 14, '#161221');
    px(ctx, 6, WORLD_H - 12, WORLD_W - 12, 10, '#4f3320');
    px(ctx, 6, WORLD_H - 12, WORLD_W - 12, 2, '#734d33');
    px(ctx, 12, WORLD_H - 14, WORLD_W - 24, 1, 'rgba(168, 249, 255, 0.3)');
    // Subtle diagonal glass reflections on the front pane
    ctx.save();
    ctx.fillStyle = 'rgba(200, 248, 255, 0.045)';
    ctx.beginPath();
    ctx.moveTo(22, WATER_TOP + 2);
    ctx.lineTo(44, WATER_TOP + 2);
    ctx.lineTo(28, SAND_Y - 6);
    ctx.lineTo(16, SAND_Y - 6);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(WORLD_W - 56, WATER_TOP + 6);
    ctx.lineTo(WORLD_W - 44, WATER_TOP + 6);
    ctx.lineTo(WORLD_W - 60, SAND_Y - 14);
    ctx.lineTo(WORLD_W - 68, SAND_Y - 14);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    if (Math.sin(t) > 0.85) {
      px(ctx, 18, WATER_TOP + 20, 2, 10, 'rgba(255,255,255,0.16)');
    }
  }

  drawFishSprite(ctx, f, sw, t) {
    const stage = getGrowthStage(f.xp);
    const tailWag = Math.round(Math.sin(t * 10 + sw.phase) * 1.4);
    const isSel = f.id === this.selectedFishId || f.id === this.hoveredFishId;

    const isAgyMascot = f.species === 'clawd_crab' && this.provider === 'agy';
    const spriteKey = isAgyMascot
      ? 'aq_agy_mascot'
      : (f.species === 'pufferfish' && sw.puffTimer > 0)
        ? 'aq_pufferfish_puffed'
        : `aq_${f.species}`;
    const sprite = getAsset(spriteKey);

    if (sprite) {
      const w = sprite.width;
      const h = sprite.height;
      const isJelly = f.species === 'jellyfish';
      const isCrab = f.species === 'clawd_crab' && !isAgyMascot;
      const isWalker = f.species === 'crayfish' || f.species === 'shrimp';
      const isSeahorse = f.species === 'seahorse';

      ctx.save();
      ctx.imageSmoothingEnabled = false;
      const drawY = (isCrab || isWalker)
        ? Math.round(SAND_Y - h * stage.scale * 0.44)
        : isAgyMascot
          ? Math.round(SAND_Y - 22 + Math.sin(t * 2.6 + sw.phase) * 4)
          : Math.round(sw.y);
      ctx.translate(Math.round(sw.x), drawY);

      const isDeepGlow = this.data.lighting === 'deep';
      if ((isJelly && (this.theme === 'night' || isDeepGlow)) || (isDeepGlow && (f.species === 'neon_tetra' || f.species === 'crayfish' || isAgyMascot))) {
        const glowCol = isJelly
          ? 'rgba(176, 148, 255, 0.42)'
          : f.species === 'crayfish'
            ? 'rgba(72, 165, 255, 0.34)'
            : 'rgba(92, 235, 255, 0.36)';
        const grad = ctx.createRadialGradient(0, -2, 2, 0, -2, 24 * stage.scale);
        grad.addColorStop(0, glowCol);
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(-26, -26, 52, 52);
      }

      const flipX = (isJelly || isCrab) ? 1 : sw.facing;
      let sx = stage.scale;
      let sy = stage.scale;
      let rot = 0;

      if (isJelly) {
        const pulse = Math.sin(t * 3.4 + sw.phase);
        sx *= (1 + pulse * 0.08);
        sy *= (1 - pulse * 0.08);
      } else if (isCrab || isWalker) {
        rot = Math.sin(t * 9 + sw.phase) * (isCrab ? 0.07 : 0.045);
      } else if (isSeahorse) {
        rot = Math.sin(t * 3 + sw.phase) * 0.06;
      } else {
        // Organic swim wiggle & gentle pitch toward vertical velocity
        const swim = Math.sin(t * 9 + sw.phase);
        sx *= (1 + swim * 0.04);
        sy *= (1 - swim * 0.03);
        rot = Math.max(-0.22, Math.min(0.22, (sw.vy || 0) * 0.008));
      }

      ctx.scale(flipX * sx, sy);
      if (rot) ctx.rotate(rot);

      if (isSel) {
        ctx.strokeStyle = f.id === this.selectedFishId ? '#ffbe55' : '#5ce1e6';
        ctx.lineWidth = 1;
        ctx.strokeRect(-w / 2 - 2, -h / 2 - 2, w + 4, h + 4);
      }

      ctx.drawImage(sprite, Math.round(-w / 2), Math.round(-h / 2));
      ctx.restore();
      return;
    }

    ctx.save();
    ctx.translate(Math.round(sw.x), Math.round(sw.y));
    ctx.scale(sw.facing * stage.scale, stage.scale);

    // Highlight ring on select/hover
    if (isSel) {
      ctx.strokeStyle = f.id === this.selectedFishId ? '#ffbe55' : '#5ce1e6';
      ctx.lineWidth = 1;
      ctx.strokeRect(-11, -9, 22, 18);
    }

    switch (f.species) {
      case 'clownfish': {
        // Tail
        px(ctx, -10, -3 + tailWag, 4, 6, '#ff7a2f');
        // Body
        px(ctx, -6, -5, 13, 10, OUT);
        px(ctx, -5, -4, 11, 8, '#ff7a2f');
        // White clownfish stripes
        px(ctx, -2, -4, 2, 8, '#ffffff');
        px(ctx, 2, -4, 2, 8, '#ffffff');
        // Top fin
        px(ctx, -2, -6, 5, 2, '#ff9d57');
        // Eye
        px(ctx, 4, -2, 2, 2, '#171324');
        px(ctx, 5, -2, 1, 1, '#ffffff');
        break;
      }

      case 'neon_tetra': {
        px(ctx, -9, -2 + tailWag, 4, 4, '#ff4769');
        px(ctx, -5, -3, 11, 6, OUT);
        px(ctx, -4, -2, 9, 4, '#243a73');
        // Glowing neon cyan stripe + ruby tail stripe
        px(ctx, -3, -2, 8, 2, '#45f0ff');
        px(ctx, -4, 0, 5, 2, '#ff4769');
        px(ctx, 3, -1, 1, 1, '#171324');
        break;
      }

      case 'goldfish': {
        // Flowing double fan tail
        px(ctx, -12, -5 + tailWag, 6, 4, '#ffbe3b');
        px(ctx, -12, 1 - tailWag, 6, 4, '#ff8c24');
        px(ctx, -6, -5, 13, 10, OUT);
        px(ctx, -5, -4, 11, 8, '#ffbe3b');
        px(ctx, -4, -4, 9, 2, '#fff0a6');
        px(ctx, -2, -7, 5, 2, '#ff9d2e');
        px(ctx, 4, -2, 2, 2, '#171324');
        px(ctx, 5, -2, 1, 1, '#ffffff');
        break;
      }

      case 'pufferfish': {
        const puffed = sw.puffTimer > 0;
        if (puffed) {
          // Big round spiky ball!
          px(ctx, -8, -8, 16, 16, OUT);
          px(ctx, -7, -7, 14, 14, '#f0c954');
          px(ctx, -6, 1, 12, 6, '#fff2cc');
          // Spikes all around!
          px(ctx, -10, -2, 2, 2, '#fff2cc');
          px(ctx, 8, -2, 2, 2, '#fff2cc');
          px(ctx, -1, -10, 2, 2, '#fff2cc');
          px(ctx, -1, 8, 2, 2, '#fff2cc');
          px(ctx, 3, -3, 2, 2, '#171324');
        } else {
          px(ctx, -9, -2 + tailWag, 3, 4, '#d9ab38');
          px(ctx, -6, -5, 12, 10, OUT);
          px(ctx, -5, -4, 10, 8, '#f0c954');
          px(ctx, -4, 0, 8, 4, '#fff2cc');
          px(ctx, -2, -2, 2, 1, '#a87d28');
          px(ctx, 3, -2, 2, 2, '#171324');
          px(ctx, 4, -2, 1, 1, '#ffffff');
        }
        break;
      }

      case 'betta': {
        // Luxurious flowing silk fins!
        px(ctx, -13, -6 + tailWag, 7, 12, '#ff6b9d');
        px(ctx, -11, -4 + tailWag, 5, 8, '#b388ff');
        px(ctx, -4, -8, 8, 4, '#9c5ce6');
        px(ctx, -4, 4, 7, 4, '#5ce1e6');
        px(ctx, -6, -4, 13, 8, OUT);
        px(ctx, -5, -3, 11, 6, '#8446d6');
        px(ctx, 4, -1, 2, 2, '#171324');
        px(ctx, 5, -1, 1, 1, '#ffffff');
        break;
      }

      case 'turtle': {
        const flip = Math.round(Math.sin(t * 5 + sw.phase) * 2);
        // Flippers
        px(ctx, 2, 3 + flip, 5, 3, '#72c97c');
        px(ctx, -7, 3 - flip, 4, 2, '#72c97c');
        // Shell
        px(ctx, -8, -6, 15, 10, OUT);
        px(ctx, -7, -5, 13, 8, '#368a51');
        px(ctx, -5, -4, 9, 4, '#54b872');
        px(ctx, -3, -3, 2, 2, '#225c35');
        px(ctx, 1, -3, 2, 2, '#225c35');
        // Head
        px(ctx, 6, -3, 6, 5, OUT);
        px(ctx, 7, -2, 4, 3, '#8be08f');
        px(ctx, 9, -2, 1, 1, '#171324');
        break;
      }

      case 'jellyfish': {
        const pulse = Math.round(Math.sin(t * 3.5 + sw.phase) * 1.5);
        // Translucent glowing bell
        px(ctx, -6, -7 + pulse, 12, 7, 'rgba(184, 156, 255, 0.85)');
        px(ctx, -4, -9 + pulse, 8, 2, 'rgba(255, 153, 214, 0.9)');
        px(ctx, -3, -6 + pulse, 6, 2, 'rgba(255, 255, 255, 0.55)');
        // Flowing tentacles
        for (let i = -4; i <= 4; i += 3) {
          const swT = Math.round(Math.sin(t * 4 + i + sw.phase) * 1.5);
          px(ctx, i + swT, 0 + pulse, 1, 8, '#7ef2ff');
          px(ctx, i - swT, 5 + pulse, 1, 4, '#ff99d6');
        }
        break;
      }

      case 'clawd_crab': {
        // Legendary Claude Crab walking along the sand!
        const walk = Math.floor(t * 6 + sw.phase) % 2;
        px(ctx, -7, -8, 14, 8, OUT);
        px(ctx, -6, -7, 12, 6, '#d97757');
        px(ctx, -6, -7, 12, 1, '#f09373');
        // Waving claws!
        px(ctx, -9, -6 - walk, 3, 3, '#d97757');
        px(ctx, 6, -6 + walk, 3, 3, '#d97757');
        // Classic vertical eyes
        px(ctx, -3, -5, 1, 2, '#171324');
        px(ctx, 2, -5, 1, 2, '#171324');
        // 4 little walking legs
        px(ctx, -5, 0 + walk, 1, 2, '#d97757');
        px(ctx, -2, 0 - walk, 1, 2, '#d97757');
        px(ctx, 1, 0 + walk, 1, 2, '#d97757');
        px(ctx, 4, 0 - walk, 1, 2, '#d97757');
        break;
      }
    }

    ctx.restore();
  }

  drawHiDpiOverlays(ctx, dt) {
    const s = this.scale;
    ctx.textBaseline = 'middle';

    // Top-left crisp Aquarium Banner & Hint (with custom pixel coin icon)
    const hintFont = Math.max(10, Math.round(4.8 * s));
    ctx.font = `700 ${hintFont}px Consolas, "Courier New", monospace`;
    const reefTitle = this.provider === 'agy'
      ? 'AGY TANK'
      : this.provider === 'opencode' ? 'OPENCODE TANK' : 'CLAUDE TANK';
    const cleanPct = Math.round(this.data.cleanliness ?? 100);
    const toolHints = {
      feed: 'CLICK WATER TO FEED',
      play: 'MOVE WAND TO PLAY',
      scrub: 'DRAG TO SCRUB ALGAE',
      tap: 'TAP GLASS FOR RIPPLES',
    };
    const leftPart = `${reefTitle} · ${this.data.fish.length} FISH · ${cleanPct}% CLEAN · `;
    const rightPart = `${this.data.coins} · ${toolHints[this.tool] || toolHints.feed}`;
    const coinSz = Math.max(8, Math.round(hintFont * 0.85));
    const bx = Math.round(14 * s);
    const by = Math.round(18 * s);
    const bh = hintFont + 6;
    const leftW = Math.ceil(ctx.measureText(leftPart).width);
    const rightW = Math.ceil(ctx.measureText(rightPart).width);
    const bw = leftW + coinSz + 5 + rightW + 14;
    ctx.fillStyle = 'rgba(13, 18, 34, 0.82)';
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = '#5ce1e6';
    const midY = Math.round(by + bh / 2) + 0.5;
    ctx.fillText(leftPart, bx + 7, midY);
    this.drawMiniPixelIcon(ctx, 'coin', bx + 7 + leftW, Math.round(by + (bh - coinSz) / 2), coinSz);
    ctx.fillStyle = '#ffdf5e';
    ctx.fillText(rightPart, bx + 7 + leftW + coinSz + 4, midY);

    // Nameplate for hovered or selected fish (or hungry fish)
    const nameFont = Math.max(10, Math.round(5.2 * s));
    ctx.font = `700 ${nameFont}px Consolas, "Courier New", monospace`;
    for (const f of this.data.fish) {
      const sw = this.swimmers.get(f.id);
      if (!sw) continue;
      const emph = f.id === this.selectedFishId || f.id === this.hoveredFishId;
      if (!emph && (f.hunger ?? 80) > 35) continue;

      const stage = getGrowthStage(f.xp);
      const dispName = getDisplayFishName(f, this.provider);
      const text = emph ? `${dispName} · ${stage.label}` : `${dispName} (hungry!)`;
      const w = Math.ceil(ctx.measureText(text).width) + 12;
      const h = nameFont + 6;
      const cx = Math.round(sw.x * s);
      const nx = Math.max(8, Math.min(this.cssW - w - 8, Math.round(cx - w / 2)));
      const ny = Math.max(24, Math.round((sw.y - 16) * s) - h);

      ctx.fillStyle = '#0d0b14';
      ctx.fillRect(nx - 1, ny - 1, w + 2, h + 2);
      ctx.fillStyle = emph ? '#ffbe55' : '#5c141d';
      ctx.fillRect(nx, ny, w, h);
      ctx.fillStyle = emph ? '#14121f' : '#ffb8bd';
      ctx.fillText(text, nx + 6, Math.round(ny + h / 2) + 0.5);
    }

    // Floating particles
    const pFont = Math.max(11, Math.round(6 * s));
    ctx.font = `700 ${pFont}px Consolas, "Courier New", monospace`;
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.y += p.vy * dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      const pxX = Math.round(p.x * s);
      const pxY = Math.round(p.y * s);
      let textW = 0;
      if (p.text) {
        ctx.fillStyle = '#0d0b14';
        ctx.fillText(p.text, pxX + 1, pxY + 1);
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, pxX, pxY);
        textW = Math.ceil(ctx.measureText(p.text).width) + 4;
      }
      if (p.icon) {
        const iSz = Math.max(8, Math.round(pFont * 0.85));
        this.drawMiniPixelIcon(ctx, p.icon, pxX + textW, Math.round(pxY - iSz / 2), iSz);
      }
      ctx.globalAlpha = 1;
    }
  }

  drawMiniPixelIcon(ctx, kind, x, y, size) {
    const u = Math.max(1, Math.round(size / 8));
    if (kind === 'coin') {
      ctx.fillStyle = '#171324';
      ctx.fillRect(x + u, y, 6 * u, 8 * u);
      ctx.fillRect(x, y + u, 8 * u, 6 * u);
      ctx.fillStyle = '#ffbe3b';
      ctx.fillRect(x + u, y + u, 6 * u, 6 * u);
      ctx.fillStyle = '#fff5b8';
      ctx.fillRect(x + 2 * u, y + 2 * u, 3 * u, 2 * u);
      ctx.fillStyle = '#d9841e';
      ctx.fillRect(x + 4 * u, y + 4 * u, 2 * u, 2 * u);
    } else if (kind === 'heart') {
      ctx.fillStyle = '#171324';
      ctx.fillRect(x + u, y, 2 * u, 2 * u);
      ctx.fillRect(x + 5 * u, y, 2 * u, 2 * u);
      ctx.fillRect(x, y + u, 8 * u, 3 * u);
      ctx.fillRect(x + u, y + 4 * u, 6 * u, 2 * u);
      ctx.fillRect(x + 2 * u, y + 6 * u, 4 * u, u);
      ctx.fillRect(x + 3 * u, y + 7 * u, 2 * u, u);
      ctx.fillStyle = '#ff5978';
      ctx.fillRect(x + u, y + u, 2 * u, 3 * u);
      ctx.fillRect(x + 5 * u, y + u, 2 * u, 3 * u);
      ctx.fillRect(x + 2 * u, y + 2 * u, 4 * u, 3 * u);
      ctx.fillRect(x + 3 * u, y + 5 * u, 2 * u, 2 * u);
      ctx.fillStyle = '#ffc2cf';
      ctx.fillRect(x + 2 * u, y + u, u, u);
    }
  }
}
