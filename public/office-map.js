// 6-Wing Role-Based Indie Pixel Office Map & A* Pathfinding
// Logical grid: 32 x 20 tiles @ 16px = 512 x 320 pixel world

export const TILE = 16;
export const COLS = 32;
export const ROWS = 20;
export const WORLD_W = COLS * TILE; // 512
export const WORLD_H = ROWS * TILE; // 320

// Room bounds (used by renderer for distinct floors, room lighting & wall plaques)
export const ROOMS = [
  { id: 'architect', label: 'DESIGN LOFT',   accent: '#ffbd59', x: 1, y: 3, w: 10, h: 7, floor: 'walnut' },
  { id: 'research',  label: 'LIBRARY NOOK',  accent: '#7bd389', x: 12, y: 3, w: 9, h: 7, floor: 'sage' },
  { id: 'devops',    label: 'BUILD BENCH',   accent: '#ff9b5e', x: 22, y: 3, w: 9, h: 7, floor: 'slate' },
  { id: 'coding',    label: 'INDIE STUDIO',  accent: '#8ee6a8', x: 1, y: 12, w: 10, h: 7, floor: 'cyber' },
  { id: 'qa',        label: 'PLAYTEST LAB',  accent: '#f28599', x: 12, y: 12, w: 7, h: 7, floor: 'lab' },
  { id: 'foyer',     label: 'ENTRANCE',      accent: '#cbb5a3', x: 20, y: 12, w: 2, h: 7, floor: 'corridor' },
  { id: 'lounge',    label: 'COFFEE LOUNGE', accent: '#e8b074', x: 23, y: 12, w: 8, h: 7, floor: 'lounge' },
];

// Interior partition wall segments (tile rectangles, solid for collision)
export const PARTITION_WALLS = [
  // Top-row vertical walls separating Architect | Research | DevOps
  { x: 11, y: 3, w: 1, h: 7, orient: 'v' },
  { x: 21, y: 3, w: 1, h: 7, orient: 'v' },

  // Horizontal north corridor wall (y = 10) with 3-tile doorways into each top wing
  { x: 1, y: 10, w: 4, h: 1, orient: 'h' },   // Architect south-left (doorway: 5..7)
  { x: 8, y: 10, w: 6, h: 1, orient: 'h' },   // Architect south-right + Research south-left (doorway: 14..16)
  { x: 17, y: 10, w: 7, h: 1, orient: 'h' },  // Research south-right + DevOps south-left (doorway: 24..26)
  { x: 27, y: 10, w: 4, h: 1, orient: 'h' },  // DevOps south-right

  // Bottom-row vertical walls separating Coding | QA | Foyer | Lounge
  { x: 11, y: 12, w: 1, h: 7, orient: 'v' },
  { x: 19, y: 12, w: 1, h: 7, orient: 'v' },
  { x: 22, y: 12, w: 1, h: 3, orient: 'v' },  // Foyer/Lounge upper wall (open doorway y=15..16)
  { x: 22, y: 17, w: 1, h: 2, orient: 'v' },  // Foyer/Lounge lower wall

  // Horizontal south corridor glass dividers (y = 12) with wide doorways
  { x: 1, y: 12, w: 3, h: 1, orient: 'h' },   // Coding north-left (doorway: 4..6)
  { x: 7, y: 12, w: 4, h: 1, orient: 'h' },   // Coding north-right
  { x: 12, y: 12, w: 2, h: 1, orient: 'h' },  // QA north-left (doorway: 14..16)
  { x: 17, y: 12, w: 2, h: 1, orient: 'h' },  // QA north-right
  { x: 23, y: 12, w: 4, h: 1, orient: 'h' },  // Lounge north-left behind coffee bar (doorway: 27..28)
  { x: 29, y: 12, w: 2, h: 1, orient: 'h' },  // Lounge north-right above arcade
];

