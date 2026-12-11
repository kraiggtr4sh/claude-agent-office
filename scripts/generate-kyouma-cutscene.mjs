// C:\Users\lamng\claude-agent-office\scripts\generate-kyouma-cutscene.mjs
// JavaScript (ESM) / generate-kyouma-cutscene.mjs / Node.js / x64 / Windows / claude-agent-office
// Generates a FULL-BODY 12-frame 64x96 (768x96) 2D pixel-art animated sprite sheet
// of Okabe Rintaro (Hououin Kyouma) with rich dramatic cel-shadowing, full-length flowing
// white lab coat tails, olive trousers, brown loafers, and Steins;Gate 0 black-suit variant!

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_FILE = path.join(ROOT, 'public', 'assets', 'cutscenes', 'okabe_kyouma_cutscene.png');

const FW = 64;
const FH = 96;
const FRAMES = 12;

// --- Zero-Dependency PNG Encoder ---
const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  CRC_TABLE[i] = c >>> 0;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const tb = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([tb, data])), 0);
  return Buffer.concat([len, tb, data, crc]);
}
function encodePng(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const raw = Buffer.alloc(height * (1 + width * 4));
  for (let y = 0; y < height; y++) {
    raw[y * (1 + width * 4)] = 0;
    rgba.copy(raw, y * (1 + width * 4) + 1, y * width * 4, (y + 1) * width * 4);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([sig, pngChunk('IHDR', ihdr), pngChunk('IDAT', idat), pngChunk('IEND', Buffer.alloc(0))]);
}

const PAL = {
  ink:        [0x12, 0x0e, 0x1c, 255],
  hairDark:   [0x17, 0x12, 0x1a, 255],
  hairBase:   [0x2e, 0x24, 0x2c, 255],
  hairMid:    [0x47, 0x38, 0x42, 255],
  hairHi:     [0x6e, 0x59, 0x66, 255],
  skinLight:  [0xff, 0xeb, 0xd4, 255],
  skinBase:   [0xf7, 0xd4, 0xb0, 255],
  skinShade:  [0xd1, 0x97, 0x73, 255],
  skinDeep:   [0x9e, 0x62, 0x45, 255],
  eyeWhite:   [0xfc, 0xfa, 0xf5, 255],
  eyeIris:    [0x94, 0x50, 0x22, 255],
  eyeGlint:   [0xff, 0xdc, 0x78, 255],
  mouthDark:  [0x6b, 0x20, 0x2a, 255],
  mouthRed:   [0xbf, 0x43, 0x4d, 255],
  // Rich 4-tone cel-shaded anime white lab coat!
  coatHi:     [0xff, 0xff, 0xff, 255],
  coatBase:   [0xe6, 0xee, 0xf8, 255],
  coatShade:  [0xb3, 0xc3, 0xdb, 255],
  coatDeep:   [0x78, 0x8a, 0xab, 255],
  coatLining: [0x4c, 0x5a, 0x78, 255],
  // Recessed charcoal-grey tee
  teeHi:      [0x80, 0x8a, 0x9c, 255],
  teeBase:    [0x5e, 0x66, 0x75, 255],
  teeShade:   [0x3f, 0x45, 0x54, 255],
  teeDark:    [0x24, 0x28, 0x33, 255],
  // Iconic olive-khaki trousers + dark brown loafers!
  pantsHi:    [0x8f, 0x91, 0x6e, 255],
  pantsBase:  [0x6e, 0x70, 0x50, 255],
  pantsShade: [0x4a, 0x4d, 0x34, 255],
  pantsDeep:  [0x2e, 0x30, 0x20, 255],
  shoeHi:     [0x6b, 0x47, 0x32, 255],
  shoeBase:   [0x4a, 0x2f, 0x20, 255],
  shoeDark:   [0x29, 0x19, 0x10, 255],
  // S;G 0 Black Suit Okabe
  suitHi:     [0x46, 0x4c, 0x63, 255],
  suitBase:   [0x29, 0x2d, 0x3d, 255],
  suitShade:  [0x19, 0x1c, 0x29, 255],
  suitDeep:   [0x0f, 0x11, 0x1a, 255],
  phoneBody:  [0x3c, 0x46, 0x59, 255],
  phoneHi:    [0x80, 0x92, 0xb0, 255],
  phoneGlow:  [0x68, 0xe8, 0xff, 255],
  sparkGold:  [0xff, 0xe0, 0x66, 255],
  sparkWht:   [0xff, 0xfc, 0xe8, 255],
  sparkAmb:   [0xff, 0x8c, 0x3b, 255],
};

class PixCanvas {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.buf = Buffer.alloc(w * h * 4);
  }
  px(x, y, col) {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || ix >= this.w || iy < 0 || iy >= this.h) return;
    const i = (iy * this.w + ix) * 4;
    this.buf[i] = col[0];
    this.buf[i + 1] = col[1];
    this.buf[i + 2] = col[2];
    this.buf[i + 3] = col[3];
  }
  alphaAt(x, y) {
    if (x < 0 || x >= this.w || y < 0 || y >= this.h) return 0;
    return this.buf[(y * this.w + x) * 4 + 3];
  }
  rect(x, y, w, h, col) {
    const x0 = Math.round(x);
    const y0 = Math.round(y);
    const x1 = Math.round(x + w);
    const y1 = Math.round(y + h);
    for (let yy = y0; yy < y1; yy++) {
      for (let xx = x0; xx < x1; xx++) this.px(xx, yy, col);
    }
  }
  ellipse(cx, cy, rx, ry, col) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x - cx) / rx;
        const dy = (y - cy) / ry;
        if (dx * dx + dy * dy <= 1.0) this.px(x, y, col);
      }
    }
  }
  line(x0, y0, x1, y1, col, thickness = 1) {
    let ix0 = Math.round(x0), iy0 = Math.round(y0);
    const ix1 = Math.round(x1), iy1 = Math.round(y1);
    const dx = Math.abs(ix1 - ix0), sx = ix0 < ix1 ? 1 : -1;
    const dy = -Math.abs(iy1 - iy0), sy = iy0 < iy1 ? 1 : -1;
    let err = dx + dy;
    const r = Math.floor(thickness / 2);
    while (true) {
      if (thickness <= 1) this.px(ix0, iy0, col);
      else this.rect(ix0 - r, iy0 - r, thickness, thickness, col);
      if (ix0 === ix1 && iy0 === iy1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; ix0 += sx; }
      if (e2 <= dx) { err += dx; iy0 += sy; }
    }
  }
  poly(pts, col) {
    let minY = this.h, maxY = 0;
    for (const [, y] of pts) {
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    minY = Math.max(0, Math.floor(minY));
    maxY = Math.min(this.h - 1, Math.ceil(maxY));
    for (let y = minY; y <= maxY; y++) {
      const xs = [];
      for (let i = 0; i < pts.length; i++) {
        const [x1, y1] = pts[i];
        const [x2, y2] = pts[(i + 1) % pts.length];
        if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) {
          xs.push(x1 + ((y - y1) * (x2 - x1)) / (y2 - y1));
        }
      }
      xs.sort((a, b) => a - b);
      for (let i = 0; i < xs.length; i += 2) {
        const xStart = Math.max(0, Math.floor(xs[i]));
        const xEnd = Math.min(this.w - 1, Math.ceil(xs[i + 1]));
        for (let x = xStart; x <= xEnd; x++) this.px(x, y, col);
      }
    }
  }
  polyStroke(pts, col) {
    for (let i = 0; i < pts.length; i++) {
      const [x1, y1] = pts[i];
      const [x2, y2] = pts[(i + 1) % pts.length];
      this.line(x1, y1, x2, y2, col, 1);
    }
  }
  outline(col = PAL.ink) {
    const toDraw = [];
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (this.alphaAt(x, y) > 0) continue;
        if (
          this.alphaAt(x - 1, y) > 0
          || this.alphaAt(x + 1, y) > 0
          || this.alphaAt(x, y - 1) > 0
          || this.alphaAt(x, y + 1) > 0
        ) {
          toDraw.push([x, y]);
        }
      }
    }
    for (const [x, y] of toDraw) this.px(x, y, col);
  }
}

