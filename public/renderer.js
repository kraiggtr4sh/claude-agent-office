// Crisp 2D Pixel Art Multi-Wing Role-Based Office Renderer (HiDPI text overlays + 60fps)
import { TILE, COLS, ROWS, WORLD_W, WORLD_H, getMapBounds, ROOMS, PARTITION_WALLS, DOORS, FURNITURE, ZONES } from './office-map.js';
import { getAsset, getFloorTile } from './asset-loader.js';
import {
  drawCharacter,
  drawOfficeCat,
  drawChairTop,
  drawChairBack,
  drawBarBackShelf,
  drawBarCounter,
  drawBarStool,
  drawBarBooth,
  drawBarTable,
  drawBarJukebox,
  drawBarBarrel,
  drawLabWhiteboard,
  drawLabSofa,
  drawLabCoffeeTable,
  drawLabCrtFridge,
  drawKurisuDesk,
  drawPhoneWaveBench,
  drawDaruDesk,
  drawLabShelf,
  drawLabBoxes,
  drawLabWallFan,
  drawLabCupboard,
  drawLabSteelDoor,
  drawLabKitchenette,
  drawLabBathCurtain,
  drawLabVacuum,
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
  drawOpencodeLogoPlaque,
  drawOpencodeMatEmblem,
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
  review:  { bg: '#3a2b17', border: '#ffbd59', text: '#fff0cc', icon: 'PAIR' },
  chat:    { bg: '#382923', border: '#e8b074', text: '#fce9d5', icon: 'CHAT' },
  huddle:  { bg: '#301f4a', border: '#c89bff', text: '#efe0ff', icon: 'SYNC' },
  sync:    { bg: '#1b3a3a', border: '#5ce1e6', text: '#d4fcff', icon: 'PING' },
  visitor: { bg: '#18324a', border: '#7ad4ff', text: '#e6f7ff', icon: 'LAB' },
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
// rebuilt dynamically whenever plugins change map dimensions or partitions.
const WALL_TILE_SET = new Set();
function rebuildWallTileSet() {
  WALL_TILE_SET.clear();
  const { cols, rows } = getMapBounds();
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (y < 3 || y === rows - 1 || x === 0 || x === cols - 1) {
        if (!(y === rows - 1 && (x === 20 || x === 21))) {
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
}
rebuildWallTileSet();
function isWallTile(tx, ty) {
  return WALL_TILE_SET.has(`${tx},${ty}`);
}

export class OfficeRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.offscreen = document.createElement('canvas');
    const { worldW, worldH } = getMapBounds();
    // Integer HiDPI internal pixel buffer (2x-4x) so 16x16 pixel tiles stay 100% crisp
    // while HD character sheets render at full sharpness
    this.bufScale = 2;
    this.offscreen.width = worldW * this.bufScale;
    this.offscreen.height = worldH * this.bufScale;
    this.octx = this.offscreen.getContext('2d');
    this.octx.imageSmoothingEnabled = false;

    this.theme = 'night';
    this.provider = 'claude';
    this.worldline = 'sg'; // 'sg' (1.048596) | 'sg0' (1.130205 Beta / Black Okabe)
    this.steinsGateEnabled = true;
    this.femmeBarEnabled = false;
    this.steinerTimer = 0;
    this.steinerTarget = 'sg';
    this.visitorBanner = null;
    this.phoneWaveBurst = 0;
    this.crtChannel = 0;
    this.scale = 2;
    this.dpr = window.devicePixelRatio || 1;
    this.cssW = worldW * 2;
    this.cssH = worldH * 2;
    this.particles = [];
    this.packets = [];
    this.pixelSparks = [];
    this.doorStates = new Map();
    this.plaqueRects = [];
    this.camera = {
      x: worldW / 2,
      y: worldH / 2,
      zoom: 1,
      targetX: worldW / 2,
      targetY: worldH / 2,
      targetZoom: 1,
      roomId: null,
    };
    this.resize();
  }

  clampCamera(x, y, zoom) {
    const { worldW, worldH } = getMapBounds();
    const z = Math.max(1, Math.min(3.1, zoom));
    const halfW = (worldW / z) / 2;
    const halfH = (worldH / z) / 2;
    const cx = z <= 1.001 ? worldW / 2 : Math.max(halfW, Math.min(worldW - halfW, x));
    const cy = z <= 1.001 ? worldH / 2 : Math.max(halfH, Math.min(worldH - halfH, y));
    return { x: cx, y: cy, zoom: z };
  }

  getCameraViewport() {
    const { worldW, worldH } = getMapBounds();
    const z = Math.max(1, this.camera.zoom);
    const vw = worldW / z;
    const vh = worldH / z;
    const vx = Math.max(0, Math.min(worldW - vw, this.camera.x - vw / 2));
    const vy = Math.max(0, Math.min(worldH - vh, this.camera.y - vh / 2));
    return { vx, vy, vw, vh, s: this.scale * z };
  }

  worldToScreen(wx, wy) {
    const { vx, vy, s } = this.getCameraViewport();
    return {
      x: (wx - vx) * s,
      y: (wy - vy) * s,
    };
  }

  zoomToRoom(roomId) {
    if (!roomId || roomId === 'all') {
      return this.resetZoom();
    }
    const room = ROOMS.find((r) => r.id === roomId);
    if (!room) return this.resetZoom();

    const { worldW, worldH } = getMapBounds();
    // Frame room generously: include top wall/windows/back-bar shelf when room is on top row
    const topWallPad = room.y <= 3 ? 2.4 : 0.7;
    const x0 = Math.max(0, (room.x - 0.8) * TILE);
    const y0 = Math.max(0, (room.y - topWallPad) * TILE);
    const x1 = Math.min(worldW, (room.x + room.w + 0.8) * TILE);
    const y1 = Math.min(worldH, (room.y + room.h + 0.85) * TILE);

    const spanW = Math.max(TILE * 6, x1 - x0);
    const spanH = Math.max(TILE * 6, y1 - y0);
    const fitZoom = Math.min(worldW / spanW, worldH / spanH);
    const clamped = this.clampCamera((x0 + x1) / 2, (y0 + y1) / 2, Math.max(1.35, Math.min(2.75, fitZoom)));

    this.camera.targetX = clamped.x;
    this.camera.targetY = clamped.y;
    this.camera.targetZoom = clamped.zoom;
    this.camera.roomId = room.id;
    return room.id;
  }

  resetZoom() {
    const { worldW, worldH } = getMapBounds();
    this.camera.targetX = worldW / 2;
    this.camera.targetY = worldH / 2;
    this.camera.targetZoom = 1;
    this.camera.roomId = null;
    return null;
  }

  zoomBy(deltaZoom, anchorWorldX = null, anchorWorldY = null) {
    const nextZoom = Math.max(1, Math.min(3.0, this.camera.targetZoom + deltaZoom));
    if (nextZoom <= 1.03) {
      return this.resetZoom();
    }
    let nextX = this.camera.targetX;
    let nextY = this.camera.targetY;
    if (anchorWorldX !== null && anchorWorldY !== null) {
      const ratio = 1 - (this.camera.targetZoom / nextZoom);
      nextX = this.camera.targetX + (anchorWorldX - this.camera.targetX) * ratio;
      nextY = this.camera.targetY + (anchorWorldY - this.camera.targetY) * ratio;
    }
    const clamped = this.clampCamera(nextX, nextY, nextZoom);
    this.camera.targetX = clamped.x;
    this.camera.targetY = clamped.y;
    this.camera.targetZoom = clamped.zoom;
    const hitRoom = this.findRoomAtWorld(clamped.x, clamped.y);
    this.camera.roomId = hitRoom ? hitRoom.id : null;
    return this.camera.roomId;
  }

  panByScreenDelta(dxCss, dyCss) {
    if (this.camera.zoom <= 1.02 && this.camera.targetZoom <= 1.02) return;
    const s = this.scale * this.camera.zoom;
    const clamped = this.clampCamera(
      this.camera.targetX - dxCss / s,
      this.camera.targetY - dyCss / s,
      this.camera.targetZoom,
    );
    this.camera.targetX = clamped.x;
    this.camera.targetY = clamped.y;
    this.camera.x = clamped.x;
    this.camera.y = clamped.y;
    const hitRoom = this.findRoomAtWorld(clamped.x, clamped.y);
    this.camera.roomId = hitRoom ? hitRoom.id : null;
  }

  updateCamera(dt) {
    const ease = 1 - Math.exp(-9.5 * Math.min(dt, 0.08));
    this.camera.x += (this.camera.targetX - this.camera.x) * ease;
    this.camera.y += (this.camera.targetY - this.camera.y) * ease;
    this.camera.zoom += (this.camera.targetZoom - this.camera.zoom) * ease;

    if (Math.abs(this.camera.targetZoom - this.camera.zoom) < 0.002) {
      this.camera.zoom = this.camera.targetZoom;
    }
    if (Math.abs(this.camera.targetX - this.camera.x) < 0.08) {
      this.camera.x = this.camera.targetX;
    }
    if (Math.abs(this.camera.targetY - this.camera.y) < 0.08) {
      this.camera.y = this.camera.targetY;
    }
    const clamped = this.clampCamera(this.camera.x, this.camera.y, this.camera.zoom);
    this.camera.x = clamped.x;
    this.camera.y = clamped.y;
    this.camera.zoom = clamped.zoom;
  }

  findRoomAtWorld(wx, wy) {
    const tx = wx / TILE;
    const ty = wy / TILE;
    for (const room of ROOMS) {
      if (room.id === 'foyer') continue;
      const topY = room.y <= 3 ? 0 : room.y - 0.3;
      if (tx >= room.x - 0.3 && tx <= room.x + room.w + 0.3 && ty >= topY && ty <= room.y + room.h + 0.3) {
        return room;
      }
    }
    return null;
  }

  findPlaqueAtScreen(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const cssX = ((clientX - rect.left) / rect.width) * this.cssW;
    const cssY = ((clientY - rect.top) / rect.height) * this.cssH;
    for (const p of this.plaqueRects) {
      if (cssX >= p.x - 2 && cssX <= p.x + p.w + 2 && cssY >= p.y - 2 && cssY <= p.y + p.h + 2) {
        return p;
      }
    }
    return null;
  }

  getDoorState(doorId) {
    let st = this.doorStates.get(doorId);
    if (!st) {
      st = {
        open: 0,
        target: 0,
        manualHoldUntil: 0,
        manualOpen: false,
        wasOpen: false,
        lastSfxAt: -10,
      };
      this.doorStates.set(doorId, st);
    }
    return st;
  }

  findDoorAt(wx, wy) {
    for (const door of DOORS) {
      const pad = 2;
      const x0 = door.x * TILE - pad;
      const y0 = door.y * TILE - pad;
      const x1 = (door.x + door.w) * TILE + pad;
      const y1 = (door.y + door.h) * TILE + pad;
      if (wx >= x0 && wx <= x1 && wy >= y0 && wy <= y1) {
        return door;
      }
    }
    return null;
  }

  toggleDoor(doorId, t, sfx, playAudio = true) {
    const door = DOORS.find((d) => d.id === doorId);
    if (!door) return false;
    const st = this.getDoorState(door.id);
    const nextOpen = st.open < 0.5;
    st.manualOpen = nextOpen;
    st.manualHoldUntil = nextOpen ? t + 8.0 : t + 3.5;
    st.target = nextOpen ? 1 : 0;
    const cx = (door.x + door.w / 2) * TILE;
    const cy = (door.y + door.h / 2) * TILE;
    this.spawnPixelSparks(cx, cy, door.accent || '#ffbd59', 7);
    if (playAudio && sfx) {
      if (nextOpen) sfx.doorOpen(door.style);
      else sfx.doorClose(door.style);
      st.lastSfxAt = t;
    }
    return nextOpen;
  }

  updateDoors(entities, dt, t, sfx = null, playAudio = false) {
    for (const door of DOORS) {
      const st = this.getDoorState(door.id);
      const x0 = door.x * TILE;
      const y0 = door.y * TILE;
      const x1 = (door.x + door.w) * TILE;
      const y1 = (door.y + door.h) * TILE;
      const padX = door.orient === 'v' ? 24 : 14;
      const padY = door.orient === 'h' ? 24 : 14;

      let agentNear = false;
      for (const ent of entities) {
        if (
          ent.x >= x0 - padX
          && ent.x <= x1 + padX
          && ent.y >= y0 - padY
          && ent.y <= y1 + padY
        ) {
          agentNear = true;
          break;
        }
        // Anticipate agent walking into doorway within next 2 tiles so door opens smoothly ahead of them!
        if (ent.walking && Array.isArray(ent.path) && ent.path.length > 0) {
          const lookahead = Math.min(2, ent.path.length);
          for (let i = 0; i < lookahead; i++) {
            const step = ent.path[i];
            if (
              step.x >= door.x - 1
              && step.x <= door.x + door.w
              && step.y >= door.y - 1
              && step.y <= door.y + door.h
            ) {
              agentNear = true;
              break;
            }
          }
          if (agentNear) break;
        }
      }

      if (agentNear) {
        st.target = 1;
      } else if (t < st.manualHoldUntil) {
        st.target = st.manualOpen ? 1 : 0;
      } else {
        st.target = 0;
      }

      const prevOpen = st.open;
      const speed = st.target > st.open ? 4.8 : 3.0;
      if (st.open < st.target) {
        st.open = Math.min(st.target, st.open + dt * speed);
      } else if (st.open > st.target) {
        st.open = Math.max(st.target, st.open - dt * speed);
      }

      // Trigger subtle automatic door SFX when an agent opens/closes a door (throttled)
      if (playAudio && sfx && t - st.lastSfxAt > 0.7) {
        if (!st.wasOpen && st.open > 0.18 && prevOpen <= 0.18) {
          sfx.doorOpen(door.style);
          st.lastSfxAt = t;
          st.wasOpen = true;
        } else if (st.wasOpen && st.open < 0.15 && prevOpen >= 0.15) {
          sfx.doorClose(door.style);
          st.lastSfxAt = t;
          st.wasOpen = false;
        }
      } else {
        if (st.open > 0.25) st.wasOpen = true;
        else if (st.open < 0.1) st.wasOpen = false;
      }
    }
  }

  setSteinsGateEnabled(enabled) {
    this.steinsGateEnabled = Boolean(enabled);
    if (!this.steinsGateEnabled) {
      this.steinerTimer = 0;
      this.phoneWaveBurst = 0;
    }
    rebuildWallTileSet();
  }

  setFemmeBarEnabled(enabled) {
    this.femmeBarEnabled = Boolean(enabled);
    rebuildWallTileSet();
    if (!this.femmeBarEnabled && this.camera.roomId === 'reflux_bar') {
      this.resetZoom();
    } else if (this.camera.roomId) {
      this.zoomToRoom(this.camera.roomId);
    } else {
      const { worldW, worldH } = getMapBounds();
      this.camera.x = worldW / 2;
      this.camera.y = worldH / 2;
      this.camera.targetX = worldW / 2;
      this.camera.targetY = worldH / 2;
    }
    this.resize();
  }

  triggerReadingSteiner(nextWorldline) {
    if (!this.steinsGateEnabled) return;
    this.worldline = nextWorldline === 'sg0' ? 'sg0' : 'sg';
    this.steinerTarget = this.worldline;
    this.steinerTimer = 1.65;
  }

  triggerVisitorBanner(info) {
    this.visitorBanner = {
      ...info,
      life: 4.0,
      maxLife: 4.0,
    };
  }

  resize() {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const { worldW, worldH } = getMapBounds();
    const availW = parent.clientWidth - 24;
    const availH = parent.clientHeight - 78;
    const fitScale = Math.min(availW / worldW, availH / worldH);
    this.scale = Math.max(0.85, Math.min(3, fitScale >= 2 ? Math.floor(fitScale * 2) / 2 : fitScale));
    this.dpr = Math.min(window.devicePixelRatio || 1, 3);
    this.cssW = Math.round(worldW * this.scale);
    this.cssH = Math.round(worldH * this.scale);
    this.canvas.style.width = `${this.cssW}px`;
    this.canvas.style.height = `${this.cssH}px`;
    this.canvas.width = Math.round(this.cssW * this.dpr);
    this.canvas.height = Math.round(this.cssH * this.dpr);
    // Keep internal buffer sharp (3x-4x) even when zoomed into individual rooms
    const targetBufScale = Math.max(3, Math.min(4, Math.ceil(this.scale * this.dpr)));
    if (
      targetBufScale !== this.bufScale
      || this.offscreen.width !== worldW * targetBufScale
      || this.offscreen.height !== worldH * targetBufScale
    ) {
      this.bufScale = targetBufScale;
      this.offscreen.width = worldW * this.bufScale;
      this.offscreen.height = worldH * this.bufScale;
      this.octx.imageSmoothingEnabled = false;
    }
    const clamped = this.clampCamera(this.camera.x, this.camera.y, this.camera.zoom);
    this.camera.x = clamped.x;
    this.camera.y = clamped.y;
    this.camera.zoom = clamped.zoom;
    const clampedT = this.clampCamera(this.camera.targetX, this.camera.targetY, this.camera.targetZoom);
    this.camera.targetX = clampedT.x;
    this.camera.targetY = clampedT.y;
    this.camera.targetZoom = clampedT.zoom;
    this.ctx.imageSmoothingEnabled = false;
  }

  screenToWorld(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const cssX = ((clientX - rect.left) / rect.width) * this.cssW;
    const cssY = ((clientY - rect.top) / rect.height) * this.cssH;
    const { vx, vy, s } = this.getCameraViewport();
    return {
      x: vx + cssX / s,
      y: vy + cssY / s,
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
      hoveredLabProp = null,
      hoveredDoor = null,
      hoveredPlaqueId = null,
      fishList = [],
      socialLinks = [],
      kyoumaCutscene = null,
      kurisuCutscene = null,
      t,
      dt,
    } = state;
    this.updateCamera(dt);
    if (this.steinerTimer > 0) this.steinerTimer = Math.max(0, this.steinerTimer - dt);
    if (this.phoneWaveBurst > 0) this.phoneWaveBurst = Math.max(0, this.phoneWaveBurst - dt);
    const ctx = this.octx;
    ctx.setTransform(this.bufScale, 0, 0, this.bufScale, 0, 0);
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
      if (item.type === 'lab_whiteboard') drawLabWhiteboard(ctx, fx, fy - 12, t, this.worldline);
      else if (item.type === 'lab_wall_fan') drawLabWallFan(ctx, fx, fy, t);
      else if (item.type === 'lab_cupboard') drawLabCupboard(ctx, fx, fy);
      else if (item.type === 'lab_steel_door') drawLabSteelDoor(ctx, fx, fy);
      else if (item.type === 'bar_back_shelf') drawBarBackShelf(ctx, fx, fy, t);
      else if (item.type === 'whiteboard') drawWhiteboard(ctx, fx, fy - 12, t);
      else if (item.type === 'corkboard') drawCorkboard(ctx, fx, fy - 12);
      else if (item.type === 'telemetry_wall') drawTelemetryWall(ctx, fx, fy - 12, serverActive, t);
    }

    // 3. Y-sorted queue: partition walls + furniture + office cat + agents
    const drawList = [];

    // Back-facing office chairs are split into 2 layers around the seated occupant:
    //   1. drawChairTop  (sortY = chair.y*TILE + 2)    -> BEHIND seated character (head/hair/shoulders stay crisp on top)
    //   2. drawChairBack (sortY = chair.y*TILE + 12.5) -> IN FRONT of seated character (lower backrest & casters cover legs)
    const chairTints = {
      architect: '#5c3b2e',
      research: '#3c5749',
      devops: '#384159',
      coding: '#333b5c',
      qa: '#4d5b73',
    };
    for (const d of ZONES.desks) {
      const cx = (d.chair.x + 0.5) * TILE;
      const cy = (d.chair.y + 0.5) * TILE;
      const tint = chairTints[d.room] || '#3b425c';
      drawList.push({
        sortY: d.chair.y * TILE + 2,
        draw: () => drawChairTop(ctx, cx, cy, tint),
      });
      drawList.push({
        sortY: d.chair.y * TILE + 12.5,
        draw: () => drawChairBack(ctx, cx, cy, tint),
      });
    }

    // Interior partition walls (Y-sorted so agents walk naturally behind/in front of dividers!)
    for (const wall of PARTITION_WALLS) {
      const sortY = (wall.y + wall.h) * TILE - 1;
      drawList.push({
        sortY,
        draw: () => this.drawPartitionWall(ctx, wall),
      });
    }

    // Animated room & entrance doors (Y-sorted with partition walls for crisp depth)
    for (const door of DOORS) {
      const st = this.getDoorState(door.id);
      const isHovered = Boolean(hoveredDoor && hoveredDoor.id === door.id);
      const sortY = (door.y + door.h) * TILE - 0.5;
      drawList.push({
        sortY,
        priority: 1,
        draw: () => this.drawDoor(ctx, door, st, t, isHovered),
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
      const sortY = (item.y + item.h) * TILE - ((item.type === 'sofa' || item.type === 'lab_sofa' || item.type === 'bar_booth') ? 14 : item.type === 'bar_stool' ? 12 : 2);
      drawList.push({
        sortY,
        draw: () => {
          const mode = item.deskId ? (deskStatus.get(item.deskId) || 'off') : null;
          switch (item.type) {
            case 'bar_counter':     drawBarCounter(ctx, fx, fy, t, hoveredLabProp?.type === 'bar_counter'); break;
            case 'bar_stool':       drawBarStool(ctx, fx, fy); break;
            case 'bar_booth':       drawBarBooth(ctx, fx, fy); break;
            case 'bar_table':       drawBarTable(ctx, fx, fy, t); break;
            case 'bar_jukebox':     drawBarJukebox(ctx, fx, fy, t, hoveredLabProp?.type === 'bar_jukebox'); break;
            case 'bar_barrel':      drawBarBarrel(ctx, fx, fy); break;
            case 'lab_sofa':        drawLabSofa(ctx, fx, fy); break;
            case 'lab_coffee_table':drawLabCoffeeTable(ctx, fx, fy, t, this.worldline, hoveredLabProp?.type === 'lab_coffee_table'); break;
            case 'lab_crt_fridge':  drawLabCrtFridge(ctx, fx, fy, t, this.worldline, this.crtChannel, hoveredLabProp?.type === 'lab_crt_fridge'); break;
            case 'kurisu_desk':     drawKurisuDesk(ctx, fx, fy, mode, t, this.worldline); break;
            case 'phonewave_bench': drawPhoneWaveBench(ctx, fx, fy, t, this.worldline, this.phoneWaveBurst, hoveredLabProp?.type === 'phonewave_bench'); break;
            case 'daru_desk':       drawDaruDesk(ctx, fx, fy, mode, t); break;
            case 'lab_shelf':       drawLabShelf(ctx, fx, fy, t); break;
            case 'lab_boxes':       drawLabBoxes(ctx, fx, fy); break;
            case 'lab_kitchenette': drawLabKitchenette(ctx, fx, fy, t); break;
            case 'lab_bath_curtain':drawLabBathCurtain(ctx, fx, fy, t); break;
            case 'lab_vacuum':      drawLabVacuum(ctx, fx, fy, t); break;
            case 'exec_desk':       drawExecutiveDesk(ctx, fx, fy, mode, t); break;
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
            worldline: this.steinsGateEnabled ? this.worldline : 'sg',
            steinsGateEnabled: this.steinsGateEnabled,
            drunk: Boolean(ent.drunkUntil && ent.drunkUntil > t),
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

    // 5. Blit crisp pixel-art camera viewport to HiDPI display canvas
    const { vx, vy, vw, vh } = this.getCameraViewport();
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.imageSmoothingEnabled = false;
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.ctx.drawImage(
      this.offscreen,
      vx * this.bufScale,
      vy * this.bufScale,
      vw * this.bufScale,
      vh * this.bufScale,
      0,
      0,
      this.canvas.width,
      this.canvas.height,
    );

    // 6. Render razor-sharp HiDPI overlays (room plaques, nameplates, speech bubbles, packets, particles)
    this.ctx.save();
    this.ctx.scale(this.dpr, this.dpr);
    if (window.__officeDebug && window.__officeDebug.overlays === false) {
      this.ctx.restore();
      return;
    }
    this.drawRoomPlaques(this.ctx, hoveredPlaqueId);
    if (fishTankHovered) {
      this.drawFishTankTooltip(this.ctx, fishList.length);
    } else if (hoveredArcade) {
      this.drawArcadeTooltip(this.ctx, hoveredArcade);
    } else if (hoveredLabProp) {
      this.drawLabPropTooltip(this.ctx, hoveredLabProp);
    } else if (hoveredDoor) {
      this.drawDoorTooltip(this.ctx, hoveredDoor);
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
    if (this.steinerTimer > 0) {
      this.drawReadingSteinerOverlay(this.ctx, t);
    }
    if (this.visitorBanner) {
      this.drawVisitorBanner(this.ctx, dt);
    }
    if (kyoumaCutscene && kyoumaCutscene.isPlaying()) {
      kyoumaCutscene.render(this.ctx, this.cssW, this.cssH, t);
    } else if (kurisuCutscene && kurisuCutscene.isPlaying()) {
      kurisuCutscene.render(this.ctx, this.cssW, this.cssH, t);
    }
    this.ctx.restore();
  }

  drawFloors(ctx) {
    const { cols, rows } = getMapBounds();
    // Base central hallway (warm cozy oak corridor using pixel floor texture)
    const hallTile = getFloorTile('floor_1', '#735b4b', 0.34);
    for (let ty = 3; ty < rows; ty++) {
      for (let tx = 0; tx < cols; tx++) {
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
      sg_lab: getFloorTile('floor_2', '#9e744c', 0.42),
      walnut: getFloorTile('floor_2', '#875639', 0.44),
      sage:   getFloorTile('floor_2', '#947a54', 0.40),
      slate:  getFloorTile('floor_4', '#3b343e', 0.38),
      cyber:  getFloorTile('floor_2', '#4d3938', 0.42),
      lab:    getFloorTile('floor_3', '#4b5b5c', 0.34),
      lounge: getFloorTile('floor_0', '#543848', 0.34),
      bar:    getFloorTile('floor_2', '#3d1c2e', 0.46),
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

          if (room.floor === 'sg_lab') {
            // Future Gadget Lab: worn honey-oak Akihabara apartment floorboards
            const alt = (tx + (ty % 2)) % 3;
            ctx.fillStyle = alt === 0 ? '#876242' : alt === 1 ? '#7d5a3b' : '#8f6948';
            ctx.fillRect(pxX, pxY, TILE, TILE);
            ctx.fillStyle = '#5c3f28';
            ctx.fillRect(pxX, pxY + 7, TILE, 1);
            ctx.fillRect(pxX, pxY + 15, TILE, 1);
            ctx.fillRect(pxX + ((ty % 2) * 8), pxY, 1, 7);
          } else if (room.floor === 'walnut') {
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
    if (this.steinsGateEnabled) {
      // 1. Future Gadget Lab: faithful 3-zone floor markings (Dev Room workshop mat | Living Area vintage rug | Steel Door entry mat)
      const labCarpet = getAsset('carpet_0');
      if (labCarpet) {
        ctx.save();
        ctx.globalAlpha = 0.55;
        ctx.drawImage(labCarpet, 1 * TILE + 2, 6 * TILE + 4, 5 * TILE + 8, 3 * TILE);
        ctx.restore();
      }
      ctx.fillStyle = 'rgba(28, 22, 24, 0.35)';
      ctx.fillRect(5 * TILE - 1, 3 * TILE, 2, 7 * TILE);
      ctx.fillStyle = '#3b2e31';
      ctx.fillRect(5 * TILE - 3, 3 * TILE, 5, 4);
      ctx.fillRect(5 * TILE - 3, 9 * TILE + 12, 5, 4);
      const labRug = getAsset('lab_rug');
      if (labRug) {
        ctx.drawImage(labRug, 6 * TILE - 2, 4 * TILE + 2, 3 * TILE + 6, 2 * TILE);
      } else {
        ctx.fillStyle = '#6e523a';
        ctx.fillRect(6 * TILE, 4 * TILE + 2, 3 * TILE + 2, 2 * TILE);
      }
      ctx.fillStyle = '#47434a';
      ctx.fillRect(9 * TILE + 2, 3 * TILE + 1, 2 * TILE - 4, 11);
      ctx.fillStyle = '#5e5961';
      ctx.fillRect(9 * TILE + 3, 3 * TILE + 2, 2 * TILE - 6, 9);
    } else {
      // 1. Normal Office Architect Suite: cozy executive rug under lounge sofa & drafting center
      const archRug = getAsset('off_rug_teal') || getAsset('carpet_0');
      if (archRug) {
        ctx.drawImage(archRug, 2 * TILE - 4, 4 * TILE, 4 * TILE, 2 * TILE + 6);
      }
    }

    // Femme Soule's Bar crimson velvet runner carpet aligned cleanly with the y=11 doorway & corridor
    if (this.femmeBarEnabled) {
      const matX = 35 * TILE + 1;
      const matY = 11 * TILE + 1;
      const matW = 8 * TILE + 14; // spans doorway (x=35) cleanly into bar aisle (to x=43) with margin before east wall
      const matH = TILE - 2;
      ctx.fillStyle = '#5c1839';
      ctx.fillRect(matX, matY, matW, matH);
      ctx.fillStyle = '#852452';
      ctx.fillRect(matX + 2, matY + 2, matW - 4, matH - 4);
      ctx.fillStyle = '#d9a441';
      ctx.fillRect(matX, matY + 1, matW, 1);
      ctx.fillRect(matX, matY + matH - 2, matW, 1);
      // Gold woven end-caps at doorway threshold & inner lounge end
      ctx.fillRect(matX + 1, matY + 2, 1, matH - 4);
      ctx.fillRect(matX + matW - 2, matY + 2, 1, matH - 4);
    }

    // 2. Research Lab open-source blue/gold patterned rug
    const rugTeal = getAsset('off_rug_teal');
    if (rugTeal) {
      ctx.drawImage(rugTeal, 15 * TILE + 8, 6 * TILE + 2, 4 * TILE, 3 * TILE);
    }

    // 3. DevOps Bunker Yellow/Black Industrial Caution Strip at doorway!
    for (let x = 25 * TILE; x < 28 * TILE; x += 6) {
      ctx.fillStyle = '#ffbe55';
      ctx.fillRect(x, 10 * TILE + 4, 3, 4);
      ctx.fillStyle = '#1a1d26';
      ctx.fillRect(x + 3, 10 * TILE + 4, 3, 4);
    }

    // 4. Indie Studio open-source crimson/gold runner rug
    const rugRed = getAsset('off_rug_red');
    if (rugRed) {
      ctx.drawImage(rugRed, 2 * TILE - 4, 15 * TILE + 2, 8 * TILE + 8, 3 * TILE - 2);
    }

    // 5. Coffee Lounge open-source patterned rug (under sofa & office cat)
    if (rugRed) {
      ctx.drawImage(rugRed, 23 * TILE + 4, 16 * TILE + 8, 5 * TILE + 4, 3 * TILE + 8);
    }

    // 5b. Retro Game Arcade open-source purple/gold carpet
    const rugPurple = getAsset('off_rug_purple');
    if (rugPurple) {
      ctx.drawImage(rugPurple, 28 * TILE + 12, 13 * TILE + 2, 6 * TILE + 2, 3 * TILE + 6);
    }

    // 6. Main Entrance Welcome Mat in Foyer with provider emblem!
    const matY = (ROWS - 2) * TILE + 3;
    if (this.provider === 'agy') {
      ctx.fillStyle = '#18243b';
      ctx.fillRect(20 * TILE + 1, matY, 2 * TILE - 2, 11);
      ctx.fillStyle = '#25395e';
      ctx.fillRect(20 * TILE + 3, matY + 2, 2 * TILE - 6, 7);
      drawAgyMatEmblem(ctx, 21 * TILE, matY + 5);
    } else if (this.provider === 'opencode') {
      ctx.fillStyle = '#241a3c';
      ctx.fillRect(20 * TILE + 1, matY, 2 * TILE - 2, 11);
      ctx.fillStyle = '#3a2b5e';
      ctx.fillRect(20 * TILE + 3, matY + 2, 2 * TILE - 6, 7);
      drawOpencodeMatEmblem(ctx, 21 * TILE, matY + 5);
    } else {
      ctx.fillStyle = '#3b2b20';
      ctx.fillRect(20 * TILE + 1, matY, 2 * TILE - 2, 11);
      ctx.fillStyle = '#b57b4a';
      ctx.fillRect(20 * TILE + 3, matY + 2, 2 * TILE - 6, 7);
      drawClawdMatEmblem(ctx, 21 * TILE, matY + 5);
    }
  }

  drawOuterWalls(ctx, t) {
    const { cols, worldW, worldH } = getMapBounds();
    // Cozy studio back walls: aged Akihabara apartment wallpaper (Lab), sage plaster (Library), charcoal brick (Build Bench), deep plum velvet (Bar)
    ctx.fillStyle = '#635645';
    ctx.fillRect(0, 0, 13 * TILE, 3 * TILE);
    ctx.fillStyle = '#3e3d35';
    ctx.fillRect(13 * TILE, 0, 9 * TILE, 3 * TILE);
    ctx.fillStyle = '#332b36';
    ctx.fillRect(22 * TILE, 0, Math.min(cols - 22, 13) * TILE, 3 * TILE);
    if (cols > 35) {
      ctx.fillStyle = '#291324';
      ctx.fillRect(35 * TILE, 0, (cols - 35) * TILE, 3 * TILE);
    }

    // Subtle aged apartment wall seam stripes in Wing 1 + brick patches in right wings
    ctx.fillStyle = 'rgba(255, 232, 195, 0.06)';
    for (let lx = 24; lx < 13 * TILE; lx += 16) {
      ctx.fillRect(lx, 2, 1, 31);
    }
    ctx.fillStyle = 'rgba(255, 200, 150, 0.06)';
    for (let by = 6; by < 30; by += 6) {
      for (let bx = 13 * TILE + 8 + ((by / 6) % 2) * 8; bx < worldW - 20; bx += 18) {
        ctx.fillRect(bx, by, 10, 3);
      }
    }

    // Rich honey-walnut wood wainscoting & dado rail molding
    ctx.fillStyle = '#734f32';
    ctx.fillRect(0, 34, 22 * TILE, 14);
    ctx.fillStyle = '#52382e';
    ctx.fillRect(22 * TILE, 34, Math.min(cols - 22, 13) * TILE, 14);
    if (cols > 35) {
      ctx.fillStyle = '#471a33';
      ctx.fillRect(35 * TILE, 34, (cols - 35) * TILE, 14);
    }
    ctx.fillStyle = '#8f5d3c';
    ctx.fillRect(0, 33, worldW, 2);
    for (let wx = 16; wx < worldW - 16; wx += 16) {
      ctx.fillStyle = 'rgba(20, 10, 6, 0.25)';
      ctx.fillRect(wx, 35, 1, 11);
    }
    ctx.fillStyle = '#171324';
    ctx.fillRect(0, 46, worldW, 2);

    // Outer perimeter timber walls (left, right, bottom except foyer doorway x=20..21)
    ctx.fillStyle = '#24191e';
    ctx.fillRect(0, 0, TILE, worldH);
    ctx.fillRect(worldW - TILE, 0, TILE, worldH);
    ctx.fillRect(0, worldH - TILE, 20 * TILE, TILE);
    ctx.fillRect(22 * TILE, worldH - TILE, worldW - 22 * TILE, TILE);
    // Warm wooden top bevel along bottom perimeter wall
    ctx.fillStyle = '#5e4032';
    ctx.fillRect(TILE, worldH - TILE, 19 * TILE, 2);
    ctx.fillRect(22 * TILE, worldH - TILE, worldW - 23 * TILE, 2);
    ctx.fillStyle = '#171324';
    ctx.fillRect(TILE, worldH - TILE - 1, 19 * TILE, 1);
    ctx.fillRect(22 * TILE, worldH - TILE - 1, worldW - 23 * TILE, 1);

    // Warm glass entrance sliding door frame
    ctx.fillStyle = '#ffbd59';
    ctx.fillRect(20 * TILE, worldH - 8, 2 * TILE, 2);
    ctx.fillStyle = '#171324';
    ctx.fillRect(20 * TILE - 2, worldH - TILE, 2, TILE);
    ctx.fillRect(22 * TILE, worldH - TILE, 2, TILE);

    if (this.steinsGateEnabled) {
      // Akihabara Front Window in Future Gadget Lab (center-left back wall between Dev Room fan & Living Area whiteboard)
      const labWin = getAsset(this.worldline === 'sg0' ? 'lab_window_sg0' : 'lab_window_sg');
      if (labWin) {
        ctx.drawImage(labWin, 3 * TILE + 2, 4, 46, 32);
        if (this.worldline === 'sg0') {
          // Gentle winter snow particles drifting past the curtained window in Steins;Gate 0!
          ctx.fillStyle = 'rgba(235, 245, 255, 0.85)';
          for (let i = 0; i < 10; i++) {
            const sx = 3 * TILE + 12 + ((i * 7 + Math.floor(t * 4)) % 24);
            const sy = 9 + ((i * 5 + Math.floor(t * (9 + (i % 3) * 3))) % 18);
            ctx.fillRect(sx, sy, 1, 1);
          }
        }
      } else {
        this.drawWindow(ctx, 3 * TILE + 2, 6, 3 * TILE - 2, 24, t, true);
      }
    } else {
      // Normal Office Architect Suite: bright studio window + framed artwork + cozy hanging plant
      this.drawWindow(ctx, 1 * TILE + 12, 6, 3 * TILE, 24, t, false);
      const art = getAsset('painting_small_2');
      if (art) ctx.drawImage(art, 10 * TILE + 10, 8);
    }
    // Framed Provider HQ Wall Logo Emblem in Library Nook!
    if (this.provider === 'agy') {
      drawAgyLogoPlaque(ctx, 13 * TILE + 14, 8, t);
    } else if (this.provider === 'opencode') {
      drawOpencodeLogoPlaque(ctx, 13 * TILE + 14, 8, t);
    } else {
      drawClawdLogoPlaque(ctx, 13 * TILE + 14, 8, t);
    }
    // Real-time Wall Clock in Library Nook
    this.drawClock(ctx, 20 * TILE + 10, 18);
    // Cozy Hanging Trailing Plants along the back studio wall
    const hangPlant = getAsset('plant_hanging');
    if (hangPlant) {
      if (!this.steinsGateEnabled) ctx.drawImage(hangPlant, 1 * TILE + 2, 4);
      ctx.drawImage(hangPlant, 22 * TILE + 14, 4);
      ctx.drawImage(hangPlant, 31 * TILE + 4, 4);
      ctx.drawImage(hangPlant, 33 * TILE + 6, 4);
    }
    // Twinkling Warm String Fairy Lights draped along the back studio wall
    if (this.steinsGateEnabled) {
      this.drawFairyLights(ctx, 13 * TILE + 8, 4, WORLD_W - 13 * TILE - 24, t);
    } else {
      this.drawFairyLights(ctx, 1 * TILE + 8, 4, WORLD_W - 2 * TILE - 16, t);
    }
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

  drawWindow(ctx, x, y, w, h, t, withCurtains = false) {
    ctx.fillStyle = '#171324';
    ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = withCurtains ? '#7a5a3c' : '#5c4b6e';
    ctx.fillRect(x - 1, y - 1, w + 2, h + 2);

    if (withCurtains && this.worldline === 'sg0') {
      // Steins;Gate 0 Beta Worldline: somber snowy winter Akihabara twilight outside the lab window!
      ctx.fillStyle = '#20263b';
      ctx.fillRect(x, y, w, 10);
      ctx.fillStyle = '#333b54';
      ctx.fillRect(x, y + 10, w, h - 10);
      // Falling winter snow pixels
      ctx.fillStyle = 'rgba(235, 244, 255, 0.85)';
      for (let i = 0; i < 16; i++) {
        const sx = x + 4 + ((i * 19 + Math.floor(t * (4 + (i % 3)))) % Math.max(4, w - 8));
        const sy = y + ((i * 7 + Math.floor(t * (10 + (i % 4) * 3))) % Math.max(4, h - 2));
        ctx.fillRect(sx, sy, 1, 1);
      }
    } else if (this.theme === 'night') {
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
    if (withCurtains) {
      // Iconic light cream/off-white Akihabara apartment curtains framing the Future Gadget Lab window!
      ctx.fillStyle = '#594230';
      ctx.fillRect(x - 4, y - 3, w + 8, 2); // curtain rod
      // Left curtain drape
      ctx.fillStyle = '#dfd4be';
      ctx.fillRect(x - 2, y - 1, 7, h + 2);
      ctx.fillStyle = '#bfb197';
      ctx.fillRect(x + 2, y - 1, 2, h + 2);
      ctx.fillStyle = '#f2ead8';
      ctx.fillRect(x - 1, y - 1, 2, h + 2);
      // Right curtain drape
      ctx.fillStyle = '#dfd4be';
      ctx.fillRect(x + w - 5, y - 1, 7, h + 2);
      ctx.fillStyle = '#bfb197';
      ctx.fillRect(x + w - 4, y - 1, 2, h + 2);
      ctx.fillStyle = '#f2ead8';
      ctx.fillRect(x + w - 1, y - 1, 2, h + 2);
    }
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

    const { worldW, worldH } = getMapBounds();
    if (this.theme === 'night') {
      // Cozy lo-fi midnight-plum ambiance (warm, never sterile blue)
      ctx.fillStyle = 'rgba(28, 16, 26, 0.24)';
      ctx.fillRect(0, 0, worldW, worldH);
    } else if (this.theme === 'sunset') {
      ctx.fillStyle = 'rgba(82, 34, 36, 0.15)';
      ctx.fillRect(0, 0, worldW, worldH);
    }

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // Warm cozy studio pendant & desk lamp light pools!
    const warmth = this.theme === 'day' ? 0.55 : 1.0;
    const isZero = this.steinsGateEnabled && this.worldline === 'sg0';
    if (isZero) {
      // Cool melancholic winter Beta-worldline wash strictly inside the Future Gadget Lab
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = 'rgba(24, 34, 62, 0.24)';
      ctx.fillRect(1 * TILE, 3 * TILE, 12 * TILE, 7 * TILE);
      ctx.restore();
    }
    const wing1Lights = this.steinsGateEnabled
      ? [
          { x: 112, y: 88,  r: 34, c: isZero ? `rgba(255, 76, 68, ${(0.24 + Math.sin(t * 5) * 0.03) * warmth})` : `rgba(255, 148, 60, ${(0.22 + Math.sin(t * 5) * 0.02) * warmth})` },
          { x: 88,  y: 122, r: this.phoneWaveBurst > 0 ? 64 : 44, c: isZero ? `rgba(110, 125, 165, ${0.10 * warmth})` : (this.phoneWaveBurst > 0 ? `rgba(105, 255, 190, 0.36)` : `rgba(88, 232, 148, ${(0.16 + Math.sin(t * 4) * 0.03) * warmth})`) },
          { x: 168, y: 122, r: 42, c: `rgba(110, 220, 170, ${0.15 * warmth})` },
          { x: 42,  y: 122, r: 48, c: isZero ? `rgba(255, 86, 98, ${(0.24 + Math.sin(t * 3.5) * 0.03) * warmth})` : `rgba(255, 206, 120, ${0.22 * warmth})` },
        ]
      : [
          { x: 64,  y: 108, r: 52, c: `rgba(255, 204, 122, ${0.20 * warmth})` }, // Executive desk warm banker's lamp
          { x: 138, y: 108, r: 48, c: `rgba(145, 212, 255, ${0.14 * warmth})` }, // Blueprint drafting table light
        ];
    const roomLights = [
      ...wing1Lights,
      { x: 280, y: 112, r: 48, c: `rgba(255, 210, 135, ${0.16 * warmth})` },                             // Library Nook reading lamp
      { x: 424, y: 104, r: 52, c: `rgba(255, 168, 96, ${0.18 * warmth})` },                              // Build Bench amber lamp
      { x: 92,  y: 235, r: 60, c: `rgba(255, 186, 112, ${0.19 * warmth})` },                             // Indie Studio warm desk lamps
      { x: 240, y: 240, r: 46, c: `rgba(255, 175, 155, ${0.15 * warmth})` },                             // Playtest Lab soft rose lamp
      { x: 408, y: 274, r: 62, c: `rgba(255, 192, 102, ${(0.22 + Math.sin(t * 2) * 0.02) * warmth})` },  // Coffee Lounge warm pendant
      { x: 492, y: 234, r: 46, c: `rgba(255, 107, 157, ${(0.18 + Math.sin(t * 3.1) * 0.03) * warmth})` }, // Retro Arcade neon crimson/pink glow
      { x: 536, y: 236, r: 44, c: `rgba(92, 225, 230, ${(0.16 + Math.cos(t * 2.8) * 0.03) * warmth})` },  // Retro Arcade neon cyan glow
      { x: 520, y: 292, r: 36, c: `rgba(92, 225, 230, ${(0.18 + Math.sin(t * 3) * 0.03) * warmth})` },   // Cafe Lounge Fish Tank glow
      ...(this.femmeBarEnabled ? [
        { x: 648, y: 92,  r: 72, c: `rgba(255, 110, 199, ${(0.24 + Math.sin(t * 3.4) * 0.04) * warmth})` }, // Reflux Bar neon pink glow
        { x: 616, y: 238, r: 52, c: `rgba(255, 184, 108, ${(0.20 + Math.sin(t * 5.2) * 0.03) * warmth})` }, // Left VIP Booth candlelight
        { x: 700, y: 224, r: 50, c: `rgba(200, 130, 255, ${(0.20 + Math.cos(t * 3.1) * 0.04) * warmth})` }, // Jukebox neon glow
        { x: 680, y: 300, r: 52, c: `rgba(255, 120, 185, ${(0.18 + Math.sin(t * 4.5) * 0.03) * warmth})` }, // Lower VIP Booth glow
      ] : []),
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

  // Crisp HiDPI Room Name Plaques (one per wing, colored by role, clickable to zoom!)
  drawRoomPlaques(ctx, hoveredPlaqueId = null) {
    this.plaqueRects = [];
    const uiScale = this.scale * (1 + (this.camera.zoom - 1) * 0.25);
    const fontPx = Math.max(9, Math.round(4.6 * uiScale));
    ctx.font = `700 ${fontPx}px Consolas, "Courier New", monospace`;
    ctx.textBaseline = 'middle';

    for (const room of ROOMS) {
      if (room.id === 'foyer') continue;
      const isLab = room.id === 'architect' && this.steinsGateEnabled;
      const isZero = this.steinsGateEnabled && this.worldline === 'sg0';
      const isFocused = this.camera.roomId === room.id && this.camera.zoom > 1.08;
      const isHovered = hoveredPlaqueId === room.id;
      const baseLabel = isLab
        ? (isZero ? 'FUTURE GADGET LAB 0 · 1.130205 β' : 'FUTURE GADGET LAB · 1.048596')
        : room.label;
      const zoomTag = isFocused ? ' [-]' : (isHovered ? ' [+]' : '');
      const label = `${baseLabel}${zoomTag}`;
      const accent = isLab && isZero ? '#ff6464' : room.accent;
      const padX = 5;
      const w = Math.ceil(ctx.measureText(label).width) + padX * 2;
      const h = fontPx + 4;
      const worldX = (room.x + 0.25) * TILE;
      const worldY = room.y < 10
        ? (room.y * TILE + 1)
        : ((room.y + room.h) * TILE - 11);
      const pos = this.worldToScreen(worldX, worldY);
      const rx = Math.round(pos.x);
      const ry = Math.round(pos.y);

      if (rx + w < -8 || rx > this.cssW + 8 || ry + h < -8 || ry > this.cssH + 8) continue;

      this.plaqueRects.push({ id: room.id, label: baseLabel, x: rx, y: ry, w, h });

      ctx.fillStyle = isHovered || isFocused ? 'rgba(26, 20, 38, 0.96)' : 'rgba(14, 12, 24, 0.86)';
      ctx.fillRect(rx - 1, ry - 1, w + 2, h + 2);
      if (isHovered || isFocused) {
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1;
        ctx.strokeRect(rx - 1.5, ry - 1.5, w + 3, h + 3);
      }
      ctx.fillStyle = accent;
      ctx.fillRect(rx - 1, ry - 1, 3, h + 2); // role accent bar on left
      ctx.fillStyle = isHovered || isFocused ? '#fff6e6' : accent;
      ctx.fillText(label, rx + padX + 1, Math.round(ry + h / 2) + 0.5);
    }
  }

  drawDoor(ctx, door, st, t, isHovered = false) {
    const x = door.x * TILE;
    const y = door.y * TILE;
    const w = door.w * TILE;
    const h = door.h * TILE;
    // Cubic smoothstep for weighted mechanical glide
    const raw = Math.max(0, Math.min(1, st ? st.open : 0));
    const eased = raw * raw * (3 - 2 * raw);
    const moving = raw > 0.02 && raw < 0.98;

    const palettes = {
      lab:      { frame: '#2a2229', wood: '#5e4033', trim: '#c78c4e', glass: '#93c8d4', shine: '#e0f7ff', handle: '#ffd06b', led: '#ff944d' },
      wood:     { frame: '#261a16', wood: '#6e452d', trim: '#a66f46', glass: '#c9a679', shine: '#ffebc7', handle: '#e8c47a', led: '#7bd389' },
      tech:     { frame: '#161b26', wood: '#323c52', trim: '#576887', glass: '#68b8c9', shine: '#c2f5ff', handle: '#84e8ff', led: '#5ce1e6' },
      glass:    { frame: '#1b1d2b', wood: '#3b3554', trim: '#6e6596', glass: '#74d1a7', shine: '#d4ffea', handle: '#8ee6a8', led: '#64e38c' },
      cafe:     { frame: '#241819', wood: '#694032', trim: '#b37a52', glass: '#dba874', shine: '#fff0d1', handle: '#ffcf7d', led: '#ffbd59' },
      entrance: { frame: '#141926', wood: '#2d3b54', trim: '#5c82ad', glass: '#72d8e8', shine: '#d9fbff', handle: '#a8f4ff', led: '#5ce1e6' },
      bar:      { frame: '#240f1c', wood: '#591837', trim: '#d9a441', glass: '#a8366c', shine: '#ff96cf', handle: '#ffd97d', led: '#ff6ec7' },
    };
    const pal = palettes[door.style] || palettes.wood;
    const ledColor = moving
      ? (Math.floor(t * 10) % 2 === 0 ? '#ffe066' : pal.led)
      : raw > 0.5
        ? '#64e38c'
        : pal.led;

    if (door.orient === 'h') {
      // Floor metallic threshold strip
      ctx.fillStyle = 'rgba(12, 8, 14, 0.45)';
      ctx.fillRect(x, y + h - 3, w, 3);
      ctx.fillStyle = '#3a3240';
      ctx.fillRect(x + 1, y + h - 2, w - 2, 1);

      // Overhead sliding track rail + side jamb pillars
      ctx.fillStyle = '#120e17';
      ctx.fillRect(x - 1, y + 1, w + 2, 3);
      ctx.fillStyle = pal.trim;
      ctx.fillRect(x, y + 2, w, 1);

      // Motion sensor LED module centered on rail
      ctx.fillStyle = '#120e17';
      ctx.fillRect(x + Math.floor(w / 2) - 4, y + 1, 8, 3);
      ctx.fillStyle = ledColor;
      ctx.fillRect(x + Math.floor(w / 2) - 2, y + 2, 4, 1);

      // Left & right sliding door leaves clipped cleanly inside the doorway opening
      const halfW = w / 2;
      const slide = eased * (halfW - 4);
      const leafW = Math.max(4, Math.ceil(halfW - slide));

      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y + 2, w, h - 2);
      ctx.clip();

      const drawLeaf = (lx, lw, isLeft) => {
        if (lw <= 0) return;
        // Soft drop shadow on floor
        ctx.fillStyle = 'rgba(10, 6, 14, 0.35)';
        ctx.fillRect(lx, y + h - 2, lw, 2);
        // Outer dark border
        ctx.fillStyle = pal.frame;
        ctx.fillRect(lx, y + 3, lw, h - 5);
        // Wood/metal kickplate bottom & inner stile frame
        ctx.fillStyle = pal.wood;
        ctx.fillRect(lx + 1, y + 4, Math.max(0, lw - 2), h - 7);
        // Top highlight trim
        ctx.fillStyle = pal.trim;
        ctx.fillRect(lx + 1, y + 4, Math.max(0, lw - 2), 1);
        // Translucent glazed window pane
        if (lw >= 6) {
          ctx.save();
          ctx.globalAlpha = 0.72;
          ctx.fillStyle = pal.glass;
          ctx.fillRect(lx + 2, y + 5, lw - 4, 5);
          ctx.globalAlpha = 0.55;
          ctx.fillStyle = pal.shine;
          ctx.fillRect(lx + 3, y + 6, Math.max(1, lw - 8), 1);
          ctx.restore();
        }
        // Brass/chrome vertical pull handle near center seam
        const hx = isLeft ? lx + lw - 3 : lx + 2;
        if (hx >= lx + 1 && hx <= lx + lw - 2) {
          ctx.fillStyle = pal.handle;
          ctx.fillRect(hx, y + 8, 1, 4);
        }
      };

      drawLeaf(x, leafW, true);
      drawLeaf(x + w - leafW, leafW, false);
      ctx.restore();

      // Side door jamb posts framing the track
      ctx.fillStyle = '#120e17';
      ctx.fillRect(x - 1, y + 2, 3, h - 3);
      ctx.fillRect(x + w - 2, y + 2, 3, h - 3);
      ctx.fillStyle = pal.trim;
      ctx.fillRect(x, y + 3, 1, h - 5);
      ctx.fillRect(x + w - 1, y + 3, 1, h - 5);

      if (isHovered) {
        ctx.save();
        ctx.strokeStyle = door.accent || '#ffbd59';
        ctx.lineWidth = 1;
        ctx.globalAlpha = 0.75 + Math.sin(t * 7) * 0.2;
        ctx.strokeRect(x + 0.5, y + 2.5, w - 1, h - 4);
        ctx.restore();
      }
      return;
    }

    // --- VERTICAL DOORS ---
    if (door.style === 'bar') {
      // Femme Soule's Bar: ornate burgundy & gold speakeasy swinging door at (35, 11)!
      // Warm neon-pink floor spill widens smoothly as the bar door swings open
      if (eased > 0.04) {
        ctx.save();
        ctx.globalAlpha = 0.16 * eased;
        ctx.fillStyle = '#ff6ec7';
        ctx.fillRect(x - 6 * eased, y + 2, 16 + 10 * eased, h - 4);
        ctx.restore();
      }

      // Top & bottom brass jamb posts
      ctx.fillStyle = '#140912';
      ctx.fillRect(x + 4, y - 1, 8, 3);
      ctx.fillRect(x + 4, y + h - 2, 8, 3);
      ctx.fillStyle = pal.trim;
      ctx.fillRect(x + 5, y, 6, 1);
      ctx.fillRect(x + 5, y + h - 1, 6, 1);

      // Swinging mahogany & gold door leaf hinged at top jamb (x+7, y+1), swinging right into the bar!
      const angle = eased * (Math.PI * 0.46); // 0 -> ~83 deg open into the bar
      const leafLen = h - 3;
      ctx.save();
      ctx.translate(x + 8, y + 1);
      ctx.rotate(-angle);
      // Drop shadow
      ctx.fillStyle = 'rgba(10, 4, 12, 0.45)';
      ctx.fillRect(-2, 1, 5, leafLen);
      // Mahogany door body + gold border & brass push plate
      ctx.fillStyle = pal.frame;
      ctx.fillRect(-3, 0, 6, leafLen);
      ctx.fillStyle = pal.wood;
      ctx.fillRect(-2, 1, 4, leafLen - 2);
      ctx.fillStyle = pal.trim;
      ctx.fillRect(-1, 2, 2, leafLen - 4);
      // Glowing neon-pink etched glass inset & brass knob
      ctx.fillStyle = pal.glass;
      ctx.fillRect(-1, 3, 2, 4);
      ctx.fillStyle = pal.handle;
      ctx.fillRect(-2, leafLen - 4, 4, 2);
      ctx.restore();

      // Tiny overhead speakeasy status lamp
      ctx.fillStyle = ledColor;
      ctx.fillRect(x + 7, y, 2, 1);
    } else {
      // Vertical double sliding cafe/office doors (e.g. Cafe West entrance x=22, y=15..17)
      const halfH = h / 2;
      const slide = eased * (halfH - 4);
      const leafH = Math.max(4, Math.ceil(halfH - slide));

      // Floor track groove
      ctx.fillStyle = 'rgba(12, 8, 14, 0.4)';
      ctx.fillRect(x + 6, y, 4, h);

      ctx.save();
      ctx.beginPath();
      ctx.rect(x + 3, y, 10, h);
      ctx.clip();

      const drawVLeaf = (ly, lh, isTop) => {
        if (lh <= 0) return;
        ctx.fillStyle = pal.frame;
        ctx.fillRect(x + 4, ly, 8, lh);
        ctx.fillStyle = pal.wood;
        ctx.fillRect(x + 5, ly + 1, 6, Math.max(0, lh - 2));
        if (lh >= 6) {
          ctx.save();
          ctx.globalAlpha = 0.72;
          ctx.fillStyle = pal.glass;
          ctx.fillRect(x + 6, ly + 2, 4, lh - 4);
          ctx.restore();
        }
        const hy = isTop ? ly + lh - 3 : ly + 2;
        ctx.fillStyle = pal.handle;
        ctx.fillRect(x + 5, hy, 2, 1);
      };

      drawVLeaf(y, leafH, true);
      drawVLeaf(y + h - leafH, leafH, false);
      ctx.restore();

      // Top & bottom jamb posts + LED
      ctx.fillStyle = '#120e17';
      ctx.fillRect(x + 3, y - 1, 10, 3);
      ctx.fillRect(x + 3, y + h - 2, 10, 3);
      ctx.fillStyle = pal.trim;
      ctx.fillRect(x + 4, y, 8, 1);
      ctx.fillRect(x + 4, y + h - 1, 8, 1);
      ctx.fillStyle = ledColor;
      ctx.fillRect(x + 7, y, 2, 1);
    }

    if (isHovered) {
      ctx.save();
      ctx.strokeStyle = door.accent || '#ffbd59';
      ctx.lineWidth = 1;
      ctx.globalAlpha = 0.75 + Math.sin(t * 7) * 0.2;
      ctx.strokeRect(x + 2.5, y + 0.5, w - 5, h - 1);
      ctx.restore();
    }
  }

  drawDoorTooltip(ctx, door) {
    const st = this.getDoorState(door.id);
    const stateLabel = st.open >= 0.5 ? 'OPEN · CLICK TO CLOSE' : 'CLOSED · CLICK TO OPEN';
    this.drawLabPropTooltip(ctx, {
      ...door,
      label: `${door.label} DOOR · ${stateLabel}`,
    });
  }

  drawLabPropTooltip(ctx, prop) {
    const uiScale = this.scale * (1 + (this.camera.zoom - 1) * 0.22);
    const fontPx = Math.max(10, Math.round(5.2 * uiScale));
    ctx.font = `700 ${fontPx}px Consolas, "Courier New", monospace`;
    ctx.textBaseline = 'middle';
    const label = prop.label;
    const padX = 8;
    const bw = Math.ceil(ctx.measureText(label).width) + padX * 2;
    const bh = fontPx + 8;
    const pt = this.worldToScreen((prop.x + prop.w / 2) * TILE, prop.y * TILE);
    const cx = Math.round(pt.x);
    const bx = Math.max(6, Math.min(this.cssW - bw - 6, Math.round(cx - bw / 2)));
    const by = Math.max(6, Math.round(pt.y) - bh - 6);
    const accent = prop.accent || (this.worldline === 'sg0' ? '#ff6b6b' : '#ff9c42');

    ctx.fillStyle = 'rgba(8, 6, 16, 0.85)';
    ctx.fillRect(bx - 1, by + 1, bw + 4, bh + 3);
    ctx.fillStyle = accent;
    ctx.fillRect(bx - 2, by - 2, bw + 4, bh + 4);
    ctx.fillStyle = '#1b1424';
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = '#fff5e6';
    ctx.fillText(label, bx + padX, Math.round(by + bh / 2) + 0.5);
  }

  drawReadingSteinerOverlay(ctx, t) {
    // Dramatic Steins;Gate Reading Steiner worldline-shift distortion + Nixie tube convergence readout!
    const p = Math.max(0, Math.min(1, this.steinerTimer / 1.65)); // 1 -> 0
    const isZero = this.steinerTarget === 'sg0';

    // Chromatic horizontal warp bands
    const bandAlpha = Math.min(0.45, p * 0.55);
    for (let i = 0; i < 14; i++) {
      const by = Math.floor(((i * 31 + t * 240) % this.cssH));
      const bh = 3 + (i % 5) * 3;
      ctx.fillStyle = i % 2 === 0
        ? `rgba(${isZero ? '255,70,85' : '255,168,66'}, ${(bandAlpha * 0.45).toFixed(2)})`
        : `rgba(110,200,255, ${(bandAlpha * 0.32).toFixed(2)})`;
      ctx.fillRect(0, by, this.cssW, bh);
    }

    // Brief white-amber flash on entry
    if (p > 0.72) {
      const flash = ((p - 0.72) / 0.28) * 0.52;
      ctx.fillStyle = isZero
        ? `rgba(255, 220, 225, ${flash.toFixed(2)})`
        : `rgba(255, 245, 215, ${flash.toFixed(2)})`;
      ctx.fillRect(0, 0, this.cssW, this.cssH);
    }

    // Centered Nixie Tube Divergence Meter readout banner
    const cardW = Math.min(this.cssW - 32, 340);
    const cardH = 66;
    const cx = Math.round((this.cssW - cardW) / 2);
    const cy = Math.round((this.cssH - cardH) / 2);
    const fade = Math.min(1, p * 2.4);

    ctx.save();
    ctx.globalAlpha = fade;
    ctx.fillStyle = 'rgba(12, 9, 18, 0.92)';
    ctx.fillRect(cx, cy, cardW, cardH);
    ctx.strokeStyle = isZero ? '#ff5252' : '#ff9c42';
    ctx.lineWidth = 2;
    ctx.strokeRect(cx + 1, cy + 1, cardW - 2, cardH - 2);

    const digits = p > 0.6
      ? `${Math.floor(Math.random() * 2)}.${String(Math.floor(Math.random() * 999999)).padStart(6, '0')}`
      : (isZero ? '1.130205' : '1.048596');

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 22px Consolas, "Courier New", monospace';
    ctx.fillStyle = isZero ? '#ff6464' : '#ffaa4c';
    ctx.fillText(`${digits}%`, cx + cardW / 2, cy + 26);

    ctx.font = '700 11px Consolas, "Courier New", monospace';
    ctx.fillStyle = isZero ? '#ffbec4' : '#ffe3b8';
    ctx.fillText(
      isZero ? 'READING STEINER · STEINS;GATE 0 (β WORLDLINE)' : 'READING STEINER · STEINS;GATE WORLDLINE',
      cx + cardW / 2,
      cy + 49,
    );
    ctx.textAlign = 'left';
    ctx.restore();
  }

  drawFishTankTooltip(ctx, fishCount) {
    const tank = FURNITURE.find((f) => f.type === 'fish_tank') || { x: 31, y: 17, w: 3, h: 2 };
    const uiScale = this.scale * (1 + (this.camera.zoom - 1) * 0.22);
    const fontPx = Math.max(10, Math.round(5.4 * uiScale));
    ctx.font = `700 ${fontPx}px Consolas, "Courier New", monospace`;
    ctx.textBaseline = 'middle';
    const label = `FISH TANK (${fishCount}) · CLICK`;
    const padX = 7;
    const iconW = Math.max(10, Math.round(fontPx * 1.0));
    const bw = Math.ceil(ctx.measureText(label).width) + padX * 2 + iconW + 5;
    const bh = fontPx + 8;
    const pt = this.worldToScreen((tank.x + tank.w / 2) * TILE, tank.y * TILE);
    const cx = Math.round(pt.x);
    const bx = Math.max(6, Math.min(this.cssW - bw - 6, Math.round(cx - bw / 2)));
    const by = Math.max(6, Math.round(pt.y) - bh - 8);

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
    const uiScale = this.scale * (1 + (this.camera.zoom - 1) * 0.22);
    const fontPx = Math.max(10, Math.round(5.4 * uiScale));
    ctx.font = `700 ${fontPx}px Consolas, "Courier New", monospace`;
    ctx.textBaseline = 'middle';
    const label = `${arcade.label || 'RETRO ARCADE'} · PLAY`;
    const padX = 7;
    const iconW = Math.max(10, Math.round(fontPx * 1.0));
    const bw = Math.ceil(ctx.measureText(label).width) + padX * 2 + iconW + 5;
    const bh = fontPx + 8;
    const pt = this.worldToScreen((arcade.x + arcade.w / 2) * TILE, arcade.y * TILE);
    const cx = Math.round(pt.x);
    const bx = Math.max(6, Math.min(this.cssW - bw - 6, Math.round(cx - bw / 2)));
    const by = Math.max(6, Math.round(pt.y) - bh - 10);

    const accent = arcade.cabinetStyle === 'pokemon'
      ? '#ff6b6b'
      : arcade.cabinetStyle === 'snake'
        ? '#64e38c'
        : '#5ce1e6';
    const bg = arcade.cabinetStyle === 'pokemon'
      ? '#3d141c'
      : arcade.cabinetStyle === 'snake'
        ? '#123626'
        : '#221542';

    ctx.fillStyle = 'rgba(8, 6, 16, 0.8)';
    ctx.fillRect(bx - 1, by + 1, bw + 4, bh + 3);
    ctx.fillStyle = accent;
    ctx.fillRect(bx - 2, by - 2, bw + 4, bh + 4);
    ctx.fillStyle = bg;
    ctx.fillRect(bx, by, bw, bh);

    // Crisp mini pixel joystick / Pokéball icon inside tooltip
    const u = Math.max(1, Math.round(iconW / 8));
    const ix = bx + padX;
    const iy = Math.round(by + (bh - 6 * u) / 2);
    if (arcade.cabinetStyle === 'pokemon') {
      ctx.fillStyle = '#ff4d4d';
      ctx.fillRect(ix + u, iy, 6 * u, 3 * u);
      ctx.fillStyle = '#f7f3eb';
      ctx.fillRect(ix + u, iy + 3 * u, 6 * u, 3 * u);
      ctx.fillStyle = '#171324';
      ctx.fillRect(ix + u, iy + 3 * u, 6 * u, u);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ix + 3 * u, iy + 2 * u, 2 * u, 2 * u);
    } else {
      ctx.fillStyle = '#ffbe55';
      ctx.fillRect(ix + 2 * u, iy, 3 * u, 3 * u);
      ctx.fillStyle = '#d8d2eb';
      ctx.fillRect(ix + 3 * u, iy + 3 * u, u, 2 * u);
      ctx.fillStyle = accent;
      ctx.fillRect(ix + u, iy + 5 * u, 6 * u, u);
    }

    ctx.fillStyle = '#fff5e6';
    ctx.fillText(label, ix + iconW + 4, Math.round(by + bh / 2) + 0.5);
  }

  drawAgentHUD(ctx, ent, emphasize, t, placedBubbles = []) {
    const s = this.scale * (1 + (this.camera.zoom - 1) * 0.26);
    const activeSocial = ent.socialBubble && ent.socialBubble.until > t ? ent.socialBubble : null;
    const badge = activeSocial
      ? (SOCIAL_BUBBLE_STYLE[activeSocial.style] || SOCIAL_BUBBLE_STYLE.chat)
      : (STATUS_BADGE[ent.status] || STATUS_BADGE.idle);
    const footPt = this.worldToScreen(ent.x, ent.y);
    const headPt = this.worldToScreen(ent.x, ent.y - 29);
    const cx = Math.round(footPt.x);
    const footY = Math.round(footPt.y);
    const headY = Math.round(headPt.y);

    // Skip agents completely outside zoomed camera viewport
    if (cx < -60 || cx > this.cssW + 60 || footY < -40 || headY > this.cssH + 40) return;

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

    ctx.fillStyle = ent.isVisitor ? (ent.visitorAccent || '#7ad4ff') : '#0d0b14';
    ctx.fillRect(nx - 1, ny - 1, nameW + 2, nameH + 2);
    ctx.fillStyle = emphasize ? '#ffbe55' : (ent.isVisitor ? 'rgba(18, 32, 48, 0.95)' : 'rgba(20, 18, 32, 0.92)');
    ctx.fillRect(nx, ny, nameW, nameH);
    ctx.fillStyle = emphasize ? '#14121f' : (ent.isVisitor ? '#e8f8ff' : '#f7f3eb');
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
    const uiScale = this.scale * (1 + (this.camera.zoom - 1) * 0.22);
    const fontPx = Math.max(9, Math.round(4.4 * uiScale));
    ctx.font = `700 ${fontPx}px Consolas, "Courier New", monospace`;
    ctx.textBaseline = 'middle';
    for (const item of labels) {
      const pt = this.worldToScreen(item.x, item.y);
      if (pt.x < -30 || pt.x > this.cssW + 30 || pt.y < -20 || pt.y > this.cssH + 20) continue;
      const pad = 4;
      const w = Math.ceil(ctx.measureText(item.label).width) + pad * 2;
      const h = fontPx + 4;
      const rx = Math.round(pt.x - w / 2);
      const ry = Math.round(pt.y - h / 2);
      ctx.fillStyle = item.border;
      ctx.fillRect(rx - 1, ry - 1, w + 2, h + 2);
      ctx.fillStyle = '#191422';
      ctx.fillRect(rx, ry, w, h);
      ctx.fillStyle = item.color;
      ctx.fillText(item.label, rx + pad, Math.round(ry + h / 2) + 0.5);
    }
  }

  updateAndDrawParticles(ctx, dt, t = 0) {
    const uiScale = this.scale * (1 + (this.camera.zoom - 1) * 0.22);
    const fontPx = Math.max(11, Math.round(6.2 * uiScale));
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
      const pt = this.worldToScreen(p.x, p.y);
      if (pt.x < -40 || pt.x > this.cssW + 40 || pt.y < -30 || pt.y > this.cssH + 30) continue;
      const pxX = Math.round(pt.x);
      const pxY = Math.round(pt.y);
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      let textOffsetX = 0;
      if (p.icon) {
        const u = Math.max(1, Math.round(uiScale * 0.75));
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

  drawVisitorBanner(ctx, dt) {
    const b = this.visitorBanner;
    if (!b) return;
    b.life -= dt;
    if (b.life <= 0) {
      this.visitorBanner = null;
      return;
    }
    const elapsed = b.maxLife - b.life;
    const alpha = elapsed < 0.28
      ? elapsed / 0.28
      : b.life < 0.55
        ? Math.max(0, b.life / 0.55)
        : 1;
    const slideOffset = elapsed < 0.28 ? Math.round((1 - elapsed / 0.28) * -18) : 0;

    const s = this.scale;
    const titlePx = Math.max(11, Math.round(6.2 * s));
    const subPx = Math.max(10, Math.round(5.0 * s));
    const headerText = `SPECIAL EVENT · ${b.labNo} · ${b.name.toUpperCase()} VISITING!`;
    const subText = `"${b.line}"`;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${titlePx}px Consolas, "Courier New", monospace`;
    const w1 = Math.ceil(ctx.measureText(headerText).width);
    ctx.font = `700 ${subPx}px Consolas, "Courier New", monospace`;
    const w2 = Math.ceil(ctx.measureText(subText).width);

    const padX = 14;
    const bw = Math.min(this.cssW - 24, Math.max(w1, w2) + padX * 2);
    const bh = titlePx + subPx + 18;
    const bx = Math.round((this.cssW - bw) / 2);
    const by = Math.round(12 + slideOffset);
    const accent = b.accent || '#7ad4ff';

    ctx.fillStyle = 'rgba(8, 6, 16, 0.86)';
    ctx.fillRect(bx - 3, by - 3, bw + 6, bh + 6);
    ctx.fillStyle = accent;
    ctx.fillRect(bx - 2, by - 2, bw + 4, bh + 4);
    ctx.fillStyle = '#151929';
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = accent;
    ctx.fillRect(bx, by, 4, bh);

    ctx.font = `700 ${titlePx}px Consolas, "Courier New", monospace`;
    ctx.fillStyle = accent;
    ctx.fillText(headerText, bx + padX, by + Math.round(titlePx * 0.5) + 6);

    ctx.font = `700 ${subPx}px Consolas, "Courier New", monospace`;
    ctx.fillStyle = '#f7f3eb';
    ctx.fillText(subText, bx + padX, by + titlePx + Math.round(subPx * 0.5) + 11);
    ctx.restore();
  }
}