export const ZONES = {
  door: { x: 20, y: 18 },

  // Role-specific workstations (every desk belongs to a wing & role)
  desks: [
    { id: 'lead-0',   role: 'lead',     room: 'architect', x: 2,  y: 6,  chair: { x: 3,  y: 8  }, facing: 'up', deskType: 'exec_desk' },
    { id: 'explore-0',role: 'explore',  room: 'research',  x: 14, y: 6,  chair: { x: 15, y: 8  }, facing: 'up', deskType: 'research_desk' },
    { id: 'devops-0', role: 'devops',   room: 'devops',    x: 23, y: 6,  chair: { x: 24, y: 8  }, facing: 'up', deskType: 'ops_console' },
    { id: 'coder-0',  role: 'coder',    room: 'coding',    x: 2,  y: 14, chair: { x: 3,  y: 16 }, facing: 'up', deskType: 'coding_desk' },
    { id: 'coder-1',  role: 'coder',    room: 'coding',    x: 7,  y: 14, chair: { x: 8,  y: 16 }, facing: 'up', deskType: 'coding_desk' },
    { id: 'qa-0',     role: 'reviewer', room: 'qa',        x: 13, y: 14, chair: { x: 14, y: 16 }, facing: 'up', deskType: 'qa_bench' },
  ],

  // Role-specific interactive activity spots inside each wing
  architectSpots: [
    { x: 7, y: 7, facing: 'up' },   // Blueprint drafting table
    { x: 8, y: 7, facing: 'up' },
    { x: 6, y: 4, facing: 'up' },   // Architecture whiteboard
    { x: 8, y: 4, facing: 'up' },
  ],

  researchSpots: [
    { x: 13, y: 5, facing: 'up' },    // Left archive bookshelf
    { x: 18, y: 5, facing: 'up' },    // Right archive bookshelf
    { x: 16, y: 4, facing: 'up' },    // Clue corkboard
    { x: 18, y: 8, facing: 'right' }, // Filing cabinet
  ],

  devopsSpots: [
    { x: 23, y: 5, facing: 'up' },    // Server rack 1
    { x: 26, y: 5, facing: 'up' },    // Server rack 2
    { x: 28, y: 5, facing: 'right' }, // Right server rack
    { x: 28, y: 8, facing: 'right' }, // Patch / UPS rack
  ],

  qaSpots: [
    { x: 16, y: 16, facing: 'right' }, // Multi-device testing rack
    { x: 17, y: 17, facing: 'up' },    // Device rack inspection
    { x: 13, y: 17, facing: 'up' },
  ],

  loungeSpots: [
    { x: 24, y: 15, facing: 'up',    activity: 'coffee' },
    { x: 26, y: 15, facing: 'up',    activity: 'coffee' },
    { x: 24, y: 17, facing: 'down',  activity: 'sofa' },
    { x: 26, y: 17, facing: 'down',  activity: 'sofa' },
    { x: 28, y: 14, facing: 'right', activity: 'arcade' },
    { x: 29, y: 18, facing: 'up',    activity: 'aquarium' },
    { x: 27, y: 18, facing: 'left',  activity: 'chat' },
    { x: 23, y: 15, facing: 'right', activity: 'chat' },
  ],
};

// All furniture placed per wing (solid = blocks pathfinding)
export const FURNITURE = [
  // === WING 1: ARCHITECT / LEAD SUITE (x=1..10, y=3..9) ===
  { type: 'whiteboard',      x: 5,  y: 1, w: 5, h: 2, solid: false, wallMounted: true },
  { type: 'bookshelf',       x: 1,  y: 3, w: 2, h: 2, solid: true },
  { type: 'plant',           x: 10, y: 3, w: 1, h: 2, solid: true },
  { type: 'blueprint_table', x: 7,  y: 5, w: 3, h: 2, solid: true },

  // === WING 2: EXPLORE / RESEARCH LAB (x=12..20, y=3..9) ===
  { type: 'corkboard',       x: 14, y: 1, w: 5, h: 2, solid: false, wallMounted: true },
  { type: 'bookshelf',       x: 12, y: 3, w: 2, h: 2, solid: true },
  { type: 'bookshelf',       x: 19, y: 3, w: 2, h: 2, solid: true },
  { type: 'filing_cabinet',  x: 19, y: 7, w: 2, h: 2, solid: true },

  // === WING 3: DEVOPS / SERVER BUNKER (x=22..30, y=3..9) ===
  { type: 'telemetry_wall',  x: 23, y: 1, w: 5, h: 2, solid: false, wallMounted: true },
  { type: 'server_rack',     x: 22, y: 3, w: 2, h: 2, solid: true },
  { type: 'server_rack',     x: 25, y: 3, w: 2, h: 2, solid: true },
  { type: 'server_rack',     x: 29, y: 4, w: 2, h: 2, solid: true },
  { type: 'ups_rack',        x: 29, y: 7, w: 2, h: 2, solid: true },

  // === WING 4: CODING STUDIO (x=1..10, y=12..18) ===
  { type: 'mini_fridge',     x: 1,  y: 13, w: 1, h: 2, solid: true },
  { type: 'neon_sign',       x: 5,  y: 12, w: 2, h: 1, solid: false, wallMounted: true },
  { type: 'plant',           x: 10, y: 17, w: 1, h: 2, solid: true },

  // === WING 5: QA & REVIEW LAB (x=12..18, y=12..18) ===
  { type: 'device_rack',     x: 17, y: 14, w: 2, h: 2, solid: true },
  { type: 'bug_board',       x: 12, y: 17, w: 1, h: 2, solid: true },

  // === WING 6: CAFE & COZY LOUNGE (x=23..30, y=12..18) ===
  { type: 'coffee_bar',      x: 23, y: 13, w: 4, h: 2, solid: true },
  { type: 'sofa',            x: 24, y: 16, w: 3, h: 2, solid: false },
  { type: 'arcade',          x: 29, y: 13, w: 2, h: 2, solid: true },
  { type: 'fish_tank',       x: 28, y: 16, w: 3, h: 2, solid: true, interactive: true },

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

  // Perimeter walls: top rows 0..2, bottom row 19 (except foyer door 20..21), left 0, right 31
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