// ============================================================================
// FULL-BODY OKABE RINTARO (64 x 96) WITH RICH DRAMATIC ANIME SHADOWING!
// ============================================================================
function drawOkabeHead(c, cx, cy, opts = {}) {
  const {
    tilt = 0,
    mouth = 'smirk',
    brow = 'intense',
    wind = 0,
    shadowHalf = false,
  } = opts;

  const hx = cx + tilt;
  const hy = cy;

  // Short flicked nape spikes behind neck
  c.poly([[hx - 6, hy + 5], [hx - 8 - wind, hy + 8], [hx - 3, hy + 8]], PAL.hairDark);
  c.poly([[hx + 6, hy + 5], [hx + 8 + wind, hy + 8], [hx + 3, hy + 8]], PAL.hairDark);

  // Lean neck + deep cast chin shadow
  c.rect(hx - 3, hy + 8, 7, 7, PAL.ink);
  c.rect(hx - 2, hy + 8, 5, 7, PAL.skinShade);
  c.rect(hx - 1, hy + 10, 3, 5, PAL.skinBase);
  c.rect(hx - 2, hy + 8, 5, 3, PAL.skinDeep);

  // Visible ears
  c.rect(hx - 8, hy + 1, 2, 4, PAL.ink);
  c.px(hx - 7, hy + 2, PAL.skinShade);
  c.rect(hx + 7, hy + 1, 2, 4, PAL.ink);
  c.px(hx + 7, hy + 2, PAL.skinBase);

  // Lean angular anime male jaw + dramatic cel-shadowing!
  const facePts = [
    [hx - 7, hy - 5],
    [hx + 7, hy - 5],
    [hx + 7, hy + 2],
    [hx + 4, hy + 8],
    [hx, hy + 10],
    [hx - 4, hy + 8],
    [hx - 7, hy + 2],
  ];
  c.poly(facePts, PAL.skinBase);
  // Crisp anime cel-shadow on left cheek + forehead + under-jaw!
  c.poly([[hx - 7, hy - 4], [hx - 4, hy - 4], [hx - 4, hy + 8], [hx - 7, hy + 2]], PAL.skinShade);
  c.rect(hx - 6, hy - 5, 13, 2, PAL.skinShade);
  if (shadowHalf) {
    c.poly([[hx - 7, hy - 5], [hx + 1, hy - 5], [hx + 1, hy + 10], [hx - 4, hy + 8], [hx - 7, hy + 2]], PAL.skinShade);
    c.poly([[hx - 7, hy - 5], [hx - 3, hy - 5], [hx - 3, hy + 8], [hx - 7, hy + 2]], PAL.skinDeep);
  }
  c.line(hx - 7, hy + 2, hx - 4, hy + 8, PAL.ink, 1);
  c.line(hx - 4, hy + 8, hx, hy + 10, PAL.ink, 1);
  c.line(hx, hy + 10, hx + 4, hy + 8, PAL.ink, 1);
  c.line(hx + 4, hy + 8, hx + 7, hy + 2, PAL.ink, 1);

  // Subtle stubble
  c.px(hx - 2, hy + 8, PAL.skinDeep);
  c.px(hx, hy + 9, PAL.skinDeep);
  c.px(hx + 2, hy + 8, PAL.skinDeep);

  // Sharp intense anime eyes
  const drawEye = (ex, ey, isLeft) => {
    if (brow === 'sad') {
      c.rect(ex - 2, ey + 1, 4, 2, PAL.eyeWhite);
      c.rect(ex - 1, ey + 1, 2, 2, PAL.eyeIris);
      c.line(ex - 2, ey, ex + 2, ey, PAL.ink, 1);
      c.line(ex - 2, ey - 1, ex + 2, ey - 2, PAL.ink, 1);
      return;
    }
    c.rect(ex - 2, ey, 4, 3, PAL.eyeWhite);
    c.rect(ex - 1, ey, 2, 3, PAL.eyeIris);
    c.px(ex, ey + 1, PAL.ink);
    c.px(ex + (isLeft ? 1 : -1), ey, PAL.eyeGlint);
    c.line(ex - 2, ey - 1, ex + 2, ey - 1, PAL.ink, 1);
    if (brow === 'wild') {
      c.line(ex - 2, ey - (isLeft ? 3 : 2), ex + 2, ey - (isLeft ? 2 : 3), PAL.ink, 1);
    } else {
      c.line(ex - 2, ey - 2, ex + 2, ey - (isLeft ? 1 : 2), PAL.ink, 1);
    }
  };
  drawEye(hx - 4, hy + 1, true);
  drawEye(hx + 4, hy + 1, false);

  // Nose shadow
  c.px(hx, hy + 4, PAL.skinShade);
  c.px(hx, hy + 5, PAL.skinDeep);

  // Mouth
  if (mouth === 'laugh' || mouth === 'shout') {
    const mh = mouth === 'laugh' ? 3 : 3;
    c.rect(hx - 2, hy + 6, 5, mh, PAL.mouthDark);
    c.rect(hx - 1, hy + 6, 3, 1, PAL.eyeWhite);
    c.rect(hx - 1, hy + 8, 3, 1, PAL.mouthRed);
  } else if (mouth === 'talk') {
    c.rect(hx - 1, hy + 6, 3, 2, PAL.mouthDark);
  } else if (mouth === 'somber') {
    c.line(hx - 2, hy + 6, hx + 2, hy + 6, PAL.skinDeep, 1);
  } else {
    c.line(hx - 2, hy + 6, hx + 2, hy + 5, PAL.ink, 1);
  }

  // Sleek VN/Movie swept-back spiky dark Okabe hair!
  c.poly([
    [hx - 7, hy + 1],
    [hx - 8, hy - 4],
    [hx - 7, hy - 9],
    [hx - 4, hy - 12],
    [hx - 1, hy - 11],
    [hx + 1, hy - 14 - wind],
    [hx + 4, hy - 11],
    [hx + 6, hy - 13 - wind],
    [hx + 8, hy - 8],
    [hx + 8, hy - 3],
    [hx + 7, hy + 1],
    [hx + 6, hy - 5],
    [hx + 3, hy - 6],
    [hx, hy - 5],
    [hx - 3, hy - 6],
    [hx - 6, hy - 5],
  ], PAL.hairBase);
  c.poly([[hx - 7, hy - 6], [hx - 11 - wind, hy - 8], [hx - 6, hy - 9]], PAL.hairDark);
  c.poly([[hx + 7, hy - 6], [hx + 11 + wind, hy - 9], [hx + 6, hy - 10]], PAL.hairDark);
  c.line(hx - 6, hy - 4, hx - 6, hy + 3, PAL.hairDark, 1);
  c.line(hx + 6, hy - 4, hx + 6, hy + 3, PAL.hairDark, 1);
  // 3 loose bangs over forehead
  c.line(hx - 4, hy - 5, hx - 4, hy - 2, PAL.hairDark, 1);
  c.line(hx, hy - 5, hx, hy - 1, PAL.hairDark, 1);
  c.line(hx + 3, hy - 5, hx + 4, hy - 2, PAL.hairDark, 1);
  // Swept highlights
  c.line(hx - 3, hy - 10, hx - 2, hy - 7, PAL.hairMid, 1);
  c.line(hx, hy - 11, hx + 1, hy - 8, PAL.hairHi, 1);
  c.line(hx + 3, hy - 11, hx + 4, hy - 8, PAL.hairHi, 1);
}

