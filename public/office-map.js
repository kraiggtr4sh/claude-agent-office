// Office Map Layout, Zones, Furniture Placement, and A* Pathfinding
// Logical grid: 32 x 20 tiles @ 16px = 512 x 320 pixel canvas

export const TILE = 16;
export const COLS = 32;
export const ROWS = 20;
export const WORLD_W = COLS * TILE; // 512
export const WORLD_H = ROWS * TILE; // 320

// Floor types: 0 = warm oak wood, 1 = server room slate tile, 2 = lounge carpet, 3 = entrance mat
export const ZONES = {
  door: { x: 15, y: 18 },

  // 6 Dev Workstations (2 rows x 3 cols in the main bullpen)
  // chairTile = where agent sits facing UP toward the desk
  desks: [
    { id: 0, x: 4, y: 6, chair: { x: 5, y: 8 }, facing: 'up', label: 'Lead Desk' },
    { id: 1, x: 10, y: 6, chair: { x: 11, y: 8 }, facing: 'up', label: 'Desk #2' },
    { id: 2, x: 16, y: 6, chair: { x: 17, y: 8 }, facing: 'up', label: 'Desk #3' },
    { id: 3, x: 4, y: 12, chair: { x: 5, y: 14 }, facing: 'up', label: 'Desk #4' },
    { id: 4, x: 10, y: 12, chair: { x: 11, y: 14 }, facing: 'up', label: 'Desk #5' },
    { id: 5, x: 16, y: 12, chair: { x: 17, y: 14 }, facing: 'up', label: 'Desk #6' },
  ],

  // War Room / Whiteboard spots (for planning / meeting / spawning subagents)
  whiteboardSpots: [
    { x: 22, y: 5, facing: 'up' },
    { x: 24, y: 5, facing: 'up' },
    { x: 26, y: 5, facing: 'up' },
    { x: 23, y: 6, facing: 'up' },
    { x: 25, y: 6, facing: 'up' },
  ],

  // Server & Build Corner (for Bash / DevOps runs)
  serverSpots: [
    { x: 28, y: 6, facing: 'right' },
    { x: 28, y: 8, facing: 'right' },
    { x: 28, y: 10, facing: 'right' },
  ],

  // Library / Bookshelf Nook (for Read / Grep / Glob)
  librarySpots: [
    { x: 2, y: 5, facing: 'up' },
    { x: 2, y: 8, facing: 'left' },
    { x: 2, y: 11, facing: 'left' },
    { x: 2, y: 14, facing: 'left' },
  ],

  // Coffee Bar & Cozy Lounge (for idle / done / coffee break)
  loungeSpots: [
    { x: 22, y: 13, facing: 'up', activity: 'coffee' },   // Espresso machine
    { x: 24, y: 13, facing: 'up', activity: 'coffee' },   // Coffee counter
    { x: 23, y: 16, facing: 'down', activity: 'sofa' },   // Cozy sofa left
    { x: 25, y: 16, facing: 'down', activity: 'sofa' },   // Cozy sofa right
    { x: 28, y: 15, facing: 'right', activity: 'arcade' },// Retro arcade
    { x: 21, y: 16, facing: 'right', activity: 'chat' },  // Near rug/cat
    { x: 27, y: 17, facing: 'up', activity: 'chat' },
    { x: 19, y: 17, facing: 'left', activity: 'chat' },
  ],
};

// Static furniture items (used for both rendering and collision grid)
// Each item has { type, x, y, w, h, solid, sortY }
export const FURNITURE = [
  // Left Library Bookshelves
  { type: 'bookshelf', x: 1, y: 3, w: 2, h: 2, solid: true },
  { type: 'bookshelf_side', x: 1, y: 7, w: 1, h: 2, solid: true },
  { type: 'bookshelf_side', x: 1, y: 10, w: 1, h: 2, solid: true },
  { type: 'bookshelf_side', x: 1, y: 13, w: 1, h: 2, solid: true },

  // Dev Desks (3x2 tiles each)
  ...ZONES.desks.map((d) => ({
    type: 'desk',
    deskId: d.id,
    x: d.x,
    y: d.y,
    w: 3,
    h: 2,
    solid: true,
  })),

  // Whiteboard on top-right wall
  { type: 'whiteboard', x: 22, y: 2, w: 5, h: 2, solid: true },
  // Meeting table in front of whiteboard? Keep open floor so agents stand & discuss clearly!

  // Server Racks along right wall
  { type: 'server_rack', x: 29, y: 5, w: 2, h: 2, solid: true },
  { type: 'server_rack', x: 29, y: 7, w: 2, h: 2, solid: true },
  { type: 'server_rack', x: 29, y: 9, w: 2, h: 2, solid: true },

  // Coffee Bar counter
  { type: 'coffee_bar', x: 22, y: 11, w: 4, h: 2, solid: true },

  // Cozy Lounge Sofa
  { type: 'sofa', x: 23, y: 15, w: 3, h: 2, solid: false }, // agents can sit on bottom row

  // Retro Arcade Cabinet
  { type: 'arcade', x: 29, y: 14, w: 2, h: 2, solid: true },

  // Water Cooler
  { type: 'water_cooler', x: 20, y: 3, w: 1, h: 2, solid: true },

  // Potted Plants
  { type: 'plant', x: 1, y: 16, w: 1, h: 2, solid: true },
  { type: 'plant', x: 29, y: 3, w: 1, h: 2, solid: true },
  { type: 'plant', x: 29, y: 17, w: 1, h: 2, solid: true },
  { type: 'plant', x: 19, y: 10, w: 1, h: 2, solid: true },
];

// Build walkability grid (true = blocked, false = walkable)
export function createCollisionGrid() {
  const grid = Array.from({ length: ROWS }, () => Array(COLS).fill(false));

  // Perimeter walls: top 3 rows (wall + windows), bottom row (except door), left/right walls
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (y < 4 || y === ROWS - 1 || x === 0 || x === COLS - 1) {
        grid[y][x] = true;
      }
    }
  }
  // Open entrance doorway
  grid[ROWS - 1][14] = false;
  grid[ROWS - 1][15] = false;
  grid[ROWS - 1][16] = false;

  // Mark solid furniture footprints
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

  // Ensure chair tiles & spot tiles are always walkable
  for (const d of ZONES.desks) grid[d.chair.y][d.chair.x] = false;
  for (const s of [...ZONES.whiteboardSpots, ...ZONES.serverSpots, ...ZONES.librarySpots, ...ZONES.loungeSpots]) {
    grid[s.y][s.x] = false;
  }

  return grid;
}

const COLLISION = createCollisionGrid();

export function isWalkable(tx, ty) {
  if (tx < 0 || tx >= COLS || ty < 0 || ty >= ROWS) return false;
  return !COLLISION[ty][tx];
}

// Fast A* pathfinding on the 32x20 tile grid
export function findPath(sx, sy, gx, gy) {
  const startX = Math.max(1, Math.min(COLS - 2, Math.round(sx)));
  const startY = Math.max(4, Math.min(ROWS - 1, Math.round(sy)));
  let goalX = Math.max(1, Math.min(COLS - 2, Math.round(gx)));
  let goalY = Math.max(4, Math.min(ROWS - 1, Math.round(gy)));

  if (!isWalkable(goalX, goalY)) {
    // Pick nearest walkable neighbor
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
