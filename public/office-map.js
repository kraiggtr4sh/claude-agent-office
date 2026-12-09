// 6-Wing Role-Based Indie Pixel Office Map & A* Pathfinding
// Logical grid: 36 x 22 tiles @ 16px = 576 x 352 pixel world (expanded Cafe & Retro Arcade Lounge!)

export const TILE = 16;
export const COLS = 36;
export const ROWS = 22;
export const WORLD_W = COLS * TILE; // 576
export const WORLD_H = ROWS * TILE; // 352

// Room bounds (used by renderer for distinct floors, room lighting & wall plaques)
export const ROOMS = [
  { id: 'architect', label: 'FUTURE GADGET LAB', accent: '#ff944d', x: 1,  y: 3,  w: 12, h: 7, floor: 'sg_lab' },
  { id: 'research',  label: 'LIBRARY NOOK',      accent: '#7bd389', x: 14, y: 3,  w: 8,  h: 7, floor: 'sage' },
  { id: 'devops',    label: 'BUILD BENCH',       accent: '#ff9b5e', x: 23, y: 3,  w: 12, h: 7, floor: 'slate' },
  { id: 'coding',    label: 'INDIE STUDIO',      accent: '#8ee6a8', x: 1,  y: 12, w: 10, h: 9, floor: 'cyber' },
  { id: 'qa',        label: 'PLAYTEST LAB',      accent: '#f28599', x: 12, y: 12, w: 7,  h: 9, floor: 'lab' },
  { id: 'foyer',     label: 'ENTRANCE',          accent: '#cbb5a3', x: 20, y: 12, w: 2,  h: 9, floor: 'corridor' },
  { id: 'lounge',    label: 'CAFE & ARCADE',     accent: '#e8b074', x: 23, y: 12, w: 12, h: 9, floor: 'lounge' },
];

// Interior partition wall segments (tile rectangles, solid for collision)
export const PARTITION_WALLS = [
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

export const ZONES = {
  door: { x: 20, y: 20 },

  // Role-specific workstations (every desk belongs to a wing & role)
  desks: [
    { id: 'lead-0',    role: 'lead',     room: 'architect', x: 2,  y: 7,  chair: { x: 3,  y: 9  }, facing: 'up', deskType: 'kurisu_desk' },
    { id: 'daru-0',    role: 'lab_daru', room: 'architect', x: 10, y: 3,  chair: { x: 11, y: 5  }, facing: 'up', deskType: 'daru_desk' },
    { id: 'explore-0', role: 'explore',  room: 'research',  x: 16, y: 6,  chair: { x: 17, y: 8  }, facing: 'up', deskType: 'research_desk' },
    { id: 'devops-0',  role: 'devops',   room: 'devops',    x: 25, y: 6,  chair: { x: 26, y: 8  }, facing: 'up', deskType: 'ops_console' },
    { id: 'coder-0',   role: 'coder',    room: 'coding',    x: 2,  y: 14, chair: { x: 3,  y: 16 }, facing: 'up', deskType: 'coding_desk' },
    { id: 'coder-1',   role: 'coder',    room: 'coding',    x: 7,  y: 14, chair: { x: 8,  y: 16 }, facing: 'up', deskType: 'coding_desk' },
    { id: 'qa-0',      role: 'reviewer', room: 'qa',        x: 13, y: 14, chair: { x: 14, y: 16 }, facing: 'up', deskType: 'qa_bench' },
  ],

  // Future Gadget Lab (Room #001) interactive spots — Kurisu, Okabe & Daru
  architectSpots: [
    { x: 6, y: 6, facing: 'up',   activity: 'phonewave' },  // PhoneWave (Name Subject to Change) workbench
    { x: 7, y: 6, facing: 'up',   activity: 'phonewave' },  // IBN 5100 / PhoneWave controls
    { x: 6, y: 3, facing: 'up',   activity: 'whiteboard' }, // Worldline divergence whiteboard
    { x: 8, y: 3, facing: 'up',   activity: 'whiteboard' }, // SERN / Attractor field diagram
  ],

  labSofaSpots: [
    { x: 2, y: 4, facing: 'down', activity: 'sofa' },       // Iconic orange Future Gadget Lab sofa (Kurisu / Okabe)
    { x: 3, y: 4, facing: 'down', activity: 'sofa' },       // Orange sofa right cushion
  ],

  okabeSpots: [
    { x: 7, y: 6, facing: 'up',    activity: 'phonewave',  detail: 'Testing PhoneWave (temp)' },
    { x: 6, y: 3, facing: 'up',    activity: 'whiteboard', detail: 'Mapping α worldline' },
    { x: 4, y: 3, facing: 'up',    activity: 'window',     detail: 'El Psy Kongroo...' },
    { x: 2, y: 4, facing: 'down',  activity: 'sofa',       detail: 'Dr Pepper break' },
    { x: 2, y: 6, facing: 'up',    activity: 'divergence', detail: 'Checking Divergence Meter' },
    { x: 10, y: 8, facing: 'right', activity: 'shelf',     detail: 'Inspecting Future Gadgets' },
  ],

  daruSpots: [
    { x: 11, y: 5, facing: 'up',    activity: 'hack',      detail: 'Hacking SERN (X68000)' },
    { x: 8,  y: 6, facing: 'up',    activity: 'phonewave', detail: 'Wiring IBN 5100' },
    { x: 10, y: 8, facing: 'right', activity: 'shelf',     detail: 'Grabbing spare parts' },
  ],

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
    { x: 31, y: 15, facing: 'up',    activity: 'arcade' },   // Playing Star Blaster!
    { x: 33, y: 15, facing: 'up',    activity: 'arcade' },   // Playing Neon Snake!
    { x: 32, y: 19, facing: 'up',    activity: 'aquarium' }, // Watching Fish Tank
    { x: 30, y: 18, facing: 'right', activity: 'aquarium' },
    { x: 28, y: 18, facing: 'left',  activity: 'chat' },
    { x: 23, y: 16, facing: 'right', activity: 'chat' },
  ],
};

