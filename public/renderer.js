// Crisp 2D Pixel Art 6-Wing Role-Based Office Renderer (HiDPI text overlays + 60fps)
import { TILE, COLS, ROWS, WORLD_W, WORLD_H, ROOMS, PARTITION_WALLS, FURNITURE, ZONES } from './office-map.js';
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
  drawPlant,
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

const STARS = Array.from({ length: 18 }, (_, i) => ({
  x: (i * 41 + 9) % 100,
  y: (i * 17 + 4) % 18,
  phase: i * 0.9,
}));

export class OfficeRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.offscreen = document.createElement('canvas');
    this.offscreen.width = WORLD_W;
    this.offscreen.height = WORLD_H;
    this.octx = this.offscreen.getContext('2d');
    this.octx.imageSmoothingEnabled = false;

    this.theme = 'night';
    this.scale = 2;
    this.dpr = window.devicePixelRatio || 1;
    this.cssW = WORLD_W * 2;
    this.cssH = WORLD_H * 2;
    this.particles = [];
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

  spawnParticle(x, y, text, color) {
    this.particles.push({ x, y, vy: -12, life: 1.5, maxLife: 1.5, text, color });
  }

  render(state) {
    const { entities, cat, selectedId, hoveredId, t, dt } = state;
    const ctx = this.octx;
    ctx.imageSmoothingEnabled = false;

    // 1. Role-themed flooring per wing + central hallway
    this.drawFloors(ctx);
    // 2. Perimeter walls, top windows & wall-mounted role boards
    this.drawOuterWalls(ctx, t);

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

    // Neon sign on Coding Studio glass divider (drawn just above divider)
    for (const item of FURNITURE) {
      if (item.type === 'neon_sign') {
        drawList.push({
          sortY: (item.y + item.h) * TILE + 1,
          draw: () => drawNeonSign(ctx, item.x * TILE, item.y * TILE, t),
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
            case 'arcade':         drawArcade(ctx, fx, fy, t); break;
            case 'plant':          drawPlant(ctx, fx, fy, t); break;
          }
        },
      });
    }

    if (cat) {
      drawList.push({
        sortY: cat.y,
        draw: () => drawOfficeCat(ctx, cat.x, cat.y, cat.state, t),
      });
    }

    for (const ent of entities) {
      drawList.push({
        sortY: ent.y,
        draw: () => {
          const seated = ent.atDestination && !ent.walking && ent.seated;
          drawCharacter(ctx, ent.x, ent.y, {
            styleIndex: ent.avatarIndex,
            facing: ent.facing,
            walking: ent.walking,
            seated,
            typing: seated && ['coding', 'terminal', 'browsing', 'reading', 'planning'].includes(ent.status),
            coffee: !ent.walking && (ent.status === 'idle' || ent.status === 'done'),
            waving: ent.status === 'permission',
            selected: ent.id === selectedId,
            hovered: ent.id === hoveredId,
            t,
          });
        },
      });
    }

    drawList.sort((a, b) => a.sortY - b.sortY);
    for (const item of drawList) item.draw();

    // 4. Role-colored ambient lighting pools
    this.drawLighting(ctx, deskStatus, t);

    // 5. Blit crisp 512x320 pixel-art scene to HiDPI display canvas
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.imageSmoothingEnabled = false;
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.ctx.drawImage(this.offscreen, 0, 0, this.canvas.width, this.canvas.height);

    // 6. Render razor-sharp HiDPI overlays (room plaques, nameplates, speech bubbles, particles)
    this.ctx.save();
    this.ctx.scale(this.dpr, this.dpr);
    this.drawRoomPlaques(this.ctx);
    for (const ent of entities) {
      this.drawAgentHUD(this.ctx, ent, ent.id === selectedId || ent.id === hoveredId, t);
    }
    this.updateAndDrawParticles(this.ctx, dt);
    this.ctx.restore();
  }

  drawFloors(ctx) {
    // Base central hallway (warm stone-oak corridor)
    for (let ty = 3; ty < ROWS; ty++) {
      for (let tx = 0; tx < COLS; tx++) {
        const pxX = tx * TILE;
        const pxY = ty * TILE;
        ctx.fillStyle = (tx + ty) % 2 === 0 ? '#5b5263' : '#534a5c';
        ctx.fillRect(pxX, pxY, TILE, TILE);
        ctx.fillStyle = 'rgba(255,255,255,0.03)';
        ctx.fillRect(pxX, pxY, TILE, 1);
      }
    }

    // Paint each wing with its own distinct role-themed floor texture
    for (const room of ROOMS) {
      for (let ty = room.y; ty < room.y + room.h; ty++) {
        for (let tx = room.x; tx < room.x + room.w; tx++) {
          const pxX = tx * TILE;
          const pxY = ty * TILE;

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

    // 4. Coding Studio subtle cyan LED floor trim along left & bottom edge
    ctx.fillStyle = 'rgba(92, 225, 230, 0.35)';
    ctx.fillRect(1 * TILE + 1, 13 * TILE, 1, 6 * TILE - 2);
    ctx.fillRect(1 * TILE + 1, 18 * TILE + 13, 10 * TILE - 2, 1);

    // 5. Cafe Lounge Cozy Woven Rug (under sofa & office cat)
    const rx = 23 * TILE + 6;
    const ry = 15 * TILE + 6;
    const rw = 5 * TILE;
    const rh = 3 * TILE + 4;
    ctx.fillStyle = '#733144';
    ctx.fillRect(rx, ry, rw, rh);
    ctx.fillStyle = '#9e475e';
    ctx.fillRect(rx + 3, ry + 3, rw - 6, rh - 6);
    ctx.fillStyle = '#d99a5b';
    ctx.fillRect(rx + 5, ry + 5, rw - 10, 1);
    ctx.fillRect(rx + 5, ry + rh - 6, rw - 10, 1);

    // 6. Main Entrance Welcome Mat in Foyer
    ctx.fillStyle = '#3b2b20';
    ctx.fillRect(20 * TILE + 1, 18 * TILE + 4, 2 * TILE - 2, 10);
    ctx.fillStyle = '#b57b4a';
    ctx.fillRect(20 * TILE + 3, 18 * TILE + 6, 2 * TILE - 6, 6);
  }

  drawOuterWalls(ctx, t) {
    // Top Back Wall (rows 0..2 = 48px high), subtly tinted per top wing!
    // Architect Suite wall (warm charcoal/wood)
    ctx.fillStyle = '#30273b';
    ctx.fillRect(0, 0, 11 * TILE, 3 * TILE);
    // Research Lab wall (deep olive-slate)
    ctx.fillStyle = '#283638';
    ctx.fillRect(11 * TILE, 0, 10 * TILE, 3 * TILE);
    // DevOps Bunker wall (cold steel)
    ctx.fillStyle = '#1f2536';
    ctx.fillRect(21 * TILE, 0, 11 * TILE, 3 * TILE);

    // Wainscoting / lower wall molding
    ctx.fillStyle = '#4f3728';
    ctx.fillRect(0, 34, 21 * TILE, 14);
    ctx.fillStyle = '#2d354a';
    ctx.fillRect(21 * TILE, 34, 11 * TILE, 14);
    ctx.fillStyle = '#171324';
    ctx.fillRect(0, 46, WORLD_W, 2);

    // Outer perimeter walls (left, right, bottom except foyer doorway x=20..21)
    ctx.fillStyle = '#1b1729';
    ctx.fillRect(0, 0, TILE, WORLD_H);
    ctx.fillRect(WORLD_W - TILE, 0, TILE, WORLD_H);
    ctx.fillRect(0, WORLD_H - 12, 20 * TILE, 12);
    ctx.fillRect(22 * TILE, WORLD_H - 12, WORLD_W - 22 * TILE, 12);

    // Entrance glass sliding door frame
    ctx.fillStyle = '#5ce1e6';
    ctx.fillRect(20 * TILE, WORLD_H - 6, 2 * TILE, 2);
    ctx.fillStyle = '#171324';
    ctx.fillRect(20 * TILE - 2, WORLD_H - 12, 2, 12);
    ctx.fillRect(22 * TILE, WORLD_H - 12, 2, 12);

    // Panoramic Window in Architect Suite (left side)
    this.drawWindow(ctx, 1 * TILE + 6, 6, 3 * TILE + 4, 24, t);
    // Real-time Wall Clock in Research Lab
    this.drawClock(ctx, 12 * TILE + 12, 18);
    // Industrial Cooling Vent in DevOps Bunker
    ctx.fillStyle = '#121621';
    ctx.fillRect(28 * TILE + 6, 8, 22, 14);
    ctx.fillStyle = '#3b4661';
    for (let vy = 10; vy < 21; vy += 3) {
      ctx.fillRect(28 * TILE + 8, vy, 18, 1);
    }
  }

  drawPartitionWall(ctx, wall) {
    const x = wall.x * TILE;
    const y = wall.y * TILE;
    const w = wall.w * TILE;
    const h = wall.h * TILE;

    if (wall.orient === 'h') {
      // Crisp horizontal glass-and-frame office divider
      ctx.fillStyle = 'rgba(8, 6, 16, 0.35)';
      ctx.fillRect(x, y + h - 2, w, 4);
      ctx.fillStyle = '#171324';
      ctx.fillRect(x, y + 2, w, h - 3);
      // Lower solid wall panel
      ctx.fillStyle = '#3b3552';
      ctx.fillRect(x + 1, y + 8, w - 2, h - 10);
      // Upper frosted glass transom pane
      ctx.fillStyle = '#6da6bd';
      ctx.fillRect(x + 1, y + 3, w - 2, 5);
      ctx.fillStyle = '#a4dcf0';
      ctx.fillRect(x + 2, y + 4, w - 4, 1);
      // Top frame cap
      ctx.fillStyle = '#595175';
      ctx.fillRect(x, y + 2, w, 1);
    } else {
      // Crisp vertical room separator wall
      ctx.fillStyle = '#171324';
      ctx.fillRect(x + 3, y, 10, h);
      ctx.fillStyle = '#3b3552';
      ctx.fillRect(x + 4, y, 8, h);
      // Frosted glass center strip
      ctx.fillStyle = '#5c8a9e';
      ctx.fillRect(x + 6, y + 2, 4, h - 4);
      ctx.fillStyle = '#8ec7db';
      ctx.fillRect(x + 6, y + 2, 1, h - 4);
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
    if (this.theme === 'day') return;

    ctx.fillStyle = this.theme === 'night'
      ? 'rgba(13, 14, 38, 0.30)'
      : 'rgba(60, 26, 42, 0.18)';
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // Role-themed ambient glow spots
    const roomLights = [
      { x: 96,  y: 112, r: 44, c: 'rgba(255, 195, 95, 0.16)' }, // Architect brass lamp
      { x: 248, y: 112, r: 42, c: 'rgba(92, 225, 230, 0.14)' }, // Research globe/docs
      { x: 408, y: 104, r: 48, c: 'rgba(255, 146, 72, 0.16)' }, // DevOps console & servers
      { x: 92,  y: 235, r: 52, c: 'rgba(100, 227, 140, 0.16)' },// Coding Studio RGB glow
      { x: 240, y: 240, r: 40, c: 'rgba(255, 107, 157, 0.14)' },// QA Lab bench
      { x: 420, y: 240, r: 52, c: `rgba(255, 185, 95, ${0.16 + Math.sin(t * 2) * 0.02})` }, // Cafe warm lamp
    ];

    for (const l of roomLights) {
      const grad = ctx.createRadialGradient(l.x, l.y, 4, l.x, l.y, l.r);
      grad.addColorStop(0, l.c);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(l.x - l.r, l.y - l.r, l.r * 2, l.r * 2);
    }

    // Extra glow around currently occupied desks
    for (const d of ZONES.desks) {
      const st = deskStatus.get(d.id);
      if (!st || st === 'off') continue;
      const gx = (d.x + 1.5) * TILE;
      const gy = (d.y + 0.7) * TILE;
      const grad = ctx.createRadialGradient(gx, gy, 3, gx, gy, 34);
      grad.addColorStop(0, 'rgba(120, 235, 180, 0.16)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(gx - 34, gy - 34, 68, 68);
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

  drawAgentHUD(ctx, ent, emphasize, t) {
    const s = this.scale;
    const badge = STATUS_BADGE[ent.status] || STATUS_BADGE.idle;
    const cx = Math.round(ent.x * s);
    const footY = Math.round(ent.y * s);
    const headY = Math.round((ent.y - 24) * s);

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

    const showBubble = emphasize || !ent.walking || ent.status === 'permission' || ent.status === 'done';
    if (!showBubble) return;

    const bubbleFontPx = Math.max(11, Math.round(5.8 * s));
    ctx.font = `700 ${bubbleFontPx}px Consolas, "Courier New", monospace`;
    const shortDetail = (ent.detail || badge.icon).slice(0, 22);
    const label = `${badge.icon} ${shortDetail}`;
    const padX = 7;
    const maxBw = Math.round(135 * s);
    const textW = Math.ceil(ctx.measureText(label).width);
    const bw = Math.min(maxBw, Math.max(48, textW + padX * 2));
    const bh = bubbleFontPx + 8;
    const floatY = ent.status === 'permission' ? Math.round(Math.sin(t * 10) * 3) : 0;
    const bx = Math.max(6, Math.min(this.cssW - bw - 6, Math.round(cx - bw / 2)));
    const by = Math.max(6, headY - bh - 5 + floatY);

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

  updateAndDrawParticles(ctx, dt) {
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
      ctx.fillStyle = '#0d0b14';
      ctx.fillText(p.text, pxX + 1, pxY + 1);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, pxX, pxY);
      ctx.globalAlpha = 1;
    }
  }
}
