// Crisp 2D Pixel Art Office Scene Renderer (60fps, Y-sorted, Dynamic Lighting)
import { TILE, COLS, ROWS, WORLD_W, WORLD_H, FURNITURE, ZONES } from './office-map.js';
import {
  drawCharacter,
  drawOfficeCat,
  drawDesk,
  drawChair,
  drawBookshelf,
  drawSideBookshelf,
  drawWhiteboard,
  drawServerRack,
  drawCoffeeBar,
  drawSofa,
  drawArcade,
  drawPlant,
  drawWaterCooler,
} from './sprites.js';

const STATUS_BADGE = {
  coding: { bg: '#163d28', border: '#64e38c', text: '#a3ffbe', icon: '</>' },
  reading: { bg: '#143847', border: '#5ce1e6', text: '#a8f9ff', icon: 'BOOK' },
  terminal: { bg: '#47300f', border: '#ffbe55', text: '#ffe199', icon: '$_' },
  browsing: { bg: '#1d325c', border: '#6ea8ff', text: '#c2dbff', icon: 'WEB' },
  planning: { bg: '#331d52', border: '#b388ff', text: '#e3d1ff', icon: 'PLAN' },
  meeting: { bg: '#331d52', border: '#b388ff', text: '#e3d1ff', icon: 'TEAM' },
  thinking: { bg: '#2b2645', border: '#9c92d4', text: '#dbd6ff', icon: '...' },
  permission: { bg: '#5c141d', border: '#ff595e', text: '#ffb8bd', icon: '! OK' },
  error: { bg: '#5c141d', border: '#ff595e', text: '#ffb8bd', icon: 'ERR!' },
  done: { bg: '#1a4a2b', border: '#64e38c', text: '#c4ffd6', icon: 'OK' },
  idle: { bg: '#332b24', border: '#b89674', text: '#f0dec8', icon: 'CAFE' },
  leaving: { bg: '#2c2936', border: '#8b83a8', text: '#d8d2eb', icon: 'BYE' },
};

