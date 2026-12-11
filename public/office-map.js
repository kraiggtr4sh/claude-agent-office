// C:\Users\lamng\claude-agent-office\public\office-map.js
// JavaScript (ESM) / office-map.js / Browser / claude-agent-office
// 6-Wing Role-Based Indie Pixel Office Map & A* Pathfinding
// Logical grid: 36 x 22 tiles @ 16px = 576 x 352 pixel world (expanded Cafe & Retro Arcade Lounge!)

import {
  WING1_STEINS_GATE,
  WING1_NORMAL_OFFICE,
  steinsGatePlugin,
} from './plugins/steins-gate-plugin.js';
import {
  BAR_EXTRA_COLS,
  BAR_WING_CONFIG,
  femmeBarPlugin,
} from './plugins/femme-bar-plugin.js';

export const TILE = 16;
export const COLS = 36;
export const ROWS = 22;
export const WORLD_W = COLS * TILE; // 576 (base office & aquarium width)
export const WORLD_H = ROWS * TILE; // 352

let activeCols = COLS;
let activeRows = ROWS;

export function getMapBounds() {
  return {
    cols: activeCols,
    rows: activeRows,
    worldW: activeCols * TILE,
    worldH: activeRows * TILE,
  };
}

// Base rooms (Wing 1 is swapped by Steins;Gate plugin; Wing 7 Bar is appended by Femme Bar plugin)
const BASE_ROOMS = [
  { id: 'architect', label: 'FUTURE GADGET LAB', accent: '#ff944d', x: 1,  y: 3,  w: 12, h: 7, floor: 'sg_lab' },
  { id: 'research',  label: 'LIBRARY NOOK',      accent: '#7bd389', x: 14, y: 3,  w: 8,  h: 7, floor: 'sage' },
  { id: 'devops',    label: 'BUILD BENCH',       accent: '#ff9b5e', x: 23, y: 3,  w: 12, h: 7, floor: 'slate' },
  { id: 'coding',    label: 'INDIE STUDIO',      accent: '#8ee6a8', x: 1,  y: 12, w: 10, h: 9, floor: 'cyber' },
  { id: 'qa',        label: 'PLAYTEST LAB',      accent: '#f28599', x: 12, y: 12, w: 7,  h: 9, floor: 'lab' },
  { id: 'foyer',     label: 'ENTRANCE',          accent: '#cbb5a3', x: 20, y: 12, w: 2,  h: 9, floor: 'corridor' },
  { id: 'lounge',    label: 'CAFE & ARCADE',     accent: '#e8b074', x: 23, y: 12, w: 12, h: 9, floor: 'lounge' },
];

export const ROOMS = [];

// Base interior partition wall segments (Bar divider walls appended when Femme Bar plugin is ON)
const BASE_PARTITION_WALLS = [
  // Top-row vertical walls separating Future Gadget Lab | Library Nook | Build Bench
  { x: 13, y: 3, w: 1, h: 7, orient: 'v' },
  { x: 22, y: 3, w: 1, h: 7, orient: 'v' },

  // Horizontal north corridor wall (y = 10) with 3-tile doorways into each top wing
  { x: 1,  y: 10, w: 5, h: 1, orient: 'h' },  // Future Gadget Lab south-left (doorway: 6..8)
  { x: 9,  y: 10, w: 7, h: 1, orient: 'h' },  // Lab south-right + Library south-left (doorway: 16..18)
  { x: 19, y: 10, w: 6, h: 1, orient: 'h' },  // Library south-right + Build Bench south-left (doorway: 25..27)
  { x: 28, y: 10, w: 7, h: 1, orient: 'h' },  // Build Bench south-right (to x=34)

  // Bottom-row vertical walls separating Coding | QA | Foyer | Cafe & Arcade Lounge
  { x: 11, y: 12, w: 1, h: 9, orient: 'v' },
  { x: 19, y: 12, w: 1, h: 9, orient: 'v' },
  { x: 22, y: 12, w: 1, h: 3, orient: 'v' },  // Foyer/Lounge upper wall (wide open doorway y=15..17)
  { x: 22, y: 18, w: 1, h: 3, orient: 'v' },  // Foyer/Lounge lower wall

  // Horizontal south corridor glass dividers (y = 12) with wide doorways
  { x: 1,  y: 12, w: 3, h: 1, orient: 'h' },  // Coding north-left (doorway: 4..6)
  { x: 7,  y: 12, w: 4, h: 1, orient: 'h' },  // Coding north-right
  { x: 12, y: 12, w: 2, h: 1, orient: 'h' },  // QA north-left (doorway: 14..16)
  { x: 17, y: 12, w: 2, h: 1, orient: 'h' },  // QA north-right
  { x: 23, y: 12, w: 4, h: 1, orient: 'h' },  // Lounge north-left behind coffee bar (doorway: 27..28)
  { x: 29, y: 12, w: 6, h: 1, orient: 'h' },  // Lounge north-right behind Retro Game Arcade bank
];

