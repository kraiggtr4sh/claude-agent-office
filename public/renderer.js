// Crisp 2D Pixel Art 6-Wing Role-Based Office Renderer (HiDPI text overlays + 60fps)
import { TILE, COLS, ROWS, WORLD_W, WORLD_H, ROOMS, PARTITION_WALLS, FURNITURE, ZONES } from './office-map.js';
import { getAsset, getFloorTile } from './asset-loader.js';
import {
  drawCharacter,
  drawOfficeCat,
  drawChair,
  drawExecutiveDesk,
  drawBlueprintTable,
  drawWhiteboard,
  drawCorkboard,
  drawResearchDesk,
  drawBookshelf,
  drawFilingCabinet,
  drawTelemetryWall,
  drawOpsConsole,
  drawServerRack,
  drawUpsRack,
  drawCodingDesk,
  drawMiniFridge,
  drawNeonSign,
  drawQaBench,
  drawDeviceRack,
  drawBugBoard,
  drawCoffeeBar,
  drawSofa,
  drawArcade,
  drawArcadeNeonSign,
  drawPlant,
  drawClawdLogoPlaque,
  drawClawdMatEmblem,
  drawAgyLogoPlaque,
  drawAgyMatEmblem,
  drawFishTank,
} from './sprites.js';

const STATUS_BADGE = {
  coding: { bg: '#163d28', border: '#64e38c', text: '#a3ffbe', icon: '</>' },
  reading: { bg: '#143847', border: '#5ce1e6', text: '#a8f9ff', icon: 'READ' },
  terminal: { bg: '#47300f', border: '#ffbe55', text: '#ffe199', icon: '$_' },
  browsing: { bg: '#1d325c', border: '#6ea8ff', text: '#c2dbff', icon: 'WEB' },
  planning: { bg: '#331d52', border: '#b388ff', text: '#e3d1ff', icon: 'PLAN' },
  meeting: { bg: '#331d52', border: '#b388ff', text: '#e3d1ff', icon: 'SYNC' },
  thinking: { bg: '#2b2645', border: '#9c92d4', text: '#dbd6ff', icon: '...' },
  permission: { bg: '#5c141d', border: '#ff595e', text: '#ffb8bd', icon: '! OK' },
  error: { bg: '#5c141d', border: '#ff595e', text: '#ffb8bd', icon: 'ERR!' },
  done: { bg: '#1a4a2b', border: '#64e38c', text: '#c4ffd6', icon: 'OK' },
  idle: { bg: '#332b24', border: '#b89674', text: '#f0dec8', icon: 'CAFE' },
  leaving: { bg: '#2c2936', border: '#8b83a8', text: '#d8d2eb', icon: 'BYE' },
};

const SOCIAL_BUBBLE_STYLE = {
  review: { bg: '#3a2b17', border: '#ffbd59', text: '#fff0cc', icon: 'PAIR' },
  chat:   { bg: '#382923', border: '#e8b074', text: '#fce9d5', icon: 'CHAT' },
  huddle: { bg: '#301f4a', border: '#c89bff', text: '#efe0ff', icon: 'SYNC' },
  sync:   { bg: '#1b3a3a', border: '#5ce1e6', text: '#d4fcff', icon: 'PING' },
};

const PACKET_COLORS = {
  handoff: { fill: '#ffbe55', trim: '#fff2cc', glow: 'rgba(255, 190, 85, 0.38)' },
  review:  { fill: '#5ce1e6', trim: '#dcfcff', glow: 'rgba(92, 225, 230, 0.36)' },
  huddle:  { fill: '#c89bff', trim: '#f2e6ff', glow: 'rgba(200, 155, 255, 0.36)' },
  done:    { fill: '#64e38c', trim: '#d7ffe4', glow: 'rgba(100, 227, 140, 0.38)' },
  note:    { fill: '#ff9db2', trim: '#ffe0e8', glow: 'rgba(255, 157, 178, 0.38)' },
  sync:    { fill: '#ffbe55', trim: '#fff2cc', glow: 'rgba(255, 190, 85, 0.36)' },
};

const STARS = Array.from({ length: 18 }, (_, i) => ({
  x: (i * 41 + 9) % 100,
  y: (i * 17 + 4) % 18,
  phase: i * 0.9,
}));

// Lazy floating warm dust motes drifting through the cozy indie studio
const DUST_MOTES = Array.from({ length: 20 }, (_, i) => ({
  x: (i * 73 + 29) % (WORLD_W - 40) + 20,
  y: (i * 47 + 60) % (WORLD_H - 90) + 52,
  speed: 0.25 + (i % 4) * 0.12,
  phase: i * 1.37,
}));

// Lookup set of all solid wall tiles (outer perimeter + interior partition walls)
// so wall segments weld cleanly at every corner, T-junction, and perimeter edge.
const WALL_TILE_SET = new Set();
for (let y = 0; y < ROWS; y++) {
  for (let x = 0; x < COLS; x++) {
    if (y < 3 || y === ROWS - 1 || x === 0 || x === COLS - 1) {
      if (!(y === ROWS - 1 && (x === 20 || x === 21))) {
        WALL_TILE_SET.add(`${x},${y}`);
      }
    }
  }
}
for (const wall of PARTITION_WALLS) {
  for (let dy = 0; dy < wall.h; dy++) {
    for (let dx = 0; dx < wall.w; dx++) {
      WALL_TILE_SET.add(`${wall.x + dx},${wall.y + dy}`);
    }
  }
}
function isWallTile(tx, ty) {
  return WALL_TILE_SET.has(`${tx},${ty}`);
}

