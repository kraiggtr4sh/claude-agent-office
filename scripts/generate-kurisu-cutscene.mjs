// C:\Users\lamng\claude-agent-office\scripts\generate-kurisu-cutscene.mjs
// JavaScript (ESM) / generate-kurisu-cutscene.mjs / Node.js / x64 / Windows / claude-agent-office
// Generates a FULL-BODY 12-frame 64x96 (768x96) 2D pixel-art animated sprite sheet
// of Makise Kurisu modeled after Deznak's pixel-art portrait aesthetic (deep crimson-mahogany
// wavy hair, porcelain skin + diagonal blush, white collared shirt with navy collar trim &
// crimson tie, off-the-shoulder tan jacket, dark shorts + belt, black thigh-high tights & boots)
// acting out her iconic Steins;Gate Movie "I am Hououin Kyouma!!" impersonation scene!

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_FILE = path.join(ROOT, 'public', 'assets', 'cutscenes', 'kurisu_cutscene.png');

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

// Exact Deznak Makise Kurisu color palette!
const PAL = {
  ink:         [0x0c, 0x08, 0x12, 255],
  hairDeep:    [0x54, 0x06, 0x02, 255], // deep mahogany strand shadow
  hairDark:    [0x73, 0x0a, 0x03, 255], // dark crimson-brown shade
  hairBase:    [0x91, 0x10, 0x06, 255], // Deznak's signature rich mahogany crimson!
  hairHi:      [0xb8, 0x24, 0x14, 255], // warm chestnut-red sheen
  skinLight:   [0xff, 0xf6, 0xe8, 255], // soft porcelain ivory
  skinBase:    [0xff, 0xef, 0xd8, 255],
  skinShade:   [0xf0, 0xc3, 0xa3, 255],
  skinDeep:    [0xd4, 0x99, 0x7b, 255],
  blush:       [0xff, 0xb8, 0xb8, 255], // soft diagonal pink cheek blush
  blushHot:    [0xff, 0x7e, 0x96, 255], // bright embarrassed blush
  eyeWhite:    [0xff, 0xff, 0xff, 255],
  eyeIris:     [0x59, 0x4d, 0xb8, 255], // crisp violet-blue iris
  eyeLight:    [0xa2, 0x99, 0xf2, 255],
  mouthLine:   [0x99, 0x46, 0x52, 255],
  mouthPink:   [0xf2, 0x9b, 0xa8, 255],
  mouthDark:   [0x7a, 0x22, 0x34, 255],
  // Crisp white shirt with Deznak's cool periwinkle-lavender shadow!
  shirtHi:     [0xff, 0xff, 0xff, 255],
  shirtBase:   [0xf5, 0xf7, 0xff, 255],
  shirtShade:  [0xc7, 0xcd, 0xee, 255],
  shirtDeep:   [0x95, 0x9f, 0xd1, 255],
  // Iconic navy-blue collar trim from Deznak's model!
  collarTrim:  [0x33, 0x40, 0x91, 255],
  collarDark:  [0x1e, 0x26, 0x5e, 255],
  // Deep crimson necktie
  tieHi:       [0xb8, 0x18, 0x12, 255],
  tieBase:     [0x8f, 0x0c, 0x08, 255],
  tieDark:     [0x59, 0x06, 0x04, 255],
  // Off-the-shoulder tan-khaki jacket (Deznak's exact warm tan!)
  jacketHi:    [0xe3, 0xb6, 0x84, 255],
  jacketBase:  [0xcc, 0x9a, 0x66, 255],
  jacketShade: [0x9e, 0x6f, 0x42, 255],
  jacketDeep:  [0x6e, 0x48, 0x27, 255],
  // Full-body shorts, belt, black thigh-high tights & boots!
  shortsBase:  [0x26, 0x22, 0x33, 255],
  shortsHi:    [0x3e, 0x38, 0x52, 255],
  beltLeather: [0x59, 0x37, 0x26, 255],
  beltBuckle:  [0xe8, 0xc7, 0x76, 255],
  tightsBase:  [0x1e, 0x1a, 0x29, 255],
  tightsHi:    [0x3b, 0x35, 0x4f, 255],
  bootBase:    [0x2b, 0x20, 0x29, 255],
  bootHi:      [0x4d, 0x3b, 0x48, 255],
  // Props & sparks
  phoneBody:   [0x3c, 0x46, 0x59, 255],
  phoneGlow:   [0x68, 0xe8, 0xff, 255],
  sparkGold:   [0xff, 0xe0, 0x66, 255],
  sparkRose:   [0xff, 0x8c, 0xc6, 255],
  sparkWht:    [0xff, 0xfc, 0xf0, 255],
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
// FULL-BODY DEZNAK MAKISE KURISU PARTS (64 x 96)
// ============================================================================
function drawBackHair(c, cx, headY, wind = 0) {
  const pts = [
    [cx - 11, headY - 6],
    [cx + 11, headY - 6],
    [cx + 14 + wind, headY + 14],
    [cx + 16 + wind * 2, headY + 34],
    [cx + 13 + wind * 2, headY + 52],
    [cx + 8 + wind, headY + 56],
    [cx - 8 - wind, headY + 56],
    [cx - 13 - wind * 2, headY + 52],
    [cx - 16 - wind * 2, headY + 34],
    [cx - 14 - wind, headY + 14],
  ];
  c.poly(pts, PAL.hairBase);
  // Deznak-style dark vertical wave strands inside the long crimson hair
  c.line(cx - 12 - wind, headY + 14, cx - 14 - wind * 2, headY + 50, PAL.hairDark, 2);
  c.line(cx + 12 + wind, headY + 14, cx + 14 + wind * 2, headY + 50, PAL.hairDark, 2);
  c.line(cx - 9, headY + 28, cx - 11 - wind, headY + 54, PAL.hairDeep, 1);
  c.line(cx + 9, headY + 28, cx + 11 + wind, headY + 54, PAL.hairDeep, 1);
  c.polyStroke(pts, PAL.ink);
}

// Full lower body: dark pleated shorts + belt + slender thigh-high tights + boots!
function drawFullLowerBody(c, cx, waistY, stance = 'normal') {
  // Slight dynamic hip/leg pose shift per animation
  const spread = stance === 'wide' ? 2 : stance === 'shy' ? -1 : 0;

  // Slender legs in black thigh-high tights!
  const lLeg = [
    [cx - 7, waistY + 8],
    [cx - 1, waistY + 8],
    [cx - 2 - spread, waistY + 25],
    [cx - 3 - spread, waistY + 36],
    [cx - 7 - spread, waistY + 36],
    [cx - 7 - spread, waistY + 24],
  ];
  const rLeg = [
    [cx + 1, waistY + 8],
    [cx + 7, waistY + 8],
    [cx + 7 + spread, waistY + 24],
    [cx + 7 + spread, waistY + 36],
    [cx + 3 + spread, waistY + 36],
    [cx + 2 + spread, waistY + 25],
  ];
  c.poly(lLeg, PAL.tightsBase);
  c.poly(rLeg, PAL.tightsBase);
  // Subtle anime thigh highlight stripe
  c.line(cx - 5, waistY + 12, cx - 5 - spread, waistY + 24, PAL.tightsHi, 1);
  c.line(cx + 4, waistY + 12, cx + 4 + spread, waistY + 24, PAL.tightsHi, 1);
  c.polyStroke(lLeg, PAL.ink);
  c.polyStroke(rLeg, PAL.ink);

  // Stylish dark boots with subtle cuff & heel highlight
  const lBoot = [[cx - 8 - spread, waistY + 32], [cx - 2 - spread, waistY + 32], [cx - 2 - spread, waistY + 41], [cx - 9 - spread, waistY + 41]];
  const rBoot = [[cx + 2 + spread, waistY + 32], [cx + 8 + spread, waistY + 32], [cx + 9 + spread, waistY + 41], [cx + 2 + spread, waistY + 41]];
  c.poly(lBoot, PAL.bootBase);
  c.poly(rBoot, PAL.bootBase);
  c.line(cx - 7 - spread, waistY + 33, cx - 3 - spread, waistY + 33, PAL.bootHi, 1);
  c.line(cx + 3 + spread, waistY + 33, cx + 7 + spread, waistY + 33, PAL.bootHi, 1);
  c.polyStroke(lBoot, PAL.ink);
  c.polyStroke(rBoot, PAL.ink);

  // Fitted dark charcoal-black shorts + crisp waist belt & brass buckle!
  const shorts = [
    [cx - 7, waistY],
    [cx + 7, waistY],
    [cx + 9, waistY + 11],
    [cx + 1, waistY + 11],
    [cx, waistY + 8],
    [cx - 1, waistY + 11],
    [cx - 9, waistY + 11],
  ];
  c.poly(shorts, PAL.shortsBase);
  c.line(cx - 6, waistY + 4, cx - 7, waistY + 10, PAL.shortsHi, 1);
  c.line(cx + 5, waistY + 4, cx + 6, waistY + 10, PAL.shortsHi, 1);
  c.polyStroke(shorts, PAL.ink);

  // Leather belt & golden buckle
  c.rect(cx - 7, waistY, 15, 3, PAL.beltLeather);
  c.line(cx - 7, waistY, cx + 7, waistY, PAL.ink, 1);
  c.line(cx - 7, waistY + 3, cx + 7, waistY + 3, PAL.ink, 1);
  c.rect(cx - 2, waistY, 5, 3, PAL.beltBuckle);
  c.px(cx, waistY + 1, PAL.ink);
}

// Deznak's EXACT Upper Body: crisp white collared dress shirt with periwinkle shading,
// navy-blue collar trim, deep crimson loosened tie, and off-the-shoulder tan jacket!
function drawDeznakTorso(c, cx, topY, opts = {}) {
  const {
    leftArm = 'down',
    rightArm = 'down',
    wind = 0,
  } = opts;

  // Back of off-the-shoulder tan jacket draping snugly behind her elbows/waist
  const jacketBack = [
    [cx - 11, topY + 10],
    [cx + 11, topY + 10],
    [cx + 10, topY + 21],
    [cx - 10, topY + 21],
  ];
  c.poly(jacketBack, PAL.jacketShade);
  c.polyStroke(jacketBack, PAL.ink);

  // Crisp White Dress Shirt Torso (fitted slender anime silhouette!)
  const shirtPts = [
    [cx - 4, topY],
    [cx + 4, topY],
    [cx + 10, topY + 4],
    [cx + 11, topY + 10],
    [cx + 8, topY + 21],
    [cx - 8, topY + 21],
    [cx - 11, topY + 10],
    [cx - 10, topY + 4],
  ];
  c.poly(shirtPts, PAL.shirtBase);
  // Deznak's signature cool periwinkle-lavender under-collar & bust shading!
  c.poly([[cx - 6, topY + 1], [cx + 6, topY + 1], [cx + 7, topY + 7], [cx - 7, topY + 7]], PAL.shirtShade);
  c.rect(cx - 6, topY + 16, 13, 4, PAL.shirtShade);
  c.line(cx - 4, topY + 6, cx - 5, topY + 19, PAL.shirtHi, 2);
  c.line(cx + 4, topY + 6, cx + 5, topY + 19, PAL.shirtHi, 2);
  c.polyStroke(shirtPts, PAL.ink);

  // High White Shirt Collar + Deznak's Iconic Navy-Blue Collar Trim!
  const lCollar = [[cx - 5, topY - 1], [cx - 1, topY + 3], [cx - 4, topY + 8], [cx - 7, topY + 5]];
  const rCollar = [[cx + 5, topY - 1], [cx + 1, topY + 3], [cx + 4, topY + 8], [cx + 7, topY + 5]];
  c.poly(lCollar, PAL.shirtShade);
  c.poly(rCollar, PAL.shirtShade);
  c.polyStroke(lCollar, PAL.collarTrim);
  c.polyStroke(rCollar, PAL.collarTrim);
  // Navy center tie-loop V accent
  c.line(cx - 2, topY + 1, cx - 2, topY + 6, PAL.collarTrim, 1);
  c.line(cx + 2, topY + 1, cx + 2, topY + 6, PAL.collarTrim, 1);
  c.line(cx - 1, topY + 2, cx + 1, topY + 2, PAL.collarDark, 1);

  // Deep Crimson Necktie hanging cleanly down the center!
  c.rect(cx - 1, topY + 6, 3, 15, PAL.tieBase);
  c.px(cx, topY + 7, PAL.tieHi);
  c.px(cx, topY + 12, PAL.tieHi);
  c.line(cx - 2, topY + 6, cx - 2, topY + 20, PAL.ink, 1);
  c.line(cx + 2, topY + 6, cx + 2, topY + 20, PAL.ink, 1);
  c.px(cx, topY + 21, PAL.tieDark);

  // Signature OFF-THE-SHOULDER TAN-KHAKI JACKET draped around her upper arms/elbows!
  // (Just like Deznak's artwork — sitting loosely on her upper arms leaving white shoulders visible!)
  if (leftArm === 'down') {
    // White upper sleeve + tan jacket slipped around elbow/forearm!
    const lWhite = [[cx - 10, topY + 4], [cx - 13, topY + 9], [cx - 12, topY + 15], [cx - 8, topY + 12]];
    c.poly(lWhite, PAL.shirtBase);
    c.polyStroke(lWhite, PAL.ink);

    const lTan = [
      [cx - 13, topY + 9],
      [cx - 16, topY + 12],
      [cx - 17 - wind, topY + 26],
      [cx - 11 - wind, topY + 26],
      [cx - 10, topY + 13],
    ];
    c.poly(lTan, PAL.jacketBase);
    c.line(cx - 15, topY + 13, cx - 16 - wind, topY + 25, PAL.jacketHi, 1);
    c.line(cx - 12, topY + 14, cx - 12 - wind, topY + 25, PAL.jacketShade, 2);
    c.polyStroke(lTan, PAL.ink);
    // Cute slender hand peeking out of tan cuff!
    c.ellipse(cx - 14 - wind, topY + 28, 2, 3, PAL.ink);
    c.ellipse(cx - 14 - wind, topY + 28, 1, 2, PAL.skinBase);
  }
  if (rightArm === 'down') {
    const rWhite = [[cx + 10, topY + 4], [cx + 13, topY + 9], [cx + 12, topY + 15], [cx + 8, topY + 12]];
    c.poly(rWhite, PAL.shirtBase);
    c.polyStroke(rWhite, PAL.ink);

    const rTan = [
      [cx + 13, topY + 9],
      [cx + 16, topY + 12],
      [cx + 17 + wind, topY + 26],
      [cx + 11 + wind, topY + 26],
      [cx + 10, topY + 13],
    ];
    c.poly(rTan, PAL.jacketBase);
    c.line(cx + 15, topY + 13, cx + 16 + wind, topY + 25, PAL.jacketHi, 1);
    c.line(cx + 12, topY + 14, cx + 12 + wind, topY + 25, PAL.jacketShade, 2);
    c.polyStroke(rTan, PAL.ink);
    c.ellipse(cx + 14 + wind, topY + 28, 2, 3, PAL.ink);
    c.ellipse(cx + 14 + wind, topY + 28, 1, 2, PAL.skinBase);
  }
}

// Helper for raised/posed tan-jacket sleeves with crisp white cuff!
function drawTanSleeve(c, pts, shadeFrom, shadeTo) {
  c.poly(pts, PAL.jacketBase);
  c.line(pts[0][0], pts[0][1] + 1, pts[1][0], pts[1][1] + 1, PAL.jacketHi, 1);
  if (shadeFrom && shadeTo) {
    c.line(shadeFrom[0], shadeFrom[1], shadeTo[0], shadeTo[1], PAL.jacketShade, 2);
  }
  c.polyStroke(pts, PAL.ink);
}

// ============================================================================
// DEZNAK-FAITHFUL MAKISE KURISU HEAD (exact mahogany dome, jagged wispy bangs,
// wavy chest-draping crimson strands, porcelain face + diagonal blush!)
// ============================================================================
function drawDeznakHead(c, cx, cy, opts = {}) {
  const {
    tilt = 0,
    eyes = 'open',    // 'open' | 'happy' (Deznak's iconic ^_^ smile!) | 'fierce' | 'shy'
    mouth = 'smile',  // 'smile' | 'open_smile' | 'talk' | 'shout' | 'pout'
    blush = 'soft',   // 'soft' | 'hot' | 'none'
    wind = 0,
  } = opts;

  const hx = cx + tilt;
  const hy = cy;

  // Slender neck + crisp chin shadow
  c.rect(hx - 2, hy + 8, 5, 6, PAL.ink);
  c.rect(hx - 1, hy + 8, 3, 6, PAL.skinShade);
  c.rect(hx - 1, hy + 10, 3, 4, PAL.skinBase);

  // Soft Deznak porcelain face & delicate chin
  const facePts = [
    [hx - 8, hy - 5],
    [hx + 8, hy - 5],
    [hx + 8, hy + 2],
    [hx + 5, hy + 7],
    [hx, hy + 9],
    [hx - 5, hy + 7],
    [hx - 8, hy + 2],
  ];
  c.poly(facePts, PAL.skinBase);
  c.line(hx - 8, hy + 2, hx - 5, hy + 7, PAL.ink, 1);
  c.line(hx - 5, hy + 7, hx, hy + 9, PAL.ink, 1);
  c.line(hx, hy + 9, hx + 5, hy + 7, PAL.ink, 1);
  c.line(hx + 5, hy + 7, hx + 8, hy + 2, PAL.ink, 1);

  // Deznak's signature diagonal cheek blush dashes!
  if (blush !== 'none') {
    const bc = blush === 'hot' ? PAL.blushHot : PAL.blush;
    c.px(hx - 6, hy + 3, bc); c.px(hx - 5, hy + 2, bc);
    c.px(hx - 4, hy + 3, bc); c.px(hx - 3, hy + 2, bc);
    c.px(hx + 4, hy + 3, bc); c.px(hx + 5, hy + 2, bc);
    c.px(hx + 6, hy + 3, bc); c.px(hx + 7, hy + 2, bc);
    if (blush === 'hot') {
      c.rect(hx - 6, hy + 3, 3, 1, PAL.blush);
      c.rect(hx + 4, hy + 3, 3, 1, PAL.blush);
    }
  }

  // Eyes (Deznak's iconic ^_^ happy closed eyes OR sparkling violet open eyes!)
  const drawEye = (ex, ey, isLeft) => {
    if (eyes === 'happy') {
      // Exact Deznak curved closed happy eyes with thick upper lash!
      c.line(ex - 2, ey + 1, ex - 1, ey, PAL.ink, 1);
      c.line(ex - 1, ey, ex + 1, ey, PAL.ink, 1);
      c.line(ex + 1, ey, ex + 2, ey + 1, PAL.ink, 1);
      c.px(ex + (isLeft ? -2 : 2), ey, PAL.ink);
      return;
    }
    const shift = eyes === 'shy' ? -1 : 0;
    c.rect(ex - 2, ey - 1, 5, 4, PAL.eyeWhite);
    c.rect(ex - 1 + shift, ey - 1, 3, 4, PAL.eyeIris);
    c.rect(ex - 1 + shift, ey + 1, 3, 2, PAL.eyeLight);
    c.px(ex + shift, ey, PAL.ink);
    c.px(ex - 1 + shift, ey - 1, PAL.eyeWhite);
    c.line(ex - 2, ey - 2, ex + 2, ey - 2, PAL.ink, 1);
    if (eyes === 'fierce') {
      c.line(ex - 2, ey - (isLeft ? 4 : 3), ex + 2, ey - (isLeft ? 3 : 4), PAL.hairDeep, 1);
    }
  };
  drawEye(hx - 4, hy + 1, true);
  drawEye(hx + 4, hy + 1, false);

  // Mouth (Deznak's cute open pink smile OR shouting/talking/pout!)
  if (mouth === 'open_smile') {
    c.rect(hx - 2, hy + 5, 5, 2, PAL.mouthPink);
    c.line(hx - 2, hy + 5, hx + 2, hy + 5, PAL.mouthLine, 1);
    c.px(hx - 2, hy + 6, PAL.ink);
    c.px(hx + 2, hy + 6, PAL.ink);
  } else if (mouth === 'shout') {
    c.rect(hx - 2, hy + 5, 5, 3, PAL.mouthDark);
    c.rect(hx - 1, hy + 5, 3, 1, PAL.eyeWhite);
    c.rect(hx - 1, hy + 7, 3, 1, PAL.mouthPink);
  } else if (mouth === 'talk') {
    c.rect(hx - 1, hy + 5, 3, 2, PAL.mouthDark);
  } else if (mouth === 'pout') {
    c.line(hx - 2, hy + 6, hx + 2, hy + 6, PAL.mouthLine, 1);
  } else {
    c.line(hx - 2, hy + 5, hx, hy + 6, PAL.mouthLine, 1);
    c.line(hx, hy + 6, hx + 2, hy + 5, PAL.mouthLine, 1);
  }

  // DEZNAK'S VOLUMINOUS RICH MAHOGANY HAIR DOME & JAGGED WISPY BANGS!
  c.poly([
    [hx - 11, hy + 4],
    [hx - 12, hy - 4],
    [hx - 9, hy - 11],
    [hx - 4, hy - 14],
    [hx + 4, hy - 14],
    [hx + 9, hy - 11],
    [hx + 12, hy - 4],
    [hx + 11, hy + 4],
    [hx + 8, hy - 4],
    [hx + 5, hy],       // right wispy bang
    [hx + 3, hy - 4],
    [hx, hy + 1],       // Deznak's signature pointed center bang dipping between eyes!
    [hx - 3, hy - 4],
    [hx - 5, hy],       // left wispy bang
    [hx - 8, hy - 4],
  ], PAL.hairBase);

  // Subtle dark crimson vertical strand shading across dome & bangs
  c.line(hx - 6, hy - 10, hx - 5, hy - 2, PAL.hairDark, 1);
  c.line(hx - 1, hy - 11, hx, hy, PAL.hairDark, 1);
  c.line(hx + 5, hy - 10, hx + 5, hy - 2, PAL.hairDark, 1);
  // Subtle warm crown sheen
  c.line(hx - 5, hy - 11, hx - 2, hy - 12, PAL.hairHi, 1);
  c.line(hx + 2, hy - 12, hx + 5, hy - 11, PAL.hairHi, 1);

  // Deznak's iconic long wavy front crimson locks draping down over her white shirt & shoulders!
  const lWave = [
    [hx - 10, hy - 2],
    [hx - 8, hy - 2],
    [hx - 7, hy + 9],
    [hx - 5 - wind, hy + 18],
    [hx - 7 - wind, hy + 28],
    [hx - 9 - wind, hy + 25],
    [hx - 11 - wind, hy + 12],
  ];
  const rWave = [
    [hx + 8, hy - 2],
    [hx + 10, hy - 2],
    [hx + 11 + wind, hy + 12],
    [hx + 9 + wind, hy + 26],
    [hx + 5 + wind, hy + 29],
    [hx + 4 + wind, hy + 20],
    [hx + 7, hy + 9],
  ];
  c.poly(lWave, PAL.hairBase);
  c.poly(rWave, PAL.hairBase);
  c.line(hx - 9, hy + 6, hx - 7 - wind, hy + 25, PAL.hairDeep, 1);
  c.line(hx + 9, hy + 6, hx + 6 + wind, hy + 26, PAL.hairDeep, 1);
  c.polyStroke(lWave, PAL.ink);
  c.polyStroke(rWave, PAL.ink);
}

// ============================================================================
// BUILD ALL 12 FULL-BODY FRAMES (6 MOVIE POSES x 2 ANIMATED FRAMES @ 64x96)
// ============================================================================
function renderFrame(idx) {
  const c = new PixCanvas(FW, FH);
  const alt = idx % 2 === 1;
  const pose = Math.floor(idx / 2);
  const headY = 21;
  const topY = 33;
  const waistY = 53;

  if (pose === 0) {
    // FRAMES 0-1: Shy hesitation before doing Okabe's Kyouma speech ("E-etto... hazukashii nda kedo...")
    const dy = alt ? 1 : 0;
    drawBackHair(c, 32, headY + dy, 0);
    drawFullLowerBody(c, 32, waistY + dy, 'shy');
    drawDeznakTorso(c, 32, topY + dy, { leftArm: 'posed', rightArm: 'posed' });
    drawDeznakHead(c, 32, headY + dy, { eyes: 'shy', mouth: alt ? 'talk' : 'pout', blush: 'hot' });

    // Both arms folded shyly in front of her waist with tan jacket sleeves!
    drawTanSleeve(c, [[20, 41 + dy], [18, 49 + dy], [30, 52 + dy], [30, 47 + dy], [23, 46 + dy]], [19, 49 + dy], [29, 51 + dy]);
    drawTanSleeve(c, [[44, 41 + dy], [46, 49 + dy], [34, 52 + dy], [34, 47 + dy], [41, 46 + dy]], [45, 49 + dy], [35, 51 + dy]);
    // Clasped hands nervously at waist
    c.ellipse(32, 50 + dy, 4, 3, PAL.ink);
    c.ellipse(32, 50 + dy, 3, 2, PAL.skinBase);
  } else if (pose === 1) {
    // FRAMES 2-3: Kurisu impersonating Okabe's flip-phone call ("Kohon...! Ore da. Kikan no inbou ga...")
    drawBackHair(c, 30, headY, alt ? 1 : 0);
    drawFullLowerBody(c, 30, waistY, 'normal');
    drawDeznakTorso(c, 30, topY, { leftArm: 'down', rightArm: 'posed', wind: alt ? 1 : 0 });
    drawDeznakHead(c, 30, headY, { tilt: -1, eyes: 'fierce', mouth: alt ? 'talk' : 'pout', blush: 'soft', wind: alt ? 1 : 0 });

    // Right arm raised holding Okabe's silver flip phone to her ear!
    drawTanSleeve(c, [[40, 41], [46, 46], [44, 51], [39, 47]], [45, 46], [44, 50]);
    drawTanSleeve(c, [[44, 47], [46, 29], [41, 28], [39, 45]], [44, 45], [45, 30]);
    // Silver flip phone + hand
    c.rect(38, 18, 5, 11, PAL.ink);
    c.rect(39, 19, 3, 9, PAL.phoneBody);
    c.rect(40, 20, 2, 4, PAL.phoneGlow);
    c.rect(41, 24, 5, 5, PAL.ink);
    c.rect(42, 25, 3, 3, PAL.skinBase);
    if (alt) {
      c.px(46, 17, PAL.phoneGlow);
      c.px(48, 15, PAL.sparkWht);
    }
  } else if (pose === 2) {
    // FRAMES 4-5: THE ICONIC SCENE — Kurisu doing Okabe's splayed hand-over-eye pose ("W-Waga na wa... HOUOUIN KYOUMA!!")
    const w = alt ? 2 : 1;
    const dy = alt ? -1 : 0;
    drawBackHair(c, 31, headY + dy, w);
    drawFullLowerBody(c, 31, waistY + dy, 'wide');
    drawDeznakTorso(c, 31, topY + dy, { leftArm: 'down', rightArm: 'posed', wind: w });
    drawDeznakHead(c, 31, headY + dy, { tilt: alt ? -1 : 0, eyes: 'fierce', mouth: alt ? 'shout' : 'talk', blush: 'hot', wind: w });

    // Right arm swept dramatically up to her face in Okabe's chuuni pose!
    drawTanSleeve(c, [[41, 41 + dy], [49, 46 + dy], [47, 52 + dy], [40, 47 + dy]], [47, 46 + dy], [46, 51 + dy]);
    drawTanSleeve(c, [[47, 48 + dy], [44, 30 + dy], [39, 31 + dy], [41, 47 + dy]], [45, 46 + dy], [43, 32 + dy]);

    // Splayed fingers dramatically over her right eye!
    c.ellipse(39, 25 + dy, 4, 4, PAL.ink);
    c.line(36, 23 + dy, 32, 15 + dy, PAL.ink, 3);
    c.line(38, 22 + dy, 37, 14 + dy, PAL.ink, 3);
    c.line(40, 22 + dy, 41, 15 + dy, PAL.ink, 3);
    c.line(42, 24 + dy, 44, 18 + dy, PAL.ink, 3);
    c.ellipse(39, 25 + dy, 3, 3, PAL.skinBase);
    c.line(36, 23 + dy, 33, 16 + dy, PAL.skinBase, 1);
    c.line(38, 22 + dy, 37, 15 + dy, PAL.skinBase, 1);
    c.line(40, 22 + dy, 41, 16 + dy, PAL.skinBase, 1);
    c.line(42, 24 + dy, 44, 19 + dy, PAL.skinBase, 1);
    // Fierce sparkling violet eye peeking cleanly between her fingers!
    c.rect(34, 20 + dy, 3, 2, PAL.eyeWhite);
    c.px(35, 20 + dy, PAL.eyeIris);
    c.px(36, 20 + dy, PAL.eyeLight);
  } else if (pose === 3) {
    // FRAMES 6-7: POINTING TO THE HEAVENS + REAL ASAMI IMAI "FUHAHAHA~!!" LAUGH!
    const dy = alt ? -1 : 0;
    const w = alt ? 2 : 1;
    drawBackHair(c, 27, headY + dy, w);
    drawFullLowerBody(c, 27, waistY + dy, 'wide');
    drawDeznakTorso(c, 27, topY + dy, { leftArm: 'posed', rightArm: 'posed', wind: w });
    drawDeznakHead(c, 27, headY + dy, { tilt: -1, eyes: 'fierce', mouth: alt ? 'shout' : 'open_smile', blush: 'hot', wind: w });

    // Left hand proudly on her hip!
    drawTanSleeve(c, [[16, 41 + dy], [12, 48 + dy], [20, 54 + dy], [21, 49 + dy], [17, 47 + dy]], [13, 48 + dy], [19, 53 + dy]);
    c.ellipse(21, 52 + dy, 3, 3, PAL.ink);
    c.ellipse(21, 52 + dy, 2, 2, PAL.skinBase);

    // RIGHT ARM THRUST DIAGONALLY HIGH TO THE HEAVENS JUST LIKE OKABE!
    drawTanSleeve(c, [[37, 40 + dy], [49, 19 + dy], [54, 23 + dy], [41, 46 + dy]], [41, 44 + dy], [53, 23 + dy]);
    c.ellipse(52, 17 + dy, 4, 4, PAL.ink);
    c.ellipse(52, 17 + dy, 3, 3, PAL.skinBase);
    c.line(53, 14 + dy, 59, 7 + dy, PAL.ink, 3);
    c.line(53, 14 + dy, 59, 7 + dy, PAL.skinBase, 1);
    c.px(59, 7 + dy, PAL.skinLight);

    // Golden-rose star burst at fingertip!
    const sx = 60, sy = 6 + dy;
    c.line(sx - 3, sy, sx + 3, sy, PAL.sparkGold, 1);
    c.line(sx, sy - 3, sx, sy + 3, PAL.sparkGold, 1);
    if (alt) {
      c.line(sx - 2, sy - 2, sx + 2, sy + 2, PAL.sparkRose, 1);
      c.line(sx - 2, sy + 2, sx + 2, sy - 2, PAL.sparkRose, 1);
    }
    c.px(sx, sy, PAL.sparkWht);
  } else if (pose === 4) {
    // FRAMES 8-9: EMBARRASSED "U-URUSAI!! WARAU NA!!" — Flustered tsundere snap!
    const dy = alt ? -1 : 0;
    drawBackHair(c, 31, headY + dy, alt ? 2 : 1);
    drawFullLowerBody(c, 31, waistY + dy, 'normal');
    drawDeznakTorso(c, 31, topY + dy, { leftArm: 'posed', rightArm: 'posed', wind: 1 });
    drawDeznakHead(c, 31, headY + dy, { tilt: alt ? 1 : -1, eyes: 'fierce', mouth: 'shout', blush: 'hot', wind: 1 });

    // Left arm waving defensively, right arm pointing accusingly at Daru/Okabe!
    drawTanSleeve(c, [[19, 41 + dy], [11, 35 + dy], [14, 30 + dy], [22, 38 + dy]], [12, 35 + dy], [21, 39 + dy]);
    c.ellipse(11, 31 + dy, 3, 3, PAL.ink);
    c.ellipse(11, 31 + dy, 2, 2, PAL.skinBase);

    drawTanSleeve(c, [[41, 41 + dy], [52, 31 + dy], [55, 36 + dy], [43, 46 + dy]], [44, 44 + dy], [54, 36 + dy]);
    c.ellipse(54, 31 + dy, 4, 4, PAL.ink);
    c.ellipse(54, 31 + dy, 3, 3, PAL.skinBase);
    c.line(55, 30 + dy, 60, 26 + dy, PAL.ink, 3);
    c.line(55, 30 + dy, 60, 26 + dy, PAL.skinBase, 1);
    if (alt) {
      c.line(58, 22, 61, 25, PAL.sparkRose, 1);
      c.line(61, 22, 58, 25, PAL.sparkRose, 1);
    }
  } else {
    // FRAMES 10-11: DEZNAK'S EXACT ICONIC CLOSED-EYE WARM SMILE ("El Psy Kongroo...")
    const dy = alt ? -1 : 0;
    drawBackHair(c, 32, headY + dy, alt ? 1 : 0);
    drawFullLowerBody(c, 32, waistY + dy, 'normal');
    drawDeznakTorso(c, 32, topY + dy, { leftArm: 'down', rightArm: 'down', wind: alt ? 1 : 0 });
    drawDeznakHead(c, 32, headY + dy, {
      eyes: 'happy',
      mouth: alt ? 'open_smile' : 'smile',
      blush: 'soft',
      wind: alt ? 1 : 0,
    });
    // Soft warm Steins;Gate sparkles beside her smile!
    const sy = alt ? 16 : 18;
    c.line(11, sy, 15, sy, PAL.sparkGold, 1);
    c.line(13, sy - 2, 13, sy + 2, PAL.sparkGold, 1);
    c.px(13, sy, PAL.sparkWht);
    c.line(49, sy + 5, 53, sy + 5, PAL.sparkRose, 1);
    c.line(51, sy + 3, 51, sy + 7, PAL.sparkRose, 1);
    c.px(51, sy + 5, PAL.sparkWht);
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