export const PARTITION_WALLS = [];

// Interactive room doors positioned cleanly inside every partition doorway & lobby entrance
const BASE_DOORS = [
  { id: 'door-architect', room: 'architect', x: 6,  y: 10, w: 3, h: 1, orient: 'h', style: 'lab',      label: 'FUTURE GADGET LAB', accent: '#ff944d' },
  { id: 'door-research',  room: 'research',  x: 16, y: 10, w: 3, h: 1, orient: 'h', style: 'wood',     label: 'LIBRARY NOOK',      accent: '#7bd389' },
  { id: 'door-devops',    room: 'devops',    x: 25, y: 10, w: 3, h: 1, orient: 'h', style: 'tech',     label: 'BUILD BENCH',       accent: '#ff9b5e' },
  { id: 'door-coding',    room: 'coding',    x: 4,  y: 12, w: 3, h: 1, orient: 'h', style: 'glass',    label: 'INDIE STUDIO',      accent: '#8ee6a8' },
  { id: 'door-qa',        room: 'qa',        x: 14, y: 12, w: 3, h: 1, orient: 'h', style: 'tech',     label: 'PLAYTEST LAB',      accent: '#f28599' },
  { id: 'door-lounge-n',  room: 'lounge',    x: 27, y: 12, w: 2, h: 1, orient: 'h', style: 'cafe',     label: 'CAFE & ARCADE',     accent: '#e8b074' },
  { id: 'door-lounge-w',  room: 'lounge',    x: 22, y: 15, w: 1, h: 3, orient: 'v', style: 'cafe',     label: 'CAFE LOUNGE',       accent: '#e8b074' },
  { id: 'door-entrance',  room: 'foyer',     x: 20, y: 21, w: 2, h: 1, orient: 'h', style: 'entrance', label: 'MAIN ENTRANCE',     accent: '#5ce1e6' },
];

const BAR_DOOR = {
  id: 'door-reflux-bar',
  room: 'reflux_bar',
  x: 35,
  y: 11,
  w: 1,
  h: 1,
  orient: 'v',
  style: 'bar',
  label: "FEMME SOULE'S BAR",
  accent: '#ff6ec7',
};

export const DOORS = [];

const BASE_DESKS = [
  { id: 'explore-0', role: 'explore',  room: 'research',  x: 16, y: 6,  chair: { x: 17, y: 8  }, facing: 'up', deskType: 'research_desk' },
  { id: 'devops-0',  role: 'devops',   room: 'devops',    x: 25, y: 6,  chair: { x: 26, y: 8  }, facing: 'up', deskType: 'ops_console' },
  { id: 'coder-0',   role: 'coder',    room: 'coding',    x: 2,  y: 14, chair: { x: 3,  y: 16 }, facing: 'up', deskType: 'coding_desk' },
  { id: 'coder-1',   role: 'coder',    room: 'coding',    x: 7,  y: 14, chair: { x: 8,  y: 16 }, facing: 'up', deskType: 'coding_desk' },
  { id: 'qa-0',      role: 'reviewer', room: 'qa',        x: 13, y: 14, chair: { x: 14, y: 16 }, facing: 'up', deskType: 'qa_bench' },
];