export class OfficeRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.offscreen = document.createElement('canvas');
    // 2x crisp internal pixel buffer (1024x640) so standard 16x32 sprites stay pixel-identical
    // while high-detail 36x64 pixel-art characters (e.g. Makise Kurisu) render at full 1:1 sharpness
    this.offscreen.width = WORLD_W * 2;
    this.offscreen.height = WORLD_H * 2;
    this.octx = this.offscreen.getContext('2d');
    this.octx.imageSmoothingEnabled = false;

    this.theme = 'night';
    this.provider = 'claude';
    this.scale = 2;
    this.dpr = window.devicePixelRatio || 1;
    this.cssW = WORLD_W * 2;
    this.cssH = WORLD_H * 2;
    this.particles = [];
    this.packets = [];
    this.pixelSparks = [];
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

  spawnParticle(x, y, text, color, icon = null) {
    this.particles.push({ x, y, vy: -12, life: 1.5, maxLife: 1.5, text, color, icon });
  }

  spawnPacket(fromEnt, toEnt, kind = 'handoff', label = '') {
    if (!fromEnt || !toEnt) return;
    const x0 = fromEnt.x;
    const y0 = fromEnt.y - 12;
    const x1 = toEnt.x;
    const y1 = toEnt.y - 12;
    const dist = Math.hypot(x1 - x0, y1 - y0);
    const dur = Math.max(0.55, Math.min(1.25, dist / 140 + 0.45));
    const arcH = Math.max(16, Math.min(44, dist * 0.24 + 14));
    this.packets.push({
      x0, y0,
      toEnt,
      x1, y1,
      kind,
      label,
      age: 0,
      dur,
      arcH,
      trail: [],
    });
  }

  spawnPixelSparks(x, y, color, count = 6) {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 16 + Math.random() * 20;
      this.pixelSparks.push({
        x, y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 6,
        life: 0.45 + Math.random() * 0.2,
        maxLife: 0.65,
        color,
      });
    }
  }

  render(state) {
    const {
      entities,
      cat,
      selectedId,
      hoveredId,
      fishTankHovered = false,
      hoveredArcade = null,
      fishList = [],
      socialLinks = [],
      t,
      dt,
    } = state;
    const ctx = this.octx;
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.imageSmoothingEnabled = false;

    // 1. Role-themed flooring per wing + central hallway
    this.drawFloors(ctx);
    // 2. Perimeter walls, top windows & wall-mounted role boards
    this.drawOuterWalls(ctx, t);
    // 2b. Subtle animated floor connectors between interacting teammates
    if (socialLinks.length > 0) {
      this.drawInteractionLinks(ctx, socialLinks, t);
    }

    // Track active desks & devops server load
    const deskStatus = new Map();
    let serverActive = false;
    for (const ent of entities) {
      if (ent.assignedDesk && ent.atDestination && !ent.walking) {
        deskStatus.set(ent.assignedDesk, ent.status);
      }
      if (ent.status === 'terminal') serverActive = true;
    }

    // Wall-mounted items drawn on back wall before floor objects
    for (const item of FURNITURE) {
      if (!item.wallMounted) continue;
      const fx = item.x * TILE;
      const fy = item.y * TILE;
      if (item.type === 'whiteboard') drawWhiteboard(ctx, fx, fy - 12, t);
      else if (item.type === 'corkboard') drawCorkboard(ctx, fx, fy - 12);
      else if (item.type === 'telemetry_wall') drawTelemetryWall(ctx, fx, fy - 12, serverActive, t);
    }

    // Chairs under desks (tinted slightly per room)
    const chairTints = {
      architect: '#5c3b2e',
      research: '#3c5749',
      devops: '#384159',
      coding: '#333b5c',
      qa: '#4d5b73',
    };
    for (const d of ZONES.desks) {
      drawChair(ctx, (d.chair.x + 0.5) * TILE, (d.chair.y + 0.5) * TILE, chairTints[d.room] || '#3b425c');
    }

    // 3. Y-sorted queue: partition walls + furniture + office cat + agents
    const drawList = [];

    // Interior partition walls (Y-sorted so agents walk naturally behind/in front of dividers!)
    for (const wall of PARTITION_WALLS) {
      const sortY = (wall.y + wall.h) * TILE - 1;
      drawList.push({
        sortY,
        draw: () => this.drawPartitionWall(ctx, wall),
      });
    }

    // Neon signs on glass dividers (Coding Studio + Cafe Retro Game Arcade)
    for (const item of FURNITURE) {
      if (item.type === 'neon_sign') {
        drawList.push({
          sortY: (item.y + item.h) * TILE + 1,
          draw: () => drawNeonSign(ctx, item.x * TILE, item.y * TILE, t),
        });
      } else if (item.type === 'arcade_neon') {
        drawList.push({
          sortY: (item.y + item.h) * TILE + 1,
          draw: () => drawArcadeNeonSign(ctx, item.x * TILE, item.y * TILE, t),
        });
      }
    }

    for (const item of FURNITURE) {
      if (item.wallMounted) continue;
      const fx = item.x * TILE;
      const fy = item.y * TILE;
      const sortY = (item.y + item.h) * TILE - (item.type === 'sofa' ? 14 : 2);
      drawList.push({
        sortY,
        draw: () => {
          const mode = item.deskId ? (deskStatus.get(item.deskId) || 'off') : null;
          switch (item.type) {
            case 'exec_desk':      drawExecutiveDesk(ctx, fx, fy, mode, t); break;
            case 'blueprint_table':drawBlueprintTable(ctx, fx, fy); break;
            case 'research_desk':  drawResearchDesk(ctx, fx, fy, mode, t); break;
            case 'bookshelf':      drawBookshelf(ctx, fx, fy); break;
            case 'filing_cabinet': drawFilingCabinet(ctx, fx, fy); break;
            case 'ops_console':    drawOpsConsole(ctx, fx, fy, mode, t); break;
            case 'server_rack':    drawServerRack(ctx, fx, fy, serverActive, t, item.x + item.y); break;
            case 'ups_rack':       drawUpsRack(ctx, fx, fy, t); break;
            case 'coding_desk':    drawCodingDesk(ctx, fx, fy, mode, t); break;
            case 'mini_fridge':    drawMiniFridge(ctx, fx, fy, t); break;
            case 'qa_bench':       drawQaBench(ctx, fx, fy, mode, t); break;
            case 'device_rack':    drawDeviceRack(ctx, fx, fy, t); break;
            case 'bug_board':      drawBugBoard(ctx, fx, fy); break;
            case 'coffee_bar':     drawCoffeeBar(ctx, fx, fy, t); break;
            case 'sofa':           drawSofa(ctx, fx, fy); break;
            case 'arcade':         drawArcade(ctx, fx, fy, t, item.cabinetStyle, hoveredArcade?.id === item.id); break;
            case 'fish_tank':      drawFishTank(ctx, fx, fy, t, fishTankHovered, fishList); break;
            case 'plant':          drawPlant(ctx, fx, fy, t); break;
          }
        },
      });
    }

    if (cat) {
      drawList.push({
        sortY: cat.y,
        draw: () => {
          drawOfficeCat(ctx, cat.x, cat.y, cat.state, t, cat.tx < cat.x ? 'left' : 'right');
          if (cat.purrUntil && cat.purrUntil > t) {
            const bob = Math.round(Math.sin(t * 7) * 1.5);
            this.drawPixelEmote(ctx, Math.round(cat.x), Math.round(cat.y - 16 + bob), 'heart', t);
          }
        },
      });
    }

    for (const ent of entities) {
      drawList.push({
        sortY: ent.y,
        priority: ent.avatarIndex === 0 ? 1 : 0,
        draw: () => {
          const seated = ent.atDestination && !ent.walking && ent.seated;
          const isWaving = ent.status === 'permission' || (ent.waveUntil && ent.waveUntil > t);
          drawCharacter(ctx, ent.x, ent.y, {
            styleIndex: ent.avatarIndex,
            facing: ent.facing,
            walking: ent.walking,
            seated,
            typing: seated && !ent.socialLock && ['coding', 'terminal', 'planning'].includes(ent.status),
            reading: !ent.walking && !ent.socialLock && ['reading', 'browsing'].includes(ent.status),
            coffee: !ent.walking && (ent.status === 'idle' || ent.status === 'done'),
            waving: isWaving,
            selected: ent.id === selectedId,
            hovered: ent.id === hoveredId,
            t,
          });
        },
      });
    }

    drawList.sort((a, b) => (a.sortY - b.sortY) || ((a.priority || 0) - (b.priority || 0)));
    for (const item of drawList) item.draw();

    // 3b. Floating midpoint emotes for active pair chats / reviews + flying message packets!
    if (socialLinks.length > 0) {
      this.drawInteractionMidEmotes(ctx, socialLinks, t);
    }
    const activePacketLabels = this.updateAndDrawPackets(ctx, dt, t);

    // 4. Role-colored ambient lighting pools
    this.drawLighting(ctx, deskStatus, t);

    // 5. Blit crisp 512x320 pixel-art scene to HiDPI display canvas
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.imageSmoothingEnabled = false;
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.ctx.drawImage(this.offscreen, 0, 0, this.canvas.width, this.canvas.height);

    // 6. Render razor-sharp HiDPI overlays (room plaques, nameplates, speech bubbles, packets, particles)
    this.ctx.save();
    this.ctx.scale(this.dpr, this.dpr);
    this.drawRoomPlaques(this.ctx);
    if (fishTankHovered) {
      this.drawFishTankTooltip(this.ctx, fishList.length);
    } else if (hoveredArcade) {
      this.drawArcadeTooltip(this.ctx, hoveredArcade);
    }
    const placedBubbles = [];
    // Draw prioritized agents (selected / hovered / actively speaking socially / Kurisu) last so they sit on top
    const orderedEntities = [...entities].sort((a, b) => {
      const pa = (a.id === selectedId || a.id === hoveredId ? 4 : 0) + (a.socialBubble ? 2 : 0) + (a.avatarIndex === 0 ? 1 : 0);
      const pb = (b.id === selectedId || b.id === hoveredId ? 4 : 0) + (b.socialBubble ? 2 : 0) + (b.avatarIndex === 0 ? 1 : 0);
      return pa - pb;
    });
    for (const ent of orderedEntities) {
      this.drawAgentHUD(this.ctx, ent, ent.id === selectedId || ent.id === hoveredId, t, placedBubbles);
    }
    this.drawPacketLabels(this.ctx, activePacketLabels);
    this.updateAndDrawParticles(this.ctx, dt, t);
    this.ctx.restore();
  }

  drawFloors(ctx) {
    // Base central hallway (warm cozy oak corridor using pixel floor texture)
    const hallTile = getFloorTile('floor_1', '#735b4b', 0.34);
    for (let ty = 3; ty < ROWS; ty++) {
      for (let tx = 0; tx < COLS; tx++) {
        const pxX = tx * TILE;
        const pxY = ty * TILE;
        if (hallTile) {
          ctx.drawImage(hallTile, pxX, pxY);
        } else {
          ctx.fillStyle = (tx + ty) % 2 === 0 ? '#735b4b' : '#695243';
          ctx.fillRect(pxX, pxY, TILE, TILE);
        }
      }
    }

    // Paint each studio room with warm cozy hardwood, cork, or plush carpet textures
    const roomTileMap = {
      walnut: getFloorTile('floor_2', '#875639', 0.44),
      sage:   getFloorTile('floor_2', '#947a54', 0.40),
      slate:  getFloorTile('floor_4', '#3b343e', 0.38),
      cyber:  getFloorTile('floor_2', '#4d3938', 0.42),
      lab:    getFloorTile('floor_3', '#4b5b5c', 0.34),
      lounge: getFloorTile('floor_0', '#543848', 0.34),
    };
    for (const room of ROOMS) {
      const tileSprite = roomTileMap[room.floor];
      for (let ty = room.y; ty < room.y + room.h; ty++) {
        for (let tx = room.x; tx < room.x + room.w; tx++) {
          const pxX = tx * TILE;
          const pxY = ty * TILE;
          if (tileSprite) {
            ctx.drawImage(tileSprite, pxX, pxY);
            continue;
          }

          if (room.floor === 'walnut') {
            // Architect Suite: rich walnut executive floorboards
            const alt = (tx + (ty % 2)) % 3;
            ctx.fillStyle = alt === 0 ? '#6e452d' : alt === 1 ? '#663e28' : '#754b32';
            ctx.fillRect(pxX, pxY, TILE, TILE);
            ctx.fillStyle = '#4a2b1a';
            ctx.fillRect(pxX, pxY + 7, TILE, 1);
            ctx.fillRect(pxX, pxY + 15, TILE, 1);
            ctx.fillRect(pxX + ((ty % 2) * 8), pxY, 1, 7);
          } else if (room.floor === 'sage') {
            // Research Lab: light oak / warm library planks
            const alt = (tx + (ty % 2)) % 2;
            ctx.fillStyle = alt === 0 ? '#7d6c4d' : '#736245';
            ctx.fillRect(pxX, pxY, TILE, TILE);
            ctx.fillStyle = '#574931';
            ctx.fillRect(pxX, pxY + 7, TILE, 1);
            ctx.fillRect(pxX, pxY + 15, TILE, 1);
          } else if (room.floor === 'slate') {
            // DevOps Bunker: dark industrial anti-static grid tile
            ctx.fillStyle = (tx + ty) % 2 === 0 ? '#262c3d' : '#202636';
            ctx.fillRect(pxX, pxY, TILE, TILE);
            ctx.fillStyle = '#191e2b';
            ctx.fillRect(pxX, pxY + 15, TILE, 1);
            ctx.fillRect(pxX + 15, pxY, 1, TILE);
          } else if (room.floor === 'cyber') {
            // Coding Studio: dark charcoal indie dev planks
            const alt = (tx + ty) % 2;
            ctx.fillStyle = alt === 0 ? '#2c293d' : '#272438';
            ctx.fillRect(pxX, pxY, TILE, TILE);
            ctx.fillStyle = '#1e1b2c';
            ctx.fillRect(pxX, pxY + 7, TILE, 1);
            ctx.fillRect(pxX, pxY + 15, TILE, 1);
          } else if (room.floor === 'lab') {
            // QA & Review Lab: crisp cool teal-slate lab checkerboard
            ctx.fillStyle = (tx + ty) % 2 === 0 ? '#3a4f5e' : '#334654';
            ctx.fillRect(pxX, pxY, TILE, TILE);
            ctx.fillStyle = 'rgba(255,255,255,0.04)';
            ctx.fillRect(pxX, pxY, TILE, 1);
          } else if (room.floor === 'lounge') {
            // Cafe & Cozy Lounge: warm plush violet carpet
            ctx.fillStyle = (tx + ty) % 2 === 0 ? '#403452' : '#3a2f4a';
            ctx.fillRect(pxX, pxY, TILE, TILE);
          }
        }
      }
    }

    // --- ROLE FLOOR ACCENT RUGS & MARKINGS ---
    // 1. Architect Executive Crimson Rug under Lead Desk
    ctx.fillStyle = '#6e2634';
    ctx.fillRect(2 * TILE - 2, 6 * TILE + 2, 4 * TILE, 3 * TILE);
    ctx.fillStyle = '#8f3546';
    ctx.fillRect(2 * TILE, 6 * TILE + 4, 4 * TILE - 4, 3 * TILE - 4);
    ctx.fillStyle = '#d9a441';
    ctx.fillRect(2 * TILE + 2, 6 * TILE + 6, 4 * TILE - 8, 1);
    ctx.fillRect(2 * TILE + 2, 9 * TILE - 5, 4 * TILE - 8, 1);

    // 2. Research Lab Teal Runner Rug
    ctx.fillStyle = '#25525c';
    ctx.fillRect(14 * TILE - 4, 6 * TILE + 4, 4 * TILE, 3 * TILE - 4);
    ctx.fillStyle = '#316a75';
    ctx.fillRect(14 * TILE - 2, 6 * TILE + 6, 4 * TILE - 4, 3 * TILE - 8);

    // 3. DevOps Bunker Yellow/Black Industrial Caution Strip at doorway!
    for (let x = 24 * TILE; x < 27 * TILE; x += 6) {
      ctx.fillStyle = '#ffbe55';
      ctx.fillRect(x, 10 * TILE + 4, 3, 4);
      ctx.fillStyle = '#1a1d26';
      ctx.fillRect(x + 3, 10 * TILE + 4, 3, 4);
    }

    // 4. Indie Studio cozy warm woven desk runner rug
    ctx.fillStyle = '#5c343d';
    ctx.fillRect(2 * TILE - 4, 15 * TILE + 2, 8 * TILE + 8, 3 * TILE - 4);
    ctx.fillStyle = '#75434c';
    ctx.fillRect(2 * TILE - 2, 15 * TILE + 4, 8 * TILE + 4, 3 * TILE - 8);
    ctx.fillStyle = '#e0a96d';
    ctx.fillRect(2 * TILE, 15 * TILE + 6, 8 * TILE, 1);
    ctx.fillRect(2 * TILE, 18 * TILE - 7, 8 * TILE, 1);

    // 5. Coffee Lounge Cozy Woven Rug with pixel fringe (under sofa & office cat)
    const rx = 23 * TILE + 6;
    const ry = 16 * TILE + 8;
    const rw = 5 * TILE + 2;
    const rh = 3 * TILE + 8;
    ctx.fillStyle = '#733144';
    ctx.fillRect(rx, ry, rw, rh);
    ctx.fillStyle = '#9e475e';
    ctx.fillRect(rx + 3, ry + 3, rw - 6, rh - 6);
    ctx.fillStyle = '#e8b974';
    ctx.fillRect(rx + 5, ry + 5, rw - 10, 1);
    ctx.fillRect(rx + 5, ry + rh - 6, rw - 10, 1);
    for (let fy = ry + 3; fy < ry + rh - 3; fy += 4) {
      ctx.fillStyle = '#ebd8b7';
      ctx.fillRect(rx - 2, fy, 2, 2);
      ctx.fillRect(rx + rw, fy, 2, 2);
    }

    // 5b. Retro Game Arcade Neon Zone Carpet (right wing of Cafe & Arcade Lounge)
    const ax = 28 * TILE + 12;
    const ay = 13 * TILE + 2;
    const aw = 6 * TILE + 2;
    const ah = 3 * TILE + 6;
    ctx.fillStyle = '#1f1636';
    ctx.fillRect(ax, ay, aw, ah);
    ctx.fillStyle = '#291c47';
    ctx.fillRect(ax + 2, ay + 2, aw - 4, ah - 4);
    // Subtle retro neon arcade carpet border & confetti pixel diamonds
    ctx.fillStyle = 'rgba(255, 107, 157, 0.45)';
    ctx.fillRect(ax + 2, ay + ah - 3, aw - 4, 1);
    ctx.fillStyle = 'rgba(92, 225, 230, 0.35)';
    ctx.fillRect(ax + 2, ay + 2, 1, ah - 4);
    for (let gy = ay + 6; gy < ay + ah - 5; gy += 8) {
      for (let gx = ax + 8; gx < ax + aw - 6; gx += 12) {
        const alt = ((gx + gy) / 4) % 3;
        ctx.fillStyle = alt === 0 ? 'rgba(92, 225, 230, 0.28)' : alt === 1 ? 'rgba(255, 107, 157, 0.28)' : 'rgba(255, 207, 86, 0.26)';
        ctx.fillRect(gx, gy, 2, 2);
      }
    }

    // 6. Main Entrance Welcome Mat in Foyer with provider emblem!
    const matY = (ROWS - 2) * TILE + 3;
    if (this.provider === 'agy') {
      ctx.fillStyle = '#18243b';
      ctx.fillRect(20 * TILE + 1, matY, 2 * TILE - 2, 11);
      ctx.fillStyle = '#25395e';
      ctx.fillRect(20 * TILE + 3, matY + 2, 2 * TILE - 6, 7);
      drawAgyMatEmblem(ctx, 21 * TILE, matY + 5);
    } else {
      ctx.fillStyle = '#3b2b20';
      ctx.fillRect(20 * TILE + 1, matY, 2 * TILE - 2, 11);
      ctx.fillStyle = '#b57b4a';
      ctx.fillRect(20 * TILE + 3, matY + 2, 2 * TILE - 6, 7);
      drawClawdMatEmblem(ctx, 21 * TILE, matY + 5);
    }
  }

  drawOuterWalls(ctx, t) {
    // Cozy warm indie studio back walls (terracotta plaster, sage library plaster, warm charcoal brick)
    ctx.fillStyle = '#4a3236';
    ctx.fillRect(0, 0, 11 * TILE, 3 * TILE);
    ctx.fillStyle = '#3e3d35';
    ctx.fillRect(11 * TILE, 0, 10 * TILE, 3 * TILE);
    ctx.fillStyle = '#332b36';
    ctx.fillRect(21 * TILE, 0, (COLS - 21) * TILE, 3 * TILE);

    // Subtle warm exposed pixel brick texture patches on the studio walls
    ctx.fillStyle = 'rgba(255, 200, 150, 0.06)';
    for (let by = 6; by < 30; by += 6) {
      for (let bx = 20 + ((by / 6) % 2) * 8; bx < WORLD_W - 20; bx += 18) {
        ctx.fillRect(bx, by, 10, 3);
      }
    }

    // Rich honey-walnut wood wainscoting & dado rail molding
    ctx.fillStyle = '#6e452b';
    ctx.fillRect(0, 34, 21 * TILE, 14);
    ctx.fillStyle = '#52382e';
    ctx.fillRect(21 * TILE, 34, (COLS - 21) * TILE, 14);
    ctx.fillStyle = '#8f5d3c';
    ctx.fillRect(0, 33, WORLD_W, 2);
    for (let wx = 16; wx < WORLD_W - 16; wx += 16) {
      ctx.fillStyle = 'rgba(20, 10, 6, 0.25)';
      ctx.fillRect(wx, 35, 1, 11);
    }
    ctx.fillStyle = '#171324';
    ctx.fillRect(0, 46, WORLD_W, 2);

    // Outer perimeter timber walls (left, right, bottom except foyer doorway x=20..21)
    ctx.fillStyle = '#24191e';
    ctx.fillRect(0, 0, TILE, WORLD_H);
    ctx.fillRect(WORLD_W - TILE, 0, TILE, WORLD_H);
    ctx.fillRect(0, WORLD_H - TILE, 20 * TILE, TILE);
    ctx.fillRect(22 * TILE, WORLD_H - TILE, WORLD_W - 22 * TILE, TILE);
    // Warm wooden top bevel along bottom perimeter wall
    ctx.fillStyle = '#5e4032';
    ctx.fillRect(TILE, WORLD_H - TILE, 19 * TILE, 2);
    ctx.fillRect(22 * TILE, WORLD_H - TILE, WORLD_W - 23 * TILE, 2);
    ctx.fillStyle = '#171324';
    ctx.fillRect(TILE, WORLD_H - TILE - 1, 19 * TILE, 1);
    ctx.fillRect(22 * TILE, WORLD_H - TILE - 1, WORLD_W - 23 * TILE, 1);

    // Warm glass entrance sliding door frame
    ctx.fillStyle = '#ffbd59';
    ctx.fillRect(20 * TILE, WORLD_H - 8, 2 * TILE, 2);
    ctx.fillStyle = '#171324';
    ctx.fillRect(20 * TILE - 2, WORLD_H - TILE, 2, TILE);
    ctx.fillRect(22 * TILE, WORLD_H - TILE, 2, TILE);

    // Panoramic Window in Design Loft (left side)
    this.drawWindow(ctx, 1 * TILE + 6, 6, 3 * TILE + 4, 24, t);
    // Framed Provider HQ Wall Logo Emblem (Claude Crab vs Antigravity Star)!
    if (this.provider === 'agy') {
      drawAgyLogoPlaque(ctx, 10 * TILE + 5, 8, t);
    } else {
      drawClawdLogoPlaque(ctx, 10 * TILE + 5, 8, t);
    }
    // Real-time Wall Clock in Library Nook
    this.drawClock(ctx, 12 * TILE + 12, 18);
    // Cozy Hanging Trailing Plants along the back studio wall!
    const hangPlant = getAsset('plant_hanging');
    if (hangPlant) {
      ctx.drawImage(hangPlant, 4 * TILE + 10, 4);
      ctx.drawImage(hangPlant, 19 * TILE + 6, 4);
      ctx.drawImage(hangPlant, 29 * TILE + 4, 4);
      ctx.drawImage(hangPlant, 33 * TILE + 4, 4);
    }
    // Twinkling Warm String Fairy Lights draped along the top studio wall!
    this.drawFairyLights(ctx, 16, 4, WORLD_W - 32, t);
  }

  drawFairyLights(ctx, x0, y0, width, t) {
    const segW = 48;
    const colors = ['#ffe082', '#ffb37b', '#fff5d6', '#ffbd59'];
    for (let sx = x0; sx < x0 + width; sx += segW) {
      const span = Math.min(segW, x0 + width - sx);
      for (let i = 0; i < span; i += 2) {
        const u = i / span;
        const sag = Math.round(Math.sin(u * Math.PI) * 5);
        ctx.fillStyle = '#2b1e21';
        ctx.fillRect(sx + i, y0 + sag, 2, 1);
      }
      for (let b = 1; b <= 3; b++) {
        const bx = sx + Math.round((span * b) / 4);
        const sag = Math.round(Math.sin((b / 4) * Math.PI) * 5);
        const twinkle = Math.sin(t * 2.4 + bx * 0.25) > -0.35;
        const col = colors[(Math.floor(sx / segW) + b) % colors.length];
        ctx.fillStyle = twinkle ? col : '#8c6943';
        ctx.fillRect(bx, y0 + sag + 1, 2, 2);
        if (twinkle) {
          ctx.fillStyle = 'rgba(255, 224, 130, 0.28)';
          ctx.fillRect(bx - 1, y0 + sag, 4, 4);
        }
      }
    }
  }

  drawPartitionWall(ctx, wall) {
    const x = wall.x * TILE;
    const y = wall.y * TILE;
    const w = wall.w * TILE;
    const h = wall.h * TILE;

    if (wall.orient === 'h') {
      const connL = isWallTile(wall.x - 1, wall.y);
      const connR = isWallTile(wall.x + wall.w, wall.y);
      const extL = connL ? 5 : 0;
      const extR = connR ? 5 : 0;
      const dx = x - extL;
      const dw = w + extL + extR;

      // Cozy walnut-wood & warm amber-glass indie studio divider welded into side walls
      ctx.fillStyle = 'rgba(18, 10, 12, 0.35)';
      ctx.fillRect(dx, y + h - 2, dw, 4);
      ctx.fillStyle = '#171324';
      ctx.fillRect(dx, y + 2, dw, h - 3);
      // Lower warm timber wood panel
      ctx.fillStyle = '#5c3c2e';
      ctx.fillRect(dx + (connL ? 0 : 1), y + 8, dw - (connL ? 0 : 1) - (connR ? 0 : 1), h - 10);
      // Upper warm amber-lit studio transom glass
      ctx.fillStyle = '#b88958';
      ctx.fillRect(dx + (connL ? 0 : 1), y + 3, dw - (connL ? 0 : 1) - (connR ? 0 : 1), 5);
      ctx.fillStyle = '#f2d09b';
      ctx.fillRect(dx + (connL ? 0 : 2), y + 4, dw - (connL ? 0 : 2) - (connR ? 0 : 2), 1);
      // Top honey-wood frame cap
      ctx.fillStyle = '#7d543e';
      ctx.fillRect(dx, y + 2, dw, 1);

      // Clean timber pillar posts at any T-junctions
      for (let tx = wall.x; tx < wall.x + wall.w; tx++) {
        if (isWallTile(tx, wall.y - 1) || isWallTile(tx, wall.y + 1)) {
          const px = tx * TILE + 3;
          ctx.fillStyle = '#171324';
          ctx.fillRect(px, y + 1, 10, h - 2);
          ctx.fillStyle = '#6e4835';
          ctx.fillRect(px + 1, y + 2, 8, h - 4);
          ctx.fillStyle = '#99684c';
          ctx.fillRect(px + 1, y + 2, 8, 2);
        }
      }
    } else {
      const connTop = isWallTile(wall.x, wall.y - 1);
      const connBot = isWallTile(wall.x, wall.y + wall.h);
      const connSideTop = isWallTile(wall.x - 1, wall.y) || isWallTile(wall.x + 1, wall.y);
      const topY = connTop ? y - 2 : (connSideTop ? y + 2 : y);
      const botY = connBot ? y + h + 5 : y + h;
      const vh = botY - topY;

      // Cozy vertical walnut studio separator welded cleanly into top/bottom walls
      ctx.fillStyle = '#171324';
      ctx.fillRect(x + 3, topY, 10, vh);
      ctx.fillStyle = '#5c3c2e';
      ctx.fillRect(x + 4, topY + (connTop ? 0 : 1), 8, vh - (connTop ? 0 : 1) - (connBot ? 0 : 1));
      // Warm golden frosted glass center strip
      ctx.fillStyle = '#a87c52';
      ctx.fillRect(x + 6, topY + 3, 4, Math.max(2, vh - 6));
      ctx.fillStyle = '#e8c48e';
      ctx.fillRect(x + 6, topY + 3, 1, Math.max(2, vh - 6));
      // Corner / junction timber pillar cap
      if (connSideTop) {
        ctx.fillStyle = '#171324';
        ctx.fillRect(x + 3, y + 1, 10, 14);
        ctx.fillStyle = '#6e4835';
        ctx.fillRect(x + 4, y + 2, 8, 12);
        ctx.fillStyle = '#99684c';
        ctx.fillRect(x + 4, y + 2, 8, 2);
      }
    }
  }

  drawWindow(ctx, x, y, w, h, t) {
    ctx.fillStyle = '#171324';
    ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = '#5c4b6e';
    ctx.fillRect(x - 1, y - 1, w + 2, h + 2);

    if (this.theme === 'night') {
      ctx.fillStyle = '#141736';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#1d2252';
      ctx.fillRect(x, y + 10, w, h - 10);
      for (const s of STARS) {
        const sx = x + (s.x % (w - 4)) + 2;
        const sy = y + (s.y % 10) + 2;
        if (Math.sin(t * 2 + s.phase) > -0.2) {
          ctx.fillStyle = '#fff5cc';
          ctx.fillRect(sx, sy, 1, 1);
        }
      }
      ctx.fillStyle = '#ffe89c';
      ctx.fillRect(x + 6, y + 4, 4, 4);
      ctx.fillStyle = '#141736';
      ctx.fillRect(x + 8, y + 4, 2, 3);
    } else if (this.theme === 'sunset') {
      ctx.fillStyle = '#52306b';
      ctx.fillRect(x, y, w, 8);
      ctx.fillStyle = '#c45463';
      ctx.fillRect(x, y + 8, w, 8);
      ctx.fillStyle = '#ff9e59';
      ctx.fillRect(x, y + 16, w, h - 16);
    } else {
      ctx.fillStyle = '#5fb8f5';
      ctx.fillRect(x, y, w, 12);
      ctx.fillStyle = '#99d9ff';
      ctx.fillRect(x, y + 12, w, h - 12);
      const cx = x + Math.floor((t * 3) % Math.max(4, w - 12));
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx, y + 5, 10, 3);
    }

    // Skyline
    const bldgs = [[2, 9, 9], [13, 13, 10], [25, 8, 10], [37, 12, 11]];
    for (const [bx, bh, bw] of bldgs) {
      if (bx + bw > w) continue;
      ctx.fillStyle = this.theme === 'day' ? '#587299' : '#101226';
      ctx.fillRect(x + bx, y + h - bh, bw, bh);
      if (this.theme !== 'day') {
        ctx.fillStyle = '#ffd573';
        for (let wy = y + h - bh + 2; wy < y + h - 2; wy += 4) {
          for (let wx = x + bx + 2; wx < x + bx + bw - 2; wx += 4) {
            ctx.fillRect(wx, wy, 2, 2);
          }
        }
      }
    }
    ctx.fillStyle = '#473a59';
    ctx.fillRect(x + Math.floor(w / 2), y, 2, h);
    ctx.fillStyle = '#876348';
    ctx.fillRect(x - 3, y + h + 1, w + 6, 2);
  }

  drawClock(ctx, cx, cy) {
    const clockImg = getAsset('clock');
    if (clockImg) {
      ctx.drawImage(clockImg, Math.round(cx - 8), Math.round(cy - 14));
      return;
    }
    ctx.fillStyle = '#171324';
    ctx.fillRect(cx - 5, cy - 5, 10, 10);
    ctx.fillStyle = '#f4efe6';
    ctx.fillRect(cx - 4, cy - 4, 8, 8);
    const now = new Date();
    const minA = (now.getMinutes() / 60) * Math.PI * 2 - Math.PI / 2;
    const hrA = ((now.getHours() % 12) / 12) * Math.PI * 2 - Math.PI / 2;
    ctx.fillStyle = '#171324';
    ctx.fillRect(cx, cy, 1, 1);
    ctx.fillRect(Math.round(cx + Math.cos(minA) * 2.5), Math.round(cy + Math.sin(minA) * 2.5), 1, 1);
    ctx.fillStyle = '#e05a5a';
    ctx.fillRect(Math.round(cx + Math.cos(hrA) * 1.8), Math.round(cy + Math.sin(hrA) * 1.8), 1, 1);
  }

  drawLighting(ctx, deskStatus, t) {
    // Diagonal golden sunbeam through the studio window during Day & Sunset
    if (this.theme !== 'night') {
      ctx.save();
      ctx.fillStyle = this.theme === 'sunset'
        ? 'rgba(255, 178, 96, 0.14)'
        : 'rgba(255, 245, 200, 0.11)';
      ctx.beginPath();
      ctx.moveTo(22, 32);
      ctx.lineTo(74, 32);
      ctx.lineTo(132, 138);
      ctx.lineTo(54, 138);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    if (this.theme === 'night') {
      // Cozy lo-fi midnight-plum ambiance (warm, never sterile blue)
      ctx.fillStyle = 'rgba(28, 16, 26, 0.24)';
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    } else if (this.theme === 'sunset') {
      ctx.fillStyle = 'rgba(82, 34, 36, 0.15)';
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    }

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // Warm cozy studio pendant & desk lamp light pools!
    const warmth = this.theme === 'day' ? 0.55 : 1.0;
    const roomLights = [
      { x: 96,  y: 112, r: 54, c: `rgba(255, 198, 108, ${0.20 * warmth})` }, // Design Loft brass lamp
      { x: 248, y: 112, r: 50, c: `rgba(255, 210, 135, ${0.16 * warmth})` }, // Library Nook reading lamp
      { x: 408, y: 104, r: 52, c: `rgba(255, 168, 96, ${0.18 * warmth})` },  // Build Bench amber lamp
      { x: 92,  y: 235, r: 60, c: `rgba(255, 186, 112, ${0.19 * warmth})` }, // Indie Studio warm desk lamps
      { x: 240, y: 240, r: 46, c: `rgba(255, 175, 155, ${0.15 * warmth})` }, // Playtest Lab soft rose lamp
      { x: 408, y: 274, r: 62, c: `rgba(255, 192, 102, ${(0.22 + Math.sin(t * 2) * 0.02) * warmth})` }, // Coffee Lounge warm pendant
      { x: 492, y: 234, r: 46, c: `rgba(255, 107, 157, ${(0.18 + Math.sin(t * 3.1) * 0.03) * warmth})` }, // Retro Arcade neon crimson/pink glow
      { x: 536, y: 236, r: 44, c: `rgba(92, 225, 230, ${(0.16 + Math.cos(t * 2.8) * 0.03) * warmth})` }, // Retro Arcade neon cyan glow
      { x: 520, y: 292, r: 36, c: `rgba(92, 225, 230, ${(0.18 + Math.sin(t * 3) * 0.03) * warmth})` }, // Cafe Lounge Fish Tank glow
    ];

    for (const l of roomLights) {
      const grad = ctx.createRadialGradient(l.x, l.y, 4, l.x, l.y, l.r);
      grad.addColorStop(0, l.c);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(l.x - l.r, l.y - l.r, l.r * 2, l.r * 2);
    }

    // Extra warm golden glow around currently active desks
    for (const d of ZONES.desks) {
      const st = deskStatus.get(d.id);
      if (!st || st === 'off') continue;
      const gx = (d.x + 1.5) * TILE;
      const gy = (d.y + 0.7) * TILE;
      const grad = ctx.createRadialGradient(gx, gy, 3, gx, gy, 38);
      grad.addColorStop(0, 'rgba(255, 215, 140, 0.18)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(gx - 38, gy - 38, 76, 76);
    }

    // Gentle floating warm golden dust motes drifting lazily through the studio
    for (const m of DUST_MOTES) {
      const mx = Math.round(m.x + Math.sin(t * m.speed + m.phase) * 8);
      const my = Math.round(m.y + Math.cos(t * m.speed * 0.7 + m.phase) * 5);
      const alpha = 0.14 + Math.max(0, Math.sin(t * 1.4 + m.phase)) * 0.24;
      ctx.fillStyle = `rgba(255, 235, 185, ${alpha.toFixed(2)})`;
      ctx.fillRect(mx, my, 1, 1);
    }
    ctx.restore();
  }

  // Crisp HiDPI Room Name Plaques (one per wing, colored by role!)
  drawRoomPlaques(ctx) {
    const s = this.scale;
    const fontPx = Math.max(9, Math.round(4.6 * s));
    ctx.font = `700 ${fontPx}px Consolas, "Courier New", monospace`;
    ctx.textBaseline = 'middle';

    for (const room of ROOMS) {
      if (room.id === 'foyer') continue;
      const label = room.label;
      const padX = 5;
      const w = Math.ceil(ctx.measureText(label).width) + padX * 2;
      const h = fontPx + 4;
      const rx = Math.round((room.x + 0.25) * TILE * s);
      // Place top-row room plaques cleanly along the top corridor wall, bottom-row along bottom room top edge
      const ry = room.y < 10
        ? Math.round((room.y * TILE + 1) * s)
        : Math.round(((room.y + room.h) * TILE - 11) * s);

      ctx.fillStyle = 'rgba(14, 12, 24, 0.86)';
      ctx.fillRect(rx - 1, ry - 1, w + 2, h + 2);
      ctx.fillStyle = room.accent;
      ctx.fillRect(rx - 1, ry - 1, 3, h + 2); // role accent bar on left
      ctx.fillStyle = room.accent;
      ctx.fillText(label, rx + padX + 1, Math.round(ry + h / 2) + 0.5);
    }
  }

  drawFishTankTooltip(ctx, fishCount) {
    const tank = FURNITURE.find((f) => f.type === 'fish_tank') || { x: 31, y: 17, w: 3, h: 2 };
    const s = this.scale;
    const fontPx = Math.max(10, Math.round(5.4 * s));
    ctx.font = `700 ${fontPx}px Consolas, "Courier New", monospace`;
    ctx.textBaseline = 'middle';
    const label = `FISH TANK (${fishCount}) · CLICK`;
    const padX = 7;
    const iconW = Math.max(10, Math.round(fontPx * 1.0));
    const bw = Math.ceil(ctx.measureText(label).width) + padX * 2 + iconW + 5;
    const bh = fontPx + 8;
    const cx = Math.round((tank.x + tank.w / 2) * TILE * s);
    const bx = Math.max(6, Math.min(this.cssW - bw - 6, Math.round(cx - bw / 2)));
    const by = Math.round(tank.y * TILE * s) - bh - 8;

    ctx.fillStyle = 'rgba(8, 6, 16, 0.78)';
    ctx.fillRect(bx - 1, by + 1, bw + 4, bh + 3);
    ctx.fillStyle = '#5ce1e6';
    ctx.fillRect(bx - 2, by - 2, bw + 4, bh + 4);
    ctx.fillStyle = '#102d42';
    ctx.fillRect(bx, by, bw, bh);

    // Crisp mini pixel fish icon inside tooltip
    const u = Math.max(1, Math.round(iconW / 8));
    const ix = bx + padX;
    const iy = Math.round(by + (bh - 5 * u) / 2);
    ctx.fillStyle = '#ff7a2f';
    ctx.fillRect(ix, iy + u, 2 * u, 3 * u);
    ctx.fillRect(ix + 2 * u, iy, 5 * u, 5 * u);
    ctx.fillRect(ix + 7 * u, iy + u, u, 3 * u);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ix + 4 * u, iy + u, u, 3 * u);
    ctx.fillStyle = '#171324';
    ctx.fillRect(ix + 6 * u, iy + u, u, u);

    ctx.fillStyle = '#d9fbff';
    ctx.fillText(label, ix + iconW + 4, Math.round(by + bh / 2) + 0.5);
  }

  drawArcadeTooltip(ctx, arcade) {
    const s = this.scale;
    const fontPx = Math.max(10, Math.round(5.4 * s));
    ctx.font = `700 ${fontPx}px Consolas, "Courier New", monospace`;
    ctx.textBaseline = 'middle';
    const label = `${arcade.label || 'RETRO ARCADE'} · PLAY`;
    const padX = 7;
    const iconW = Math.max(10, Math.round(fontPx * 1.0));
    const bw = Math.ceil(ctx.measureText(label).width) + padX * 2 + iconW + 5;
    const bh = fontPx + 8;
    const cx = Math.round((arcade.x + arcade.w / 2) * TILE * s);
    const bx = Math.max(6, Math.min(this.cssW - bw - 6, Math.round(cx - bw / 2)));
    const by = Math.round(arcade.y * TILE * s) - bh - 10;

    const accent = arcade.cabinetStyle === 'snake' ? '#64e38c' : '#5ce1e6';
    const bg = arcade.cabinetStyle === 'snake' ? '#123626' : '#221542';

    ctx.fillStyle = 'rgba(8, 6, 16, 0.8)';
    ctx.fillRect(bx - 1, by + 1, bw + 4, bh + 3);
    ctx.fillStyle = accent;
    ctx.fillRect(bx - 2, by - 2, bw + 4, bh + 4);
    ctx.fillStyle = bg;
    ctx.fillRect(bx, by, bw, bh);

    // Crisp mini pixel joystick icon inside tooltip
    const u = Math.max(1, Math.round(iconW / 8));
    const ix = bx + padX;
    const iy = Math.round(by + (bh - 6 * u) / 2);
    ctx.fillStyle = '#ffbe55';
    ctx.fillRect(ix + 2 * u, iy, 3 * u, 3 * u);
    ctx.fillStyle = '#d8d2eb';
    ctx.fillRect(ix + 3 * u, iy + 3 * u, u, 2 * u);
    ctx.fillStyle = accent;
    ctx.fillRect(ix + u, iy + 5 * u, 6 * u, u);

    ctx.fillStyle = '#fff5e6';
    ctx.fillText(label, ix + iconW + 4, Math.round(by + bh / 2) + 0.5);
  }

  drawAgentHUD(ctx, ent, emphasize, t, placedBubbles = []) {
    const s = this.scale;
    const activeSocial = ent.socialBubble && ent.socialBubble.until > t ? ent.socialBubble : null;
    const badge = activeSocial
      ? (SOCIAL_BUBBLE_STYLE[activeSocial.style] || SOCIAL_BUBBLE_STYLE.chat)
      : (STATUS_BADGE[ent.status] || STATUS_BADGE.idle);
    const cx = Math.round(ent.x * s);
    const footY = Math.round(ent.y * s);
    const headY = Math.round((ent.y - 29) * s);

    ctx.textBaseline = 'middle';

    // Crisp HiDPI nameplate
    const nameFontPx = Math.max(10, Math.round(5.3 * s));
    ctx.font = `700 ${nameFontPx}px Consolas, "Courier New", monospace`;
    const nameStr = ent.name.slice(0, 14);
    const namePadX = 6;
    const nameW = Math.ceil(ctx.measureText(nameStr).width) + namePadX * 2;
    const nameH = nameFontPx + 6;
    const nx = Math.max(4, Math.min(this.cssW - nameW - 4, Math.round(cx - nameW / 2)));
    const ny = Math.round(footY + 4);

    ctx.fillStyle = '#0d0b14';
    ctx.fillRect(nx - 1, ny - 1, nameW + 2, nameH + 2);
    ctx.fillStyle = emphasize ? '#ffbe55' : 'rgba(20, 18, 32, 0.92)';
    ctx.fillRect(nx, ny, nameW, nameH);
    ctx.fillStyle = emphasize ? '#14121f' : '#f7f3eb';
    ctx.fillText(nameStr, nx + namePadX, Math.round(ny + nameH / 2) + 0.5);

    // During a social dialogue, suppress the silent partner's status bubble (unless selected/hovered)
    // so the active speaker's conversation line stands out clearly!
    if (ent.socialLock && !activeSocial && !emphasize) return;

    const showBubble = emphasize || !!activeSocial || !ent.walking || ent.status === 'permission' || ent.status === 'done';
    if (!showBubble) return;

    const bubbleFontPx = Math.max(11, Math.round(5.8 * s));
    ctx.font = `700 ${bubbleFontPx}px Consolas, "Courier New", monospace`;
    const shortDetail = (activeSocial ? activeSocial.text : (ent.detail || badge.icon)).slice(0, 22);
    const label = activeSocial ? `${badge.icon} ${shortDetail}` : `${badge.icon} ${shortDetail}`;
    const padX = 7;
    const maxBw = Math.round(140 * s);
    const textW = Math.ceil(ctx.measureText(label).width);
    const bw = Math.min(maxBw, Math.max(48, textW + padX * 2));
    const bh = bubbleFontPx + 8;
    const floatY = ent.status === 'permission'
      ? Math.round(Math.sin(t * 10) * 3)
      : activeSocial
        ? Math.round(Math.sin(t * 4.5) * 1.5)
        : 0;
    const bx = Math.max(6, Math.min(this.cssW - bw - 6, Math.round(cx - bw / 2)));
    let by = Math.max(6, headY - bh - 5 + floatY);

    // Lightweight bubble de-overlapping: nudge upward if colliding with a previously drawn bubble
    for (let attempt = 0; attempt < 3; attempt++) {
      const collides = placedBubbles.some(
        (r) => bx < r.x + r.w + 4 && bx + bw + 4 > r.x && by < r.y + r.h + 4 && by + bh + 4 > r.y
      );
      if (!collides) break;
      by = Math.max(4, by - (bh + 6));
    }
    placedBubbles.push({ x: bx, y: by, w: bw, h: bh });

    ctx.fillStyle = 'rgba(8, 6, 16, 0.72)';
    ctx.fillRect(bx - 1, by + 1, bw + 4, bh + 3);
    ctx.fillStyle = badge.border;
    ctx.fillRect(bx - 2, by - 2, bw + 4, bh + 4);
    ctx.fillStyle = badge.bg;
    ctx.fillRect(bx, by, bw, bh);

    const ptrX = Math.max(bx + 6, Math.min(bx + bw - 8, cx));
    ctx.fillStyle = badge.border;
    ctx.fillRect(ptrX - 3, by + bh + 2, 6, 2);
    ctx.fillRect(ptrX - 1, by + bh + 4, 2, 2);
    ctx.fillStyle = badge.bg;
    ctx.fillRect(ptrX - 2, by + bh, 4, 2);

    ctx.fillStyle = badge.text;
    ctx.fillText(label, bx + padX, Math.round(by + bh / 2) + 0.5, bw - padX * 2);
  }

  // Crisp 16-bit pixel-art social emotes (zero Unicode emojis)
  drawPixelEmote(ctx, cx, cy, kind, t, u = 1) {
    const x = Math.round(cx - 4 * u);
    const y = Math.round(cy - 3 * u);
    const out = '#171324';

    if (kind === 'heart') {
      ctx.fillStyle = out;
      ctx.fillRect(x + 1 * u, y, 2 * u, 1 * u);
      ctx.fillRect(x + 5 * u, y, 2 * u, 1 * u);
      ctx.fillRect(x, y + 1 * u, 8 * u, 3 * u);
      ctx.fillRect(x + 1 * u, y + 4 * u, 6 * u, 1 * u);
      ctx.fillRect(x + 2 * u, y + 5 * u, 4 * u, 1 * u);
      ctx.fillRect(x + 3 * u, y + 6 * u, 2 * u, 1 * u);
      ctx.fillStyle = '#ff6b8b';
      ctx.fillRect(x + 1 * u, y + 1 * u, 2 * u, 2 * u);
      ctx.fillRect(x + 5 * u, y + 1 * u, 2 * u, 2 * u);
      ctx.fillRect(x + 2 * u, y + 2 * u, 4 * u, 2 * u);
      ctx.fillRect(x + 3 * u, y + 4 * u, 2 * u, 1 * u);
      ctx.fillStyle = '#ffd1dc';
      ctx.fillRect(x + 1 * u, y + 1 * u, 1 * u, 1 * u);
      return;
    }

    if (kind === 'spark') {
      const pulse = Math.floor(t * 6) % 2 === 0;
      const c1 = pulse ? '#ffe484' : '#ffbd59';
      const c2 = '#ffffff';
      ctx.fillStyle = out;
      ctx.fillRect(x + 3 * u, y, 2 * u, 7 * u);
      ctx.fillRect(x, y + 2 * u, 8 * u, 3 * u);
      ctx.fillStyle = c1;
      ctx.fillRect(x + 3 * u, y + 1 * u, 2 * u, 5 * u);
      ctx.fillRect(x + 1 * u, y + 3 * u, 6 * u, 1 * u);
      ctx.fillStyle = c2;
      ctx.fillRect(x + 3 * u, y + 3 * u, 2 * u, 1 * u);
      return;
    }

    if (kind === 'coffee') {
      ctx.fillStyle = out;
      ctx.fillRect(x + 1 * u, y + 2 * u, 6 * u, 5 * u);
      ctx.fillRect(x + 6 * u, y + 3 * u, 2 * u, 3 * u);
      ctx.fillStyle = '#f5e9d7';
      ctx.fillRect(x + 2 * u, y + 3 * u, 4 * u, 3 * u);
      ctx.fillStyle = '#6b3e26';
      ctx.fillRect(x + 2 * u, y + 3 * u, 4 * u, 1 * u);
      const steamX = Math.floor(t * 4) % 2 === 0 ? 2 : 3;
      ctx.fillStyle = 'rgba(255, 244, 224, 0.85)';
      ctx.fillRect(x + steamX * u, y, 1 * u, 2 * u);
      ctx.fillRect(x + (steamX + 2) * u, y + 1 * u, 1 * u, 1 * u);
      return;
    }

    if (kind === 'sync') {
      ctx.fillStyle = out;
      ctx.fillRect(x + 2 * u, y, 4 * u, 7 * u);
      ctx.fillRect(x + 1 * u, y + 1 * u, 6 * u, 5 * u);
      ctx.fillStyle = Math.floor(t * 5) % 2 === 0 ? '#ffbd59' : '#5ce1e6';
      ctx.fillRect(x + 3 * u, y + 1 * u, 2 * u, 5 * u);
      ctx.fillRect(x + 2 * u, y + 2 * u, 4 * u, 3 * u);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x + 3 * u, y + 3 * u, 2 * u, 1 * u);
      return;
    }

    // Default: cozy pixel chat bubble with animated dots
    ctx.fillStyle = out;
    ctx.fillRect(x, y, 9 * u, 6 * u);
    ctx.fillRect(x + 2 * u, y + 6 * u, 2 * u, 1 * u);
    ctx.fillStyle = '#f7efe3';
    ctx.fillRect(x + 1 * u, y + 1 * u, 7 * u, 4 * u);
    const activeDot = Math.floor(t * 4) % 3;
    for (let d = 0; d < 3; d++) {
      ctx.fillStyle = d === activeDot ? '#d97b38' : '#7d6250';
      ctx.fillRect(x + (2 + d * 2) * u, y + 2 * u, 1 * u, 1 * u);
    }
  }

  // Subtle floor pixel connector between collaborating / chatting teammates
  drawInteractionLinks(ctx, socialLinks, t) {
    for (const link of socialLinks) {
      const { a, b, type } = link;
      const color = type === 'desk_visit'
        ? 'rgba(255, 189, 89, 0.55)'
        : type === 'huddle'
          ? 'rgba(200, 155, 255, 0.55)'
          : 'rgba(232, 176, 116, 0.5)';
      const hi = type === 'desk_visit' ? '#ffe099' : type === 'huddle' ? '#e7d1ff' : '#fff0db';

      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 4) continue;
      const steps = Math.max(3, Math.floor(dist / 5));
      const pulseStep = Math.floor(t * 7) % steps;

      for (let i = 1; i < steps; i++) {
        const frac = i / steps;
        const px = Math.round(a.x + dx * frac);
        const py = Math.round(a.y + dy * frac - 2);
        const isPip = i === pulseStep;
        ctx.fillStyle = isPip ? hi : color;
        ctx.fillRect(px, py, isPip ? 2 : 1, isPip ? 2 : 1);
      }
    }
  }

  // Tiny floating pixel emote centered above interacting agents
  drawInteractionMidEmotes(ctx, socialLinks, t) {
    for (const link of socialLinks) {
      const { a, b, emote } = link;
      const mx = Math.round((a.x + b.x) / 2);
      const my = Math.round(Math.min(a.y, b.y) - 22 + Math.sin(t * 5) * 1.5);
      this.drawPixelEmote(ctx, mx, my, emote || 'chat', t, 1);
    }
  }

  // Parabolic flying pixel envelopes / handoff packets between agents
  updateAndDrawPackets(ctx, dt, t) {
    const labels = [];

    for (let i = this.packets.length - 1; i >= 0; i--) {
      const p = this.packets[i];
      p.age += dt;
      if (p.toEnt) {
        p.x1 = p.toEnt.x;
        p.y1 = p.toEnt.y - 12;
      }
      const prog = Math.min(1, p.age / p.dur);
      const ease = prog < 0.5 ? 2 * prog * prog : 1 - Math.pow(-2 * prog + 2, 2) / 2;
      const cx = p.x0 + (p.x1 - p.x0) * ease;
      const baseY = p.y0 + (p.y1 - p.y0) * ease;
      const cy = baseY - Math.sin(prog * Math.PI) * p.arcH;

      p.trail.push({ x: cx, y: cy });
      if (p.trail.length > 8) p.trail.shift();

      const palette = PACKET_COLORS[p.kind] || PACKET_COLORS.handoff;

      // Pixel trail dots
      for (let k = 0; k < p.trail.length - 1; k++) {
        const tp = p.trail[k];
        const alpha = ((k + 1) / p.trail.length) * 0.65;
        ctx.fillStyle = palette.fill;
        ctx.globalAlpha = alpha;
        ctx.fillRect(Math.round(tp.x), Math.round(tp.y), 2, 2);
      }
      ctx.globalAlpha = 1;

      // Crisp 7x5 pixel envelope / packet with dark outline
      const ex = Math.round(cx - 3);
      const ey = Math.round(cy - 2);
      ctx.fillStyle = '#171324';
      ctx.fillRect(ex - 1, ey - 1, 9, 7);
      ctx.fillStyle = palette.fill;
      ctx.fillRect(ex, ey, 7, 5);
      ctx.fillStyle = palette.trim;
      ctx.fillRect(ex + 1, ey, 5, 1);
      ctx.fillRect(ex + 2, ey + 1, 3, 1);
      ctx.fillRect(ex + 3, ey + 2, 1, 1);

      if (p.label && prog > 0.12 && prog < 0.88) {
        labels.push({ x: cx, y: cy - 8, label: p.label, color: palette.trim, border: palette.fill });
      }

      if (prog >= 1) {
        this.spawnPixelSparks(p.x1, p.y1, palette.fill, 6);
        this.packets.splice(i, 1);
      }
    }

    // Update & draw pixel sparks from packet arrivals
    for (let i = this.pixelSparks.length - 1; i >= 0; i--) {
      const sp = this.pixelSparks[i];
      sp.life -= dt;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vy += 45 * dt;
      if (sp.life <= 0) {
        this.pixelSparks.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = Math.max(0, sp.life / sp.maxLife);
      ctx.fillStyle = sp.color;
      ctx.fillRect(Math.round(sp.x), Math.round(sp.y), 2, 2);
      ctx.globalAlpha = 1;
    }

    return labels;
  }

  drawPacketLabels(ctx, labels) {
    if (!labels || labels.length === 0) return;
    const s = this.scale;
    const fontPx = Math.max(9, Math.round(4.4 * s));
    ctx.font = `700 ${fontPx}px Consolas, "Courier New", monospace`;
    ctx.textBaseline = 'middle';
    for (const item of labels) {
      const pad = 4;
      const w = Math.ceil(ctx.measureText(item.label).width) + pad * 2;
      const h = fontPx + 4;
      const rx = Math.round(item.x * s - w / 2);
      const ry = Math.round(item.y * s - h / 2);
      ctx.fillStyle = item.border;
      ctx.fillRect(rx - 1, ry - 1, w + 2, h + 2);
      ctx.fillStyle = '#191422';
      ctx.fillRect(rx, ry, w, h);
      ctx.fillStyle = item.color;
      ctx.fillText(item.label, rx + pad, Math.round(ry + h / 2) + 0.5);
    }
  }

  updateAndDrawParticles(ctx, dt, t = 0) {
    const s = this.scale;
    const fontPx = Math.max(11, Math.round(6.2 * s));
    ctx.font = `700 ${fontPx}px Consolas, "Courier New", monospace`;
    ctx.textBaseline = 'middle';
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.y += p.vy * dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      const pxX = Math.round(p.x * s);
      const pxY = Math.round(p.y * s);
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      let textOffsetX = 0;
      if (p.icon) {
        const u = Math.max(1, Math.round(s * 0.75));
        this.drawPixelEmote(ctx, pxX, pxY, p.icon, t, u);
        textOffsetX = 7 * u;
      }
      if (p.text) {
        ctx.fillStyle = '#0d0b14';
        ctx.fillText(p.text, pxX + textOffsetX + 1, pxY + 1);
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, pxX + textOffsetX, pxY);
      }
      ctx.globalAlpha = 1;
    }
  }
}