// ============================================================================
// FULL-BODY OKABE LOWER BODY + FULL-LENGTH FLOWING LAB COAT (y = 33..93)
// ============================================================================
function drawOkabeFullBody(c, cx, topY, opts = {}) {
  const {
    wind = 0,
    stance = 'normal', // 'normal' | 'wide' | 'stride'
    blackSuit = false,
    leftArm = 'down',
    rightArm = 'down',
  } = opts;

  const waistY = topY + 21; // y = 54
  const hemY = topY + 46;   // y = 79 (classic knee-length lab coat hem!)
  const spread = stance === 'wide' ? 3 : stance === 'stride' ? 2 : 1;

  const cHi = blackSuit ? PAL.suitHi : PAL.coatHi;
  const cBase = blackSuit ? PAL.suitBase : PAL.coatBase;
  const cShade = blackSuit ? PAL.suitShade : PAL.coatShade;
  const cDeep = blackSuit ? PAL.suitDeep : PAL.coatDeep;
  const cLining = blackSuit ? PAL.suitDeep : PAL.coatLining;
  const tHi = blackSuit ? PAL.suitBase : PAL.teeHi;
  const tBase = blackSuit ? PAL.suitShade : PAL.teeBase;
  const tShade = blackSuit ? PAL.suitDeep : PAL.teeShade;
  const pHi = blackSuit ? PAL.suitHi : PAL.pantsHi;
  const pBase = blackSuit ? PAL.suitBase : PAL.pantsBase;
  const pShade = blackSuit ? PAL.suitShade : PAL.pantsShade;
  const sHi = blackSuit ? PAL.suitHi : PAL.shoeHi;
  const sBase = blackSuit ? PAL.suitShade : PAL.shoeBase;

  // 1. Dark inner lab coat back panel billowing behind his knees!
  const coatBack = [
    [cx - 10, topY + 12],
    [cx + 10, topY + 12],
    [cx + 14 + wind * 2, hemY + 2],
    [cx - 14 - wind * 2, hemY + 2],
  ];
  c.poly(coatBack, cLining);
  c.line(cx - 8, topY + 20, cx - 10 - wind, hemY, cDeep, 2);
  c.line(cx + 8, topY + 20, cx + 10 + wind, hemY, cDeep, 2);
  c.polyStroke(coatBack, PAL.ink);

  // 2. Full-length Olive-Khaki Trousers (or S;G 0 Dark Slacks) + cel-shaded knee folds!
  const lLeg = [
    [cx - 7, waistY],
    [cx, waistY],
    [cx - 1 - spread, waistY + 18],
    [cx - 2 - spread, waistY + 34],
    [cx - 7 - spread, waistY + 34],
    [cx - 8 - Math.floor(spread / 2), waistY + 17],
  ];
  const rLeg = [
    [cx, waistY],
    [cx + 7, waistY],
    [cx + 8 + Math.floor(spread / 2), waistY + 17],
    [cx + 7 + spread, waistY + 34],
    [cx + 2 + spread, waistY + 34],
    [cx + 1 + spread, waistY + 18],
  ];
  c.poly(lLeg, pBase);
  c.poly(rLeg, pBase);
  // Crisp thigh highlights & inner leg deep cast shadow!
  c.line(cx - 5, waistY + 6, cx - 5 - spread, waistY + 32, pHi, 1);
  c.line(cx + 4, waistY + 6, cx + 4 + spread, waistY + 32, pHi, 1);
  c.line(cx - 2, waistY + 4, cx - 3 - spread, waistY + 33, pShade, 2);
  c.line(cx + 2, waistY + 4, cx + 3 + spread, waistY + 33, pShade, 2);
  // Cast shadow on upper thighs from lab coat / tee
  c.rect(cx - 7, waistY, 15, 4, pShade);
  c.polyStroke(lLeg, PAL.ink);
  c.polyStroke(rLeg, PAL.ink);

  // 3. Brown Loafers (grounded with crisp soles!)
  const lShoe = [[cx - 9 - spread, waistY + 33], [cx - 2 - spread, waistY + 33], [cx - 2 - spread, waistY + 39], [cx - 10 - spread, waistY + 39]];
  const rShoe = [[cx + 2 + spread, waistY + 33], [cx + 9 + spread, waistY + 33], [cx + 10 + spread, waistY + 39], [cx + 2 + spread, waistY + 39]];
  c.poly(lShoe, sBase);
  c.poly(rShoe, sBase);
  c.line(cx - 8 - spread, waistY + 34, cx - 3 - spread, waistY + 34, sHi, 1);
  c.line(cx + 3 + spread, waistY + 34, cx + 8 + spread, waistY + 34, sHi, 1);
  c.polyStroke(lShoe, PAL.ink);
  c.polyStroke(rShoe, PAL.ink);

  // 4. Back collar wrapping cleanly behind neck
  c.poly([[cx - 7, topY - 3], [cx + 7, topY - 3], [cx + 8, topY + 2], [cx - 8, topY + 2]], cLining);
  c.line(cx - 7, topY - 3, cx + 7, topY - 3, PAL.ink, 1);

  // 5. Recessed Charcoal-Grey Crew-Neck Tee + Belt!
  c.poly([[cx - 8, topY + 1], [cx + 8, topY + 1], [cx + 8, waistY + 1], [cx - 8, waistY + 1]], tBase);
  c.poly([[cx - 3, topY + 1], [cx + 3, topY + 1], [cx, topY + 4]], PAL.skinBase);
  c.line(cx - 3, topY + 2, cx, topY + 5, PAL.ink, 1);
  c.line(cx + 3, topY + 2, cx, topY + 5, PAL.ink, 1);
  c.rect(cx - 2, topY + 7, 4, 14, tHi);
  // Deep vertical cast shadows on the tee right under the overhanging lab coat edges!
  c.rect(cx - 7, topY + 1, 3, 20, PAL.ink);
  c.rect(cx + 5, topY + 1, 3, 20, PAL.ink);
  c.rect(cx - 4, topY + 5, 1, 16, tShade);
  c.rect(cx + 4, topY + 5, 1, 16, tShade);
  // Belt line at waist
  c.rect(cx - 7, waistY - 1, 15, 2, PAL.shoeDark);
  c.rect(cx - 1, waistY - 1, 3, 2, PAL.coatShade);

  // 6. Resting hanging sleeves when arm is down
  if (leftArm === 'down') {
    const lArm = [[cx - 11, topY + 4], [cx - 16, topY + 10], [cx - 17, topY + 27], [cx - 12, topY + 27], [cx - 10, topY + 11]];
    c.poly(lArm, cShade);
    c.line(cx - 15, topY + 11, cx - 16, topY + 26, cBase, 2);
    c.polyStroke(lArm, PAL.ink);
    c.ellipse(cx - 14, topY + 29, 3, 3, PAL.ink);
    c.ellipse(cx - 14, topY + 29, 2, 2, PAL.skinBase);
  }
  if (rightArm === 'down') {
    const rArm = [[cx + 11, topY + 4], [cx + 16, topY + 10], [cx + 17, topY + 27], [cx + 12, topY + 27], [cx + 10, topY + 11]];
    c.poly(rArm, cShade);
    c.line(cx + 15, topY + 11, cx + 16, topY + 26, cBase, 2);
    c.polyStroke(rArm, PAL.ink);
    c.ellipse(cx + 14, topY + 29, 3, 3, PAL.ink);
    c.ellipse(cx + 14, topY + 29, 2, 2, PAL.skinBase);
  }

  // 7. FULL-LENGTH TAILORED WHITE LAB COAT PANELS (sloped shoulders -> fitted waist -> flowing knee hem!)
  const lCoat = [
    [cx - 4, topY - 1],
    [cx - 11, topY + 2],
    [cx - 13, topY + 7],
    [cx - 12, waistY],
    [cx - 16 - wind * 2, hemY],
    [cx - 6 - wind, hemY],
    [cx - 4, waistY],
    [cx - 4, topY + 10],
  ];
  const rCoat = [
    [cx + 4, topY - 1],
    [cx + 11, topY + 2],
    [cx + 13, topY + 7],
    [cx + 12, waistY],
    [cx + 16 + wind * 2, hemY],
    [cx + 6 + wind, hemY],
    [cx + 4, waistY],
    [cx + 4, topY + 10],
  ];
  c.poly(lCoat, cBase);
  c.poly(rCoat, cBase);

  // Rich 3-tone cel-shaded cloth folds along the full length of the coat!
  c.line(cx - 10, topY + 3, cx - 12, topY + 9, cHi, 2);
  c.line(cx + 10, topY + 3, cx + 12, topY + 9, cHi, 2);
  c.line(cx - 11, topY + 12, cx - 14 - wind * 2, hemY - 1, cShade, 2);
  c.line(cx + 11, topY + 12, cx + 14 + wind * 2, hemY - 1, cShade, 2);
  c.line(cx - 8, waistY + 2, cx - 9 - wind, hemY - 1, cDeep, 1);
  c.line(cx + 8, waistY + 2, cx + 9 + wind, hemY - 1, cDeep, 1);
  // Side pocket & breast pocket details
  if (!blackSuit) {
    c.line(cx + 7, topY + 13, cx + 10, topY + 13, cDeep, 1);
    c.line(cx - 11, waistY + 6, cx - 7, waistY + 6, cDeep, 1);
    c.line(cx + 7, waistY + 6, cx + 11, waistY + 6, cDeep, 1);
  }
  c.polyStroke(lCoat, PAL.ink);
  c.polyStroke(rCoat, PAL.ink);

  // 8. Folded Notched Lapels with drop shadow onto coat chest!
  const lLapel = [[cx - 5, topY - 3], [cx - 8, topY - 1], [cx - 10, topY + 6], [cx - 7, topY + 8], [cx - 9, topY + 10], [cx - 4, topY + 13], [cx - 4, topY - 1]];
  const rLapel = [[cx + 5, topY - 3], [cx + 8, topY - 1], [cx + 10, topY + 6], [cx + 7, topY + 8], [cx + 9, topY + 10], [cx + 4, topY + 13], [cx + 4, topY - 1]];
  c.line(cx - 10, topY + 7, cx - 5, topY + 14, cDeep, 1);
  c.line(cx + 10, topY + 7, cx + 5, topY + 14, cDeep, 1);
  c.poly(lLapel, cHi);
  c.poly(rLapel, cHi);
  c.polyStroke(lLapel, PAL.ink);
  c.polyStroke(rLapel, PAL.ink);
}