export const ZONES = {
  door: { x: 20, y: 20 },

  // Role-specific workstations (Wing 1 desks are swapped dynamically by applyOfficeMapMode)
  desks: [],

  // Wing 1 & Wing 7 Bar interactive spots (swapped dynamically by applyOfficeMapMode)
  architectSpots: [],
  labSofaSpots: [],
  okabeSpots: [],
  daruSpots: [],
  femmeSpots: [],
  barSpots: [],

  researchSpots: [
    { x: 15, y: 5, facing: 'up' },    // Left archive bookshelf
    { x: 19, y: 5, facing: 'up' },    // Right archive bookshelf
    { x: 17, y: 4, facing: 'up' },    // Clue corkboard
    { x: 19, y: 8, facing: 'right' }, // Filing cabinet
  ],

  devopsSpots: [
    { x: 24, y: 5, facing: 'up' },    // Server rack 1
    { x: 27, y: 5, facing: 'up' },    // Server rack 2
    { x: 30, y: 5, facing: 'up' },    // Server rack 3
    { x: 32, y: 5, facing: 'right' }, // Right server rack
    { x: 32, y: 8, facing: 'right' }, // Patch / UPS rack
  ],

  qaSpots: [
    { x: 16, y: 16, facing: 'right' }, // Multi-device testing rack
    { x: 17, y: 17, facing: 'up' },    // Device rack inspection
    { x: 13, y: 18, facing: 'up' },
  ],

  // Expanded Cafe & Retro Game Arcade Lounge spots!
  loungeSpots: [
    { x: 24, y: 15, facing: 'up',    activity: 'coffee' },
    { x: 26, y: 15, facing: 'up',    activity: 'coffee' },
    { x: 24, y: 18, facing: 'down',  activity: 'sofa' },
    { x: 26, y: 18, facing: 'down',  activity: 'sofa' },
    { x: 29, y: 15, facing: 'up',    activity: 'arcade' },   // Playing Pokémon Claude Red!
    { x: 31, y: 15, facing: 'up',    activity: 'arcade' },   // Playing Star Blaster!
    { x: 33, y: 15, facing: 'up',    activity: 'arcade' },   // Playing Neon Snake!
    { x: 32, y: 19, facing: 'up',    activity: 'aquarium' }, // Watching Fish Tank
    { x: 30, y: 18, facing: 'right', activity: 'aquarium' },
    { x: 28, y: 18, facing: 'left',  activity: 'chat' },
    { x: 23, y: 16, facing: 'right', activity: 'chat' },
  ],
};

// Base furniture for Wings 2..6 (Wing 1 furniture is swapped dynamically by applyOfficeMapMode)
const BASE_FURNITURE = [
  // === WING 2: EXPLORE / RESEARCH LAB (x=14..21, y=3..9) ===
  { type: 'corkboard',        x: 15, y: 1, w: 5, h: 2, solid: false, wallMounted: true },
  { type: 'bookshelf',        x: 14, y: 3, w: 2, h: 2, solid: true },
  { type: 'bookshelf',        x: 20, y: 3, w: 2, h: 2, solid: true },
  { type: 'filing_cabinet',   x: 20, y: 7, w: 2, h: 2, solid: true },

  // === WING 3: DEVOPS / SERVER BUNKER (x=23..34, y=3..9) ===
  { type: 'telemetry_wall',   x: 26, y: 1, w: 5, h: 2, solid: false, wallMounted: true },
  { type: 'server_rack',      x: 23, y: 3, w: 2, h: 2, solid: true },
  { type: 'server_rack',      x: 26, y: 3, w: 2, h: 2, solid: true },
  { type: 'server_rack',      x: 29, y: 3, w: 2, h: 2, solid: true },
  { type: 'server_rack',      x: 33, y: 4, w: 2, h: 2, solid: true },
  { type: 'ups_rack',         x: 33, y: 7, w: 2, h: 2, solid: true },

  // === WING 4: CODING STUDIO (x=1..10, y=12..20) ===
  { type: 'mini_fridge',     x: 1,  y: 13, w: 1, h: 2, solid: true },
  { type: 'neon_sign',       x: 5,  y: 12, w: 2, h: 1, solid: false, wallMounted: true },
  { type: 'plant',           x: 10, y: 19, w: 1, h: 2, solid: true },

  // === WING 5: QA & REVIEW LAB (x=12..18, y=12..20) ===
  { type: 'device_rack',     x: 17, y: 14, w: 2, h: 2, solid: true },
  { type: 'bug_board',       x: 12, y: 19, w: 1, h: 2, solid: true },

  // === WING 6: EXPANDED CAFE & RETRO GAME ARCADE LOUNGE (x=23..34, y=12..20) ===
  { type: 'arcade_neon',     x: 30, y: 12, w: 4, h: 1, solid: false, wallMounted: true },
  { type: 'coffee_bar',      x: 23, y: 13, w: 4, h: 2, solid: true },
  { type: 'arcade',          id: 'arcade-pokemon', gameId: 'pokemon', label: 'POKÉMON RED',  x: 29, y: 13, w: 2, h: 2, solid: true, interactive: true, cabinetStyle: 'pokemon' },
  { type: 'arcade',          id: 'arcade-blaster', gameId: 'blaster', label: 'STAR BLASTER', x: 31, y: 13, w: 2, h: 2, solid: true, interactive: true, cabinetStyle: 'blaster' },
  { type: 'arcade',          id: 'arcade-snake',   gameId: 'snake',   label: 'NEON SNAKE',   x: 33, y: 13, w: 2, h: 2, solid: true, interactive: true, cabinetStyle: 'snake' },
  { type: 'sofa',            x: 24, y: 17, w: 3, h: 2, solid: false },
  { type: 'fish_tank',       x: 31, y: 17, w: 3, h: 2, solid: true, interactive: true },
  { type: 'plant',           x: 23, y: 19, w: 1, h: 2, solid: true },
  { type: 'plant',           x: 34, y: 19, w: 1, h: 2, solid: true },
];