const STARS = Array.from({ length: 24 }, (_, i) => ({
  x: (i * 47 + 13) % 300,
  y: (i * 19 + 5) % 24,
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

    this.theme = 'night'; // 'night' | 'sunset' | 'day'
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
    this.particles.push({
      x,
      y,
      vy: -12,
      life: 1.5,
      maxLife: 1.5,
      text,
      color,
    });
  }

  render(state) {
    const { entities, cat, selectedId, hoveredId, t, dt } = state;
    const ctx = this.octx;
    ctx.imageSmoothingEnabled = false;

    // 1. Floor & Walls
    this.drawFloor(ctx);
    this.drawWallsAndWindows(ctx, t);

    // 2. Determine which desks / server racks are currently active
    const deskStatus = new Map();
    let serverActive = false;
    for (const ent of entities) {
      if (ent.assignedDesk !== null && ent.atDestination && !ent.walking) {
        deskStatus.set(ent.assignedDesk, ent.status);
      }
      if (ent.status === 'terminal') serverActive = true;
    }

    // 3. Draw floor-level chairs & sofa base before Y-sorting
    for (const d of ZONES.desks) {
      drawChair(ctx, (d.chair.x + 0.5) * TILE, (d.chair.y + 0.5) * TILE);
    }

    // 4. Build Y-sorted draw queue (furniture + characters + office cat)
    const drawList = [];

    for (const item of FURNITURE) {
      const fx = item.x * TILE;
      const fy = item.y * TILE;
      const sortY = (item.y + item.h) * TILE - (item.type === 'sofa' ? 14 : 2);
      drawList.push({
        sortY,
        draw: () => {
          switch (item.type) {
            case 'desk':
              drawDesk(ctx, fx, fy, deskStatus.get(item.deskId) || 'off', t);
              break;
            case 'bookshelf':
              drawBookshelf(ctx, fx, fy);
              break;
            case 'bookshelf_side':
              drawSideBookshelf(ctx, fx, fy);
              break;
            case 'whiteboard':
              drawWhiteboard(ctx, fx, fy, t);
              break;
            case 'server_rack':
              drawServerRack(ctx, fx, fy, serverActive, t, item.y);
              break;
            case 'coffee_bar':
              drawCoffeeBar(ctx, fx, fy, t);
              break;
            case 'sofa':
              drawSofa(ctx, fx, fy);
              break;
            case 'arcade':
              drawArcade(ctx, fx, fy, t);
              break;
            case 'plant':
              drawPlant(ctx, fx, fy, t);
              break;
            case 'water_cooler':
              drawWaterCooler(ctx, fx, fy, t);
              break;
          }
        },
      });
    }

    // Office Cat
    if (cat) {
      drawList.push({
        sortY: cat.y,
        draw: () => drawOfficeCat(ctx, cat.x, cat.y, cat.state, t),
      });
    }

    // Pixel Agents
    for (const ent of entities) {
      drawList.push({
        sortY: ent.y,
        draw: () => {
          const isWorkingAtDesk = ent.atDestination && !ent.walking && ent.seated;
          drawCharacter(ctx, ent.x, ent.y, {
            styleIndex: ent.avatarIndex,
            facing: ent.facing,
            walking: ent.walking,
            seated: isWorkingAtDesk,
            typing: isWorkingAtDesk && ['coding', 'terminal', 'browsing', 'reading'].includes(ent.status),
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

    // 5. Ambient Cozy Lighting Overlay (Night / Sunset / Day)
    this.drawLighting(ctx, deskStatus, t);

    // 6. Blit crisp 512x320 pixel-art buffer onto high-DPI display canvas
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.imageSmoothingEnabled = false;
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.ctx.drawImage(this.offscreen, 0, 0, this.canvas.width, this.canvas.height);

    // 7. Render razor-sharp HD-DPI overlays (zone labels, nameplates, speech bubbles, particles)
    this.ctx.save();
    this.ctx.scale(this.dpr, this.dpr);
    this.drawZoneLabels(this.ctx);
    for (const ent of entities) {
      this.drawAgentHUD(this.ctx, ent, ent.id === selectedId || ent.id === hoveredId, t);
    }
    this.updateAndDrawParticles(this.ctx, dt);
    this.ctx.restore();
  }

  drawFloor(ctx) {
    // Base warm oak wooden planks
    for (let ty = 4; ty < ROWS; ty++) {
      for (let tx = 0; tx < COLS; tx++) {
        const pxX = tx * TILE;
        const pxY = ty * TILE;

        // Server room cool tile zone (right side, top half)
        if (tx >= 27 && ty >= 4 && ty <= 11) {
          ctx.fillStyle = (tx + ty) % 2 === 0 ? '#2b3042' : '#252a3b';
          ctx.fillRect(pxX, pxY, TILE, TILE);
          ctx.fillStyle = 'rgba(255,255,255,0.03)';
          ctx.fillRect(pxX, pxY, TILE, 1);
          continue;
        }

        // Cozy Lounge carpet zone (bottom right)
        if (tx >= 21 && tx <= 30 && ty >= 12 && ty <= 18) {
          ctx.fillStyle = (tx + ty) % 2 === 0 ? '#3a334f' : '#352e4a';
          ctx.fillRect(pxX, pxY, TILE, TILE);
          continue;
        }

        // Warm indie wood plank floorboards
        const alt = (tx + (ty % 2)) % 3;
        ctx.fillStyle = alt === 0 ? '#7d563c' : alt === 1 ? '#754f36' : '#825b40';
        ctx.fillRect(pxX, pxY, TILE, TILE);
        // Horizontal plank seams
        ctx.fillStyle = '#5c3c27';
        ctx.fillRect(pxX, pxY + 7, TILE, 1);
        ctx.fillRect(pxX, pxY + 15, TILE, 1);
        // Staggered vertical plank joints
        ctx.fillRect(pxX + ((ty % 2) * 8), pxY, 1, 7);
        ctx.fillRect(pxX + (((ty + 1) % 2) * 8 + 4) % 16, pxY + 8, 1, 7);
      }
    }

    // Woven Cozy Lounge Rug (under sofa & cat!)
    const rx = 21 * TILE + 4;
    const ry = 14 * TILE + 6;
    const rw = 6 * TILE + 8;
    const rh = 4 * TILE;
    ctx.fillStyle = '#733144';
    ctx.fillRect(rx, ry, rw, rh);
    ctx.fillStyle = '#9e475e';
    ctx.fillRect(rx + 3, ry + 3, rw - 6, rh - 6);
    ctx.fillStyle = '#d99a5b';
    ctx.fillRect(rx + 5, ry + 5, rw - 10, 1);
    ctx.fillRect(rx + 5, ry + rh - 6, rw - 10, 1);

    // Entrance Welcome Mat at bottom center
    ctx.fillStyle = '#3b2b20';
    ctx.fillRect(14 * TILE, 18 * TILE + 6, 3 * TILE, 10);
    ctx.fillStyle = '#b57b4a';
    ctx.fillRect(14 * TILE + 2, 18 * TILE + 8, 3 * TILE - 4, 6);
  }

  drawWallsAndWindows(ctx, t) {
    // Top Back Wall (rows 0..3 = 64px high)
    ctx.fillStyle = '#2d283e';
    ctx.fillRect(0, 0, WORLD_W, 4 * TILE);
    // Wainscoting wood trim on lower back wall
    ctx.fillStyle = '#4f3728';
    ctx.fillRect(0, 44, WORLD_W, 20);
    ctx.fillStyle = '#6b4b37';
    ctx.fillRect(0, 44, WORLD_W, 2);
    ctx.fillStyle = '#171324';
    ctx.fillRect(0, 62, WORLD_W, 2);

    // Side & bottom outer borders
    ctx.fillStyle = '#1f1b2e';
    ctx.fillRect(0, 0, TILE, WORLD_H);
    ctx.fillRect(WORLD_W - TILE, 0, TILE, WORLD_H);
    // Bottom wall left & right of entrance door
    ctx.fillRect(0, WORLD_H - 10, 14 * TILE, 10);
    ctx.fillRect(17 * TILE, WORLD_H - 10, WORLD_W - 17 * TILE, 10);

    // Entrance glass door frame
    ctx.fillStyle = '#5ce1e6';
    ctx.fillRect(14 * TILE, WORLD_H - 6, 3 * TILE, 2);
    ctx.fillStyle = '#171324';
    ctx.fillRect(14 * TILE - 2, WORLD_H - 10, 2, 10);
    ctx.fillRect(17 * TILE, WORLD_H - 10, 2, 10);

    // Two Panoramic Indie Windows on the back wall
    this.drawWindow(ctx, 4 * TILE, 10, 6 * TILE, 30, t);
    this.drawWindow(ctx, 12 * TILE, 10, 6 * TILE, 30, t);

    // Framed Indie Pixel Poster between windows
    ctx.fillStyle = '#171324';
    ctx.fillRect(10 * TILE + 8, 12, 16, 20);
    ctx.fillStyle = '#ffbe55';
    ctx.fillRect(10 * TILE + 9, 13, 14, 18);
    ctx.fillStyle = '#e05a84';
    ctx.fillRect(10 * TILE + 11, 16, 10, 6);
    ctx.fillStyle = '#2b2442';
    ctx.fillRect(10 * TILE + 12, 24, 8, 5);

    // Real-time Pixel Wall Clock above Water Cooler
    this.drawClock(ctx, 19 * TILE + 6, 18);
  }

  drawWindow(ctx, x, y, w, h, t) {
    // Frame
    ctx.fillStyle = '#171324';
    ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = '#5c4b6e';
    ctx.fillRect(x - 1, y - 1, w + 2, h + 2);

    // Sky gradient based on lighting theme
    if (this.theme === 'night') {
      ctx.fillStyle = '#141736';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#1d2252';
      ctx.fillRect(x, y + 12, w, h - 12);
      // Twinkling stars
      for (const s of STARS) {
        const sx = x + (s.x % (w - 4)) + 2;
        const sy = y + (s.y % 14) + 2;
        if (Math.sin(t * 2 + s.phase) > -0.2) {
          ctx.fillStyle = '#fff5cc';
          ctx.fillRect(sx, sy, 1, 1);
        }
      }
      // Crescent moon in first window
      if (x < 100) {
        ctx.fillStyle = '#ffe89c';
        ctx.fillRect(x + 12, y + 5, 5, 5);
        ctx.fillStyle = '#141736';
        ctx.fillRect(x + 14, y + 5, 3, 4);
      }
    } else if (this.theme === 'sunset') {
      ctx.fillStyle = '#52306b';
      ctx.fillRect(x, y, w, 10);
      ctx.fillStyle = '#c45463';
      ctx.fillRect(x, y + 10, w, 10);
      ctx.fillStyle = '#ff9e59';
      ctx.fillRect(x, y + 20, w, h - 20);
    } else {
      ctx.fillStyle = '#5fb8f5';
      ctx.fillRect(x, y, w, 16);
      ctx.fillStyle = '#99d9ff';
      ctx.fillRect(x, y + 16, w, h - 16);
      // Drifting pixel clouds
      const cx = x + Math.floor((t * 4) % (w - 16));
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx, y + 6, 12, 4);
      ctx.fillRect(cx + 2, y + 4, 8, 2);
    }

    // Distant Pixel City Skyline
    const bldgs = [
      [2, 12, 10], [14, 16, 12], [28, 10, 14], [44, 18, 11],
      [58, 13, 14], [74, 17, 12], [86, 11, 8],
    ];
    for (const [bx, bh, bw] of bldgs) {
      if (bx + bw > w) continue;
      ctx.fillStyle = this.theme === 'day' ? '#587299' : '#101226';
      ctx.fillRect(x + bx, y + h - bh, bw, bh);
      // Warm lit city windows at night/sunset
      if (this.theme !== 'day') {
        ctx.fillStyle = '#ffd573';
        for (let wy = y + h - bh + 2; wy < y + h - 2; wy += 4) {
          for (let wx = x + bx + 2; wx < x + bx + bw - 2; wx += 4) {
            if ((wx * 7 + wy * 3) % 5 !== 0) {
              ctx.fillRect(wx, wy, 2, 2);
            }
          }
        }
      }
    }

    // Window mullions
    ctx.fillStyle = '#473a59';
    ctx.fillRect(x + Math.floor(w / 2), y, 2, h);
    ctx.fillRect(x, y + Math.floor(h / 2) + 2, w, 2);
    // Window sill
    ctx.fillStyle = '#876348';
    ctx.fillRect(x - 3, y + h + 1, w + 6, 3);
  }

  drawClock(ctx, cx, cy) {
    ctx.fillStyle = '#171324';
    ctx.fillRect(cx - 6, cy - 6, 12, 12);
    ctx.fillStyle = '#f4efe6';
    ctx.fillRect(cx - 5, cy - 5, 10, 10);
    const now = new Date();
    const minA = (now.getMinutes() / 60) * Math.PI * 2 - Math.PI / 2;
    const hrA = ((now.getHours() % 12) / 12) * Math.PI * 2 - Math.PI / 2;
    ctx.fillStyle = '#171324';
    ctx.fillRect(cx, cy, 1, 1);
    ctx.fillRect(Math.round(cx + Math.cos(minA) * 3), Math.round(cy + Math.sin(minA) * 3), 1, 1);
    ctx.fillStyle = '#e05a5a';
    ctx.fillRect(Math.round(cx + Math.cos(hrA) * 2), Math.round(cy + Math.sin(hrA) * 2), 1, 1);
  }

  drawZoneLabels(ctx) {
    const s = this.scale;
    ctx.font = `700 ${Math.max(9, Math.round(5.5 * s))}px Consolas, "Courier New", monospace`;
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = 'rgba(244, 239, 230, 0.34)';
    ctx.fillText('LIBRARY', Math.round(18 * s), Math.round(72 * s));
    ctx.fillText('DEV BULLPEN', Math.round(148 * s), Math.round(74 * s));
    ctx.fillText('WAR ROOM', Math.round(356 * s), Math.round(74 * s));
    ctx.fillText('SERVERS', Math.round(448 * s), Math.round(74 * s));
    ctx.fillText('CAFE & LOUNGE', Math.round(350 * s), Math.round(174 * s));
  }

  drawLighting(ctx, deskStatus, t) {
    if (this.theme === 'day') return;

    // Subtle atmospheric tint
    ctx.fillStyle = this.theme === 'night'
      ? 'rgba(14, 15, 40, 0.34)'
      : 'rgba(65, 28, 45, 0.20)';
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // Warm screen & lamp glow pools around active desks!
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const d of ZONES.desks) {
      const st = deskStatus.get(d.id);
      if (!st || st === 'off') continue;
      const gx = (d.x + 1.5) * TILE;
      const gy = (d.y + 0.7) * TILE;
      const grad = ctx.createRadialGradient(gx, gy, 3, gx, gy, 36);
      const glowColor = st === 'terminal'
        ? 'rgba(255, 190, 85, 0.22)'
        : st === 'reading' || st === 'browsing'
          ? 'rgba(92, 225, 230, 0.22)'
          : st === 'error'
            ? 'rgba(255, 89, 94, 0.25)'
            : 'rgba(100, 227, 140, 0.20)';
      grad.addColorStop(0, glowColor);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(gx - 38, gy - 38, 76, 76);
    }

    // Warm Cafe Lamp Glow
    const cafeGrad = ctx.createRadialGradient(384, 196, 4, 384, 196, 54);
    cafeGrad.addColorStop(0, `rgba(255, 185, 95, ${0.18 + Math.sin(t * 2) * 0.02})`);
    cafeGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = cafeGrad;
    ctx.fillRect(330, 142, 108, 108);
    ctx.restore();
  }

  drawAgentHUD(ctx, ent, emphasize, t) {
    const s = this.scale;
    const badge = STATUS_BADGE[ent.status] || STATUS_BADGE.idle;
    const cx = Math.round(ent.x * s);
    const footY = Math.round(ent.y * s);
    const headY = Math.round((ent.y - 24) * s);

    ctx.textBaseline = 'middle';

    // Crisp high-DPI nameplate below feet
    const nameFontPx = Math.max(10, Math.round(5.5 * s));
    ctx.font = `700 ${nameFontPx}px Consolas, "Courier New", monospace`;
    const nameStr = ent.name.slice(0, 14);
    const namePadX = 6;
    const nameW = Math.ceil(ctx.measureText(nameStr).width) + namePadX * 2;
    const nameH = nameFontPx + 6;
    const nx = Math.max(4, Math.min(this.cssW - nameW - 4, Math.round(cx - nameW / 2)));
    const ny = Math.round(footY + 4);

    // 1px dark outer border + pill fill
    ctx.fillStyle = '#0d0b14';
    ctx.fillRect(nx - 1, ny - 1, nameW + 2, nameH + 2);
    ctx.fillStyle = emphasize ? '#ffbe55' : 'rgba(20, 18, 32, 0.92)';
    ctx.fillRect(nx, ny, nameW, nameH);
    ctx.fillStyle = emphasize ? '#14121f' : '#f7f3eb';
    ctx.fillText(nameStr, nx + namePadX, Math.round(ny + nameH / 2) + 0.5);

    // Crisp high-DPI speech / status bubble above head
    const showBubble = emphasize || !ent.walking || ent.status === 'permission' || ent.status === 'done';
    if (!showBubble) return;

    const bubbleFontPx = Math.max(11, Math.round(6 * s));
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

    // Outer pixel shadow + colored pixel border + dark fill
    ctx.fillStyle = 'rgba(8, 6, 16, 0.7)';
    ctx.fillRect(bx - 1, by + 1, bw + 4, bh + 3);
    ctx.fillStyle = badge.border;
    ctx.fillRect(bx - 2, by - 2, bw + 4, bh + 4);
    ctx.fillStyle = badge.bg;
    ctx.fillRect(bx, by, bw, bh);

    // Crisp pixel pointer triangle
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
    const fontPx = Math.max(11, Math.round(6.5 * s));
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