function drawTaperedSleeve(c, pts, shadeFrom, shadeTo) {
  c.poly(pts, PAL.coatBase);
  c.line(pts[0][0], pts[0][1] + 1, pts[1][0], pts[1][1] + 1, PAL.coatHi, 2);
  if (shadeFrom && shadeTo) {
    c.line(shadeFrom[0], shadeFrom[1], shadeTo[0], shadeTo[1], PAL.coatShade, 2);
  }
  c.polyStroke(pts, PAL.ink);
}

function renderFrame(idx) {
  const c = new PixCanvas(FW, FH);
  const alt = idx % 2 === 1;
  const pose = Math.floor(idx / 2);
  const headY = 20;
  const topY = 33;

  if (pose === 0) {
    // FRAMES 0-1: Flip-phone call ("Aete mou ichido iu...")
    drawOkabeFullBody(c, 29, topY, { wind: alt ? 1 : 0, stance: 'stride', leftArm: 'down', rightArm: 'raised' });
    drawOkabeHead(c, 29, headY, { tilt: -1, mouth: alt ? 'talk' : 'smirk', brow: 'intense', wind: alt ? 1 : 0 });

    drawTaperedSleeve(c, [[39, 39], [45, 43], [44, 51], [38, 48]], [43, 44], [43, 50]);
    drawTaperedSleeve(c, [[44, 48], [46, 28], [40, 27], [38, 46]], [44, 46], [45, 29]);
    c.rect(37, 17, 5, 11, PAL.ink);
    c.rect(38, 18, 3, 9, PAL.phoneBody);
    c.rect(39, 19, 2, 4, PAL.phoneGlow);
    c.rect(40, 23, 5, 5, PAL.ink);
    c.rect(41, 24, 3, 3, PAL.skinBase);
    if (alt) {
      c.px(45, 16, PAL.phoneGlow);
      c.px(47, 14, PAL.sparkWht);
    }
  } else if (pose === 1) {
    // FRAMES 2-3: ICONIC SPLAYED HAND OVER RIGHT EYE ("Waga na wa... HOUOUIN KYOUMA!!")
    const w = alt ? 2 : 1;
    const dy = alt ? -1 : 0;
    drawOkabeFullBody(c, 31, topY + dy, { wind: w, stance: 'wide', leftArm: 'down', rightArm: 'raised' });
    drawOkabeHead(c, 31, headY + dy, { tilt: alt ? -1 : 0, mouth: alt ? 'laugh' : 'smirk', brow: 'wild', wind: w });

    drawTaperedSleeve(c, [[41, 39 + dy], [49, 45 + dy], [47, 52 + dy], [40, 47 + dy]], [47, 46 + dy], [46, 51 + dy]);
    drawTaperedSleeve(c, [[47, 48 + dy], [43, 29 + dy], [38, 30 + dy], [40, 47 + dy]], [45, 46 + dy], [42, 31 + dy]);

    c.ellipse(38, 25 + dy, 4, 4, PAL.ink);
    c.line(35, 23 + dy, 31, 14 + dy, PAL.ink, 3);
    c.line(37, 22 + dy, 36, 13 + dy, PAL.ink, 3);
    c.line(39, 22 + dy, 40, 14 + dy, PAL.ink, 3);
    c.line(41, 24 + dy, 43, 18 + dy, PAL.ink, 3);
    c.ellipse(38, 25 + dy, 3, 3, PAL.skinBase);
    c.line(35, 23 + dy, 32, 15 + dy, PAL.skinBase, 1);
    c.line(37, 22 + dy, 36, 14 + dy, PAL.skinBase, 1);
    c.line(39, 22 + dy, 40, 15 + dy, PAL.skinBase, 1);
    c.line(41, 24 + dy, 43, 19 + dy, PAL.skinBase, 1);
    // Gleaming amber eye peering between fingers!
    c.rect(34, 21 + dy, 3, 2, PAL.eyeWhite);
    c.px(35, 21 + dy, PAL.eyeIris);
    c.px(36, 21 + dy, PAL.eyeGlint);
  } else if (pose === 2) {
    // FRAMES 4-5: MAD SCIENTIST LAB COAT FLOURISH ("Kyouki no maddo saientisuto!!")
    const w = alt ? 2 : 1;
    drawOkabeFullBody(c, 31, topY, { wind: w + 1, stance: 'wide', leftArm: 'chest', rightArm: 'raised' });
    drawOkabeHead(c, 31, headY, { tilt: 0, mouth: alt ? 'shout' : 'laugh', brow: 'wild', wind: w });

    drawTaperedSleeve(c, [[18, 40], [19, 48], [33, 49], [32, 44], [22, 44]], [19, 48], [32, 48]);
    c.ellipse(35, 46, 4, 3, PAL.ink);
    c.ellipse(35, 46, 3, 2, PAL.skinBase);

    drawTaperedSleeve(c, [[41, 39], [54, 29 - (alt ? 1 : 0)], [57, 35 - (alt ? 1 : 0)], [43, 45]], [44, 43], [56, 34 - (alt ? 1 : 0)]);
    c.ellipse(56, 30 - (alt ? 1 : 0), 4, 4, PAL.ink);
    c.ellipse(56, 30 - (alt ? 1 : 0), 3, 3, PAL.skinBase);
    c.line(57, 28 - (alt ? 1 : 0), 61, 24 - (alt ? 1 : 0), PAL.skinBase, 1);
  } else if (pose === 3) {
    // FRAMES 6-7: ICONIC POINT TO THE HEAVENS ("FWAHAHAHAHA!!")
    const dy = alt ? -1 : 0;
    drawOkabeFullBody(c, 26, topY + dy, { wind: 2, stance: 'wide', leftArm: 'lapel', rightArm: 'raised' });
    drawOkabeHead(c, 25, headY + dy, { tilt: -1, mouth: 'laugh', brow: 'wild', wind: alt ? 2 : 1 });

    // Left hand gripping lab coat lapel proudly
    drawTaperedSleeve(c, [[14, 40 + dy], [12, 48 + dy], [22, 49 + dy], [22, 45 + dy], [17, 45 + dy]], [13, 48 + dy], [21, 49 + dy]);
    c.ellipse(23, 47 + dy, 3, 3, PAL.ink);
    c.ellipse(23, 47 + dy, 2, 2, PAL.skinBase);

    // Right arm thrust diagonally high pointing to the heavens!
    drawTaperedSleeve(c, [[36, 39 + dy], [49, 18 + dy], [54, 22 + dy], [40, 45 + dy]], [40, 43 + dy], [53, 22 + dy]);
    c.ellipse(52, 16 + dy, 4, 4, PAL.ink);
    c.ellipse(52, 16 + dy, 3, 3, PAL.skinBase);
    c.line(53, 13 + dy, 59, 6 + dy, PAL.ink, 3);
    c.line(53, 13 + dy, 59, 6 + dy, PAL.skinBase, 1);
    c.px(59, 6 + dy, PAL.skinLight);

    // Golden star burst at fingertip!
    const sx = 60, sy = 5 + dy;
    c.line(sx - 3, sy, sx + 3, sy, PAL.sparkGold, 1);
    c.line(sx, sy - 3, sx, sy + 3, PAL.sparkGold, 1);
    if (alt) {
      c.line(sx - 2, sy - 2, sx + 2, sy + 2, PAL.sparkAmb, 1);
      c.line(sx - 2, sy + 2, sx + 2, sy - 2, PAL.sparkAmb, 1);
    }
    c.px(sx, sy, PAL.sparkWht);
  } else if (pose === 4) {
    // FRAMES 8-9: "El... Psy... Kongroo." — Cool half-shadowed smirk snapping phone shut!
    drawOkabeFullBody(c, 32, topY, { wind: 0, stance: 'normal', leftArm: 'down', rightArm: 'raised' });
    drawOkabeHead(c, 32, headY, { tilt: 0, mouth: 'smirk', brow: 'cool', wind: 0, shadowHalf: true });

    drawTaperedSleeve(c, [[42, 40], [48, 49], [40, 52], [37, 46], [42, 45]], [47, 49], [41, 51]);
    c.ellipse(38, 45, 4, 3, PAL.ink);
    c.ellipse(38, 45, 3, 2, PAL.skinBase);
    if (!alt) {
      c.rect(33, 37, 6, 9, PAL.ink);
      c.rect(34, 38, 4, 7, PAL.phoneBody);
      c.rect(35, 39, 2, 3, PAL.phoneGlow);
    } else {
      c.rect(34, 40, 6, 6, PAL.ink);
      c.rect(35, 41, 4, 4, PAL.phoneBody);
      c.line(35, 41, 38, 41, PAL.phoneHi, 1);
      c.line(33, 39, 37, 39, PAL.sparkGold, 1);
      c.line(35, 37, 35, 41, PAL.sparkGold, 1);
      c.px(35, 39, PAL.sparkWht);
    }
  } else {
    // FRAMES 10-11: Steins;Gate 0 BLACK-SUIT OKABE FULL BODY!
    drawOkabeFullBody(c, 32, topY, { wind: 0, stance: 'normal', blackSuit: true, leftArm: 'down', rightArm: 'down' });
    drawOkabeHead(c, 32, headY, {
      tilt: 0,
      mouth: alt ? 'smirk' : 'somber',
      brow: alt ? 'intense' : 'sad',
      wind: 0,
      shadowHalf: !alt,
    });
    if (alt) {
      c.px(28, 21, PAL.sparkGold);
      c.px(36, 21, PAL.sparkGold);
    }
  }

  c.outline(PAL.ink);
  return c;
}

const sheetW = FW * FRAMES;
const sheetH = FH;
const sheetRgba = Buffer.alloc(sheetW * sheetH * 4);

for (let i = 0; i < FRAMES; i++) {
  const frame = renderFrame(i);
  for (let y = 0; y < FH; y++) {
    const srcOff = y * FW * 4;
    const dstOff = (y * sheetW + i * FW) * 4;
    frame.buf.copy(sheetRgba, dstOff, srcOff, srcOff + FW * 4);
  }
}

fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
fs.writeFileSync(OUT_FILE, encodePng(sheetW, sheetH, sheetRgba));
console.log(`Generated ${OUT_FILE} (${sheetW}x${sheetH}, ${FRAMES} frames @ ${FW}x${FH})`);