// Exported live furniture array (mutated in-place when toggling Steins;Gate plugin)
export const FURNITURE = [];

export function createCollisionGrid() {
  const grid = Array.from({ length: activeRows }, () => Array(activeCols).fill(false));

  // Perimeter walls: top rows 0..2, bottom row activeRows-1 (except foyer door 20..21), left 0, right activeCols-1
  for (let y = 0; y < activeRows; y++) {
    for (let x = 0; x < activeCols; x++) {
      if (y < 3 || y === activeRows - 1 || x === 0 || x === activeCols - 1) {
        grid[y][x] = true;
      }
    }
  }
  grid[activeRows - 1][20] = false;
  grid[activeRows - 1][21] = false;

  // Interior partition walls
  for (const wall of PARTITION_WALLS) {
    for (let dy = 0; dy < wall.h; dy++) {
      for (let dx = 0; dx < wall.w; dx++) {
        const gx = wall.x + dx;
        const gy = wall.y + dy;
        if (gy >= 0 && gy < activeRows && gx >= 0 && gx < activeCols) {
          grid[gy][gx] = true;
        }
      }
    }
  }

  // Solid furniture footprints
  for (const item of FURNITURE) {
    if (!item.solid) continue;
    for (let dy = 0; dy < item.h; dy++) {
      for (let dx = 0; dx < item.w; dx++) {
        const gx = item.x + dx;
        const gy = item.y + dy;
        if (gy >= 0 && gy < activeRows && gx >= 0 && gx < activeCols) {
          grid[gy][gx] = true;
        }
      }
    }
  }

  // Guarantee all chair tiles & activity spots remain walkable
  for (const d of ZONES.desks) grid[d.chair.y][d.chair.x] = false;
  for (const s of [
    ...ZONES.architectSpots,
    ...ZONES.labSofaSpots,
    ...ZONES.okabeSpots,
    ...ZONES.daruSpots,
    ...ZONES.femmeSpots,
    ...ZONES.barSpots,
    ...ZONES.researchSpots,
    ...ZONES.devopsSpots,
    ...ZONES.qaSpots,
    ...ZONES.loungeSpots,
  ]) {
    if (s.y >= 0 && s.y < activeRows && s.x >= 0 && s.x < activeCols) {
      grid[s.y][s.x] = false;
    }
  }

  return grid;
}

let COLLISION = [];