// All furniture placed per wing (solid = blocks pathfinding)
export const FURNITURE = [
  // === WING 1: STEINS;GATE FUTURE GADGET LABORATORY — ROOM #001 (x=1..12, y=3..9) ===
  { type: 'lab_whiteboard',   x: 5,  y: 1, w: 5, h: 2, solid: false, wallMounted: true },
  { type: 'lab_sofa',         x: 1,  y: 3, w: 3, h: 2, solid: false },
  { type: 'lab_coffee_table', x: 1,  y: 5, w: 3, h: 1, solid: true },
  { type: 'lab_crt_fridge',   x: 1,  y: 7, w: 1, h: 2, solid: true },
  { type: 'phonewave_bench',  x: 6,  y: 4, w: 3, h: 2, solid: true },
  { type: 'lab_shelf',        x: 11, y: 7, w: 2, h: 2, solid: true },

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
  { type: 'arcade',          id: 'arcade-blaster', gameId: 'blaster', label: 'STAR BLASTER', x: 31, y: 13, w: 2, h: 2, solid: true, interactive: true, cabinetStyle: 'blaster' },
  { type: 'arcade',          id: 'arcade-snake',   gameId: 'snake',   label: 'NEON SNAKE',   x: 33, y: 13, w: 2, h: 2, solid: true, interactive: true, cabinetStyle: 'snake' },
  { type: 'sofa',            x: 24, y: 17, w: 3, h: 2, solid: false },
  { type: 'fish_tank',       x: 31, y: 17, w: 3, h: 2, solid: true, interactive: true },
  { type: 'plant',           x: 23, y: 19, w: 1, h: 2, solid: true },
  { type: 'plant',           x: 34, y: 19, w: 1, h: 2, solid: true },

  // === ROLE WORKSTATION DESKS (3x2 tiles each) ===
  ...ZONES.desks.map((d) => ({
    type: d.deskType,
    deskId: d.id,
    x: d.x,
    y: d.y,
    w: 3,
    h: 2,
    solid: true,
  })),
];

export function createCollisionGrid() {
  const grid = Array.from({ length: ROWS }, () => Array(COLS).fill(false));

  // Perimeter walls: top rows 0..2, bottom row ROWS-1 (except foyer door 20..21), left 0, right COLS-1
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (y < 3 || y === ROWS - 1 || x === 0 || x === COLS - 1) {
        grid[y][x] = true;
      }
    }
  }
  grid[ROWS - 1][20] = false;
  grid[ROWS - 1][21] = false;

  // Interior partition walls
  for (const wall of PARTITION_WALLS) {
    for (let dy = 0; dy < wall.h; dy++) {
      for (let dx = 0; dx < wall.w; dx++) {
        const gx = wall.x + dx;
        const gy = wall.y + dy;
        if (gy >= 0 && gy < ROWS && gx >= 0 && gx < COLS) {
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
        if (gy >= 0 && gy < ROWS && gx >= 0 && gx < COLS) {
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
    ...ZONES.researchSpots,
    ...ZONES.devopsSpots,
    ...ZONES.qaSpots,
    ...ZONES.loungeSpots,
  ]) {
    grid[s.y][s.x] = false;
  }

  return grid;
}

const COLLISION = createCollisionGrid();

export function isWalkable(tx, ty) {
  if (tx < 0 || tx >= COLS || ty < 0 || ty >= ROWS) return false;
  return !COLLISION[ty][tx];
}

// Fast A* pathfinding across rooms and through doorways
export function findPath(sx, sy, gx, gy) {
  const startX = Math.max(1, Math.min(COLS - 2, Math.round(sx)));
  const startY = Math.max(3, Math.min(ROWS - 1, Math.round(sy)));
  let goalX = Math.max(1, Math.min(COLS - 2, Math.round(gx)));
  let goalY = Math.max(3, Math.min(ROWS - 1, Math.round(gy)));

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