export function applyOfficeMapMode(steinsGateOn = steinsGatePlugin.isEnabled(), femmeBarOn = femmeBarPlugin.isEnabled()) {
  const cfg = steinsGateOn ? WING1_STEINS_GATE : WING1_NORMAL_OFFICE;

  activeCols = femmeBarOn ? COLS + BAR_EXTRA_COLS : COLS;
  activeRows = ROWS;

  // Rebuild ROOMS in-place (Wing 1 + Wings 2..6 + optional Wing 7 Femme Soule's Bar)
  const nextRooms = BASE_ROOMS.map((r, i) => (i === 0 ? { ...cfg.room } : { ...r }));
  if (femmeBarOn) nextRooms.push({ ...BAR_WING_CONFIG.room });
  ROOMS.splice(0, ROOMS.length, ...nextRooms);

  // Rebuild PARTITION_WALLS in-place
  const nextWalls = BASE_PARTITION_WALLS.map((w) => ({ ...w }));
  if (femmeBarOn) nextWalls.push(...BAR_WING_CONFIG.partitionWalls.map((w) => ({ ...w })));
  PARTITION_WALLS.splice(0, PARTITION_WALLS.length, ...nextWalls);

  // Rebuild animated DOORS in-place (Wing 1 adapts to S;G / Normal Office; Bar door toggles with Bar plugin)
  const nextDoors = BASE_DOORS.map((d) => {
    if (d.id === 'door-architect') {
      return {
        ...d,
        style: steinsGateOn ? 'lab' : 'wood',
        label: steinsGateOn ? 'FUTURE GADGET LAB' : 'ARCHITECT SUITE',
        accent: steinsGateOn ? '#ff944d' : '#ffbd59',
      };
    }
    return { ...d };
  });
  if (femmeBarOn) nextDoors.push({ ...BAR_DOOR });
  DOORS.splice(0, DOORS.length, ...nextDoors);

  // Swap Wing 1 & Wing 7 desks and activity spots in-place
  ZONES.desks.splice(0, ZONES.desks.length, ...cfg.desks.map((d) => ({ ...d, chair: { ...d.chair } })), ...BASE_DESKS);
  ZONES.architectSpots.splice(0, ZONES.architectSpots.length, ...cfg.architectSpots.map((s) => ({ ...s })));
  ZONES.labSofaSpots.splice(0, ZONES.labSofaSpots.length, ...cfg.labSofaSpots.map((s) => ({ ...s })));
  ZONES.okabeSpots.splice(0, ZONES.okabeSpots.length, ...cfg.okabeSpots.map((s) => ({ ...s })));
  ZONES.daruSpots.splice(0, ZONES.daruSpots.length, ...cfg.daruSpots.map((s) => ({ ...s })));
  ZONES.femmeSpots.splice(0, ZONES.femmeSpots.length, ...(femmeBarOn ? BAR_WING_CONFIG.femmeSpots.map((s) => ({ ...s })) : []));
  ZONES.barSpots.splice(0, ZONES.barSpots.length, ...(femmeBarOn ? BAR_WING_CONFIG.guestBarSpots.map((s) => ({ ...s })) : []));

  // Rebuild live FURNITURE array in-place
  const deskItems = ZONES.desks.map((d) => ({
    type: d.deskType,
    deskId: d.id,
    x: d.x,
    y: d.y,
    w: 3,
    h: 2,
    solid: true,
  }));
  const barItems = femmeBarOn ? BAR_WING_CONFIG.furniture.map((f) => ({ ...f })) : [];
  FURNITURE.splice(0, FURNITURE.length, ...cfg.furniture.map((f) => ({ ...f })), ...BASE_FURNITURE, ...barItems, ...deskItems);

  COLLISION = createCollisionGrid();
}

// Initialize map immediately to match persisted plugin settings
applyOfficeMapMode(steinsGatePlugin.isEnabled(), femmeBarPlugin.isEnabled());

export function isWalkable(tx, ty) {
  if (tx < 0 || tx >= activeCols || ty < 0 || ty >= activeRows) return false;
  return !COLLISION[ty][tx];
}

// Fast A* pathfinding across rooms and through doorways
export function findPath(sx, sy, gx, gy) {
  const startX = Math.max(1, Math.min(activeCols - 2, Math.round(sx)));
  const startY = Math.max(3, Math.min(activeRows - 1, Math.round(sy)));
  let goalX = Math.max(1, Math.min(activeCols - 2, Math.round(gx)));
  let goalY = Math.max(3, Math.min(activeRows - 1, Math.round(gy)));

  if (!isWalkable(goalX, goalY)) {
    const dirs = [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, 1]];
    for (const [dx, dy] of dirs) {
      if (isWalkable(goalX + dx, goalY + dy)) {
        goalX += dx;
        goalY += dy;
        break;
      }
    }
  }

  if (startX === goalX && startY === goalY) return [];

  const key = (x, y) => `${x},${y}`;
  const open = [{ x: startX, y: startY, g: 0, f: Math.abs(goalX - startX) + Math.abs(goalY - startY) }];
  const cameFrom = new Map();
  const gScore = new Map([[key(startX, startY), 0]]);
  const closed = new Set();
  const neighbors = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  while (open.length > 0) {
    open.sort((a, b) => a.f - b.f);
    const cur = open.shift();
    const ck = key(cur.x, cur.y);
    if (cur.x === goalX && cur.y === goalY) {
      const path = [];
      let k = ck;
      while (cameFrom.has(k)) {
        const [px, py] = k.split(',').map(Number);
        path.unshift({ x: px, y: py });
        k = cameFrom.get(k);
      }
      return path;
    }
    closed.add(ck);

    for (const [dx, dy] of neighbors) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      const nk = key(nx, ny);
      if (closed.has(nk)) continue;
      if (!isWalkable(nx, ny) && !(nx === goalX && ny === goalY)) continue;
      const ng = cur.g + 1;
      if (ng < (gScore.get(nk) ?? Infinity)) {
        cameFrom.set(nk, ck);
        gScore.set(nk, ng);
        const h = Math.abs(goalX - nx) + Math.abs(goalY - ny);
        const existing = open.find((n) => n.x === nx && n.y === ny);
        if (existing) {
          existing.g = ng;
          existing.f = ng + h;
        } else {
          open.push({ x: nx, y: ny, g: ng, f: ng + h });
        }
      }
    }
  }
  return [];
}
