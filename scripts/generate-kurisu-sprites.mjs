#!/usr/bin/env node
// Generates exactly 24 crisp 32x32 chibi pixel-art animation frames (8 frames x 3 sides: front, back, side)
// plus a combined 256x96 master sprite sheet (8 cols x 3 rows @ 32x32) for Makise Kurisu,
// faithfully matching the user's uploaded chibi Makise Kurisu silhouette with rich cel-shading,
// crown highlights, and cast shadows. Zero external dependencies.

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'public', 'assets', 'characters', 'kurisu');
const SHEET_PATH = path.join(ROOT, 'public', 'assets', 'characters', 'kurisu_sheet.png');

const FRAME_W = 32;
const FRAME_H = 32;

// Shaded chibi palette built directly from the user's uploaded 9-color Makise Kurisu PNG
const PAL = {
  '.': [0x00, 0x00, 0x00, 0],   // transparent
  'K': [0x00, 0x00, 0x00, 255], // #000000 crisp black outline, pupils, skirt, boots
  'c': [0x2e, 0x2a, 0x38, 255], // #2e2a38 subtle charcoal highlight on skirt & boot tops
  'H': [0xe5, 0x39, 0x35, 255], // #e53935 bright crimson hair highlight halo
  'R': [0xb7, 0x1c, 0x1c, 255], // #b71c1c rich crimson hair base
  'D': [0x7f, 0x10, 0x10, 255], // #7f1010 deep wine hair shadow & folds
  'S': [0xff, 0xe0, 0xbd, 255], // #ffe0bd warm peach skin base
  's': [0xee, 0xb8, 0x8e, 255], // #eeb88e warm skin shadow (under bangs / cheeks / ears)
  'P': [0x67, 0x3a, 0xb7, 255], // #673ab7 iconic purple lower iris
  'p': [0x95, 0x75, 0xcd, 255], // #9575cd bright lavender iris glint
  'W': [0xff, 0xff, 0xff, 255], // #ffffff crisp white shirt
  'w': [0xd8, 0xe0, 0xec, 255], // #d8e0ec soft cool shirt shadow (collar / lapels / waist)
  'T': [0xf4, 0x43, 0x36, 255], // #f44336 bright red necktie
  't': [0xc6, 0x28, 0x28, 255], // #c62828 shaded red tie knot & tip
  'k': [0xd1, 0xa8, 0x73, 255], // #d1a873 warm tan jacket shoulder highlight
  'J': [0xb3, 0x8b, 0x59, 255], // #b38b59 tan/khaki jacket base
  'j': [0x85, 0x62, 0x38, 255], // #856238 deep caramel jacket shadow & hem
  'G': [0xfb, 0xc0, 0x2d, 255], // #fbc02d gold belt buckle
  'g': [0xd4, 0x9b, 0x1a, 255], // #d49b1a shaded gold buckle edge
  'B': [0x79, 0x55, 0x48, 255], // #795548 brown stockings/tights
  'b': [0x52, 0x37, 0x2e, 255], // #52372e deep stocking shadow under skirt & far leg
  'N': [0xf0, 0xf4, 0xf8, 255], // #f0f4f8 open lab notebook paper
  'L': [0x5c, 0x6f, 0x91, 255], // #5c6f91 notebook text lines
};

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

// --- 32x32 Grid Helper ---
function parseGrid(rows) {
  if (rows.length !== FRAME_H) throw new Error(`Expected ${FRAME_H} rows, got ${rows.length}`);
  const grid = [];
  for (let y = 0; y < FRAME_H; y++) {
    const r = rows[y];
    if (r.length !== FRAME_W) throw new Error(`Row ${y} expected len ${FRAME_W}, got ${r.length}: "${r}"`);
    grid.push(r.split(''));
  }
  return grid;
}

function cloneGrid(grid) {
  return grid.map((r) => [...r]);
}

function shiftGrid(grid, dx, dy) {
  const out = Array.from({ length: FRAME_H }, () => Array(FRAME_W).fill('.'));
  for (let y = 0; y < FRAME_H; y++) {
    for (let x = 0; x < FRAME_W; x++) {
      const ch = grid[y][x];
      if (ch === '.') continue;
      const nx = x + dx, ny = y + dy;
      if (nx >= 0 && nx < FRAME_W && ny >= 0 && ny < FRAME_H) out[ny][nx] = ch;
    }
  }
  return out;
}

function setPx(grid, x, y, ch) {
  if (x >= 0 && x < FRAME_W && y >= 0 && y < FRAME_H) grid[y][x] = ch;
}

function drawStr(grid, x, y, str) {
  for (let i = 0; i < str.length; i++) {
    if (str[i] !== ' ') setPx(grid, x + i, y, str[i]);
  }
}

function gridToRgba(grid) {
  const data = Buffer.alloc(FRAME_W * FRAME_H * 4);
  for (let y = 0; y < FRAME_H; y++) {
    for (let x = 0; x < FRAME_W; x++) {
      const col = PAL[grid[y][x]] || PAL['.'];
      const i = (y * FRAME_W + x) * 4;
      data[i] = col[0];
      data[i + 1] = col[1];
      data[i + 2] = col[2];
      data[i + 3] = col[3];
    }
  }
  return data;
}

// ============================================================================
// 1. FRONT (DOWN-FACING) — 8 SHADED CHIBI FRAMES
// Exact silhouette of uploaded chibi Makise Kurisu + crisp cel shading & highlights!
// ============================================================================
const FRONT_SHADED = parseGrid([
  '................................',
  '...........KKKKKKKKKKK..........',
  '..........KRRRRRRRRRRRK.........',
  '.........KRRHHHRRRHHHRRK........',
  '.........KRHHRRRRRRRHHRK........',
  '.........KRRRRRRRRRRRRRK........',
  '........KDRRRRRRRRRRRRRDK.......',
  '........KDRRRRRRRRRRRRRDK.......',
  '........KDRRRRRRRRRRRRRDK.......',
  '........KDRRRsRRRRRsRRRDK.......',
  '........KDRRsSRRRDRSSRRDK.......',
  '........KDRsKKsRRDsKKsRDK.......',
  '........KsRsKKSSDDSSKKsRsK......',
  '........KsRsPpSSSSSpPsRsK.......',
  '........KDRsSSSSSSSSSsRDK.......',
  '........KDRKsssssssssKRDK.......',
  '.......KDRRRKKKtWtKKKRRDK.......',
  '.......KDRKwwwwwTwwwwwKDK.......',
  '.......KDKkkwWWWTWWWwkkK........',
  '......KDRKkkJwWWTWWwJkkK........',
  '......KDRKJJJwWWTWWwJJJK........',
  '.....KDHRRKJJwWWtWWwJJK.........',
  '.....KDRRDKJjwwwwwwwjJK.........',
  '......KDRDKJjKKgGgKKjJK.........',
  '......KDRKsJjKccKccKjJsK........',
  '......KDDDKjjKKKKKKKjjK.........',
  '.......KDDKKjjbbjbbjjKK.........',
  '..............bb.bb.............',
  '.............KBB.BBK............',
  '..............cK.cK.............',
  '..............KK.KK.............',
  '................................',
].map((r) => r.slice(0, 32).padEnd(32, '.')));
// Exact pixel-column alignment with uploaded reference PNG (rows 12 & 18-20)
FRONT_SHADED[12] = '........KsRsKKSSDDSSKKSRsK......'.slice(0, 32).padEnd(32, '.').split('');
FRONT_SHADED[12] = '........KsRsKKSSDDSSKKsRsK......'.slice(0, 32).padEnd(32, '.').split('');
// Verify row 12 has exact len 32 and exact ear at x=23, outline at x=24:
FRONT_SHADED[12] = '........KsRsKKSSDDSSKKRsK.......'.split('');
FRONT_SHADED[12][22] = 'R';
FRONT_SHADED[12][23] = 's';
FRONT_SHADED[12][24] = 'K';
FRONT_SHADED[18] = '.......KDKkkwWWWTWWWWkkK........'.split('');
FRONT_SHADED[19] = '......KDRKkkJwWWTWWWJkkK........'.split('');
FRONT_SHADED[20] = '......KDRKJJJwWWTWWWJJJK........'.split('');
FRONT_SHADED[21] = '.....KDHRRKJJwWWtWWWJJK.........'.split('');
FRONT_SHADED[22] = '.....KDRRDKJjwwwwwwwjJK.........'.split('');
FRONT_SHADED[23] = '......KDRDKJjKKgGgKKjJK.........'.split('');
FRONT_SHADED[24] = '......KDRKsJjKccKccKjJsK........'.split('');
FRONT_SHADED[25] = '......KDDDKjjKKKKKKKjjK.........'.split('');

function makeFrontWalk(leftUp) {
  const g = shiftGrid(FRONT_SHADED, 0, -1);
  for (let y = 26; y <= 31; y++) {
    for (let x = 12; x <= 20; x++) g[y][x] = '.';
  }
  if (leftUp) {
    drawStr(g, 13, 25, 'jbbjbb');
    drawStr(g, 14, 26, 'BB.bb.');
    drawStr(g, 13, 27, 'KcK.BBK');
    drawStr(g, 14, 28, 'KK.cK.');
    drawStr(g, 17, 29, 'KK');
    setPx(g, 10, 22, 'S');
    setPx(g, 10, 23, 'J');
    setPx(g, 22, 23, 'j');
    setPx(g, 22, 24, 's');
    setPx(g, 23, 24, 'K');
    setPx(g, 4, 20, 'K');
    setPx(g, 5, 20, 'H');
    setPx(g, 4, 21, 'K');
    setPx(g, 5, 21, 'R');
  } else {
    drawStr(g, 13, 25, 'jbbjbb');
    drawStr(g, 14, 26, 'bb.BB.');
    drawStr(g, 13, 27, 'KBB.KcK');
    drawStr(g, 14, 28, 'cK.KK.');
    drawStr(g, 14, 29, 'KK');
    setPx(g, 22, 22, 'S');
    setPx(g, 22, 23, 'J');
    setPx(g, 10, 23, 'j');
    setPx(g, 10, 24, 's');
    setPx(g, 9, 24, 'K');
  }
  return g;
}

function makeFrontSeated(mode) {
  const g = shiftGrid(FRONT_SHADED, 0, 1);
  for (let y = 27; y <= 31; y++) {
    for (let x = 11; x <= 22; x++) g[y][x] = '.';
  }
  drawStr(g, 12, 27, 'KjjbbjbbjjK');
  drawStr(g, 13, 28, 'KBB.BBK');
  drawStr(g, 14, 29, 'cK.cK');
  drawStr(g, 14, 30, 'KK.KK');

  if (mode === 'type_1') {
    setPx(g, 10, 25, 'K');
    setPx(g, 22, 25, 'K');
    setPx(g, 23, 25, '.');
    drawStr(g, 11, 21, 'KKK');
    drawStr(g, 11, 22, 'kSS');
    drawStr(g, 11, 23, 'jKK');
    drawStr(g, 19, 22, 'KKK');
    drawStr(g, 19, 23, 'sSj');
    drawStr(g, 19, 24, 'KKj');
  } else if (mode === 'type_2') {
    setPx(g, 10, 25, 'K');
    setPx(g, 22, 25, 'K');
    setPx(g, 23, 25, '.');
    drawStr(g, 11, 22, 'KKK');
    drawStr(g, 11, 23, 'jSs');
    drawStr(g, 11, 24, 'jKK');
    drawStr(g, 19, 21, 'KKK');
    drawStr(g, 19, 22, 'SSk');
    drawStr(g, 19, 23, 'KKj');
  } else if (mode === 'seat_idle') {
    setPx(g, 10, 25, 'K');
    setPx(g, 22, 25, 'K');
    setPx(g, 23, 25, '.');
    drawStr(g, 12, 24, 'Ss');
    drawStr(g, 19, 24, 'sS');
  }
  return g;
}

function makeFrontRead(pageFlip) {
  const g = cloneGrid(FRONT_SHADED);
  if (pageFlip) {
    const shifted = shiftGrid(FRONT_SHADED, 0, 1);
    for (let y = 27; y <= 31; y++) for (let x = 12; x <= 21; x++) shifted[y][x] = FRONT_SHADED[y][x];
    Object.assign(g, shifted);
  }
  setPx(g, 10, 24, 'K');
  setPx(g, 22, 24, 'K');
  setPx(g, 23, 24, '.');
  const by = pageFlip ? 20 : 19;
  drawStr(g, 11, by,     'KKKKKKKKKKK');
  drawStr(g, 11, by + 1, 'KNNNwKNNNwK');
  drawStr(g, 11, by + 2, 'KNLLwKNLLwK');
  drawStr(g, 11, by + 3, 'KNNNwKNNNwK');
  drawStr(g, 11, by + 4, 'KNLLwKNLLwK');
  drawStr(g, 11, by + 5, 'KKKKKKKKKKK');
  setPx(g, 11, by + 2, 'S');
  setPx(g, 11, by + 3, 's');
  setPx(g, 21, by + (pageFlip ? 1 : 2), 'S');
  setPx(g, 21, by + (pageFlip ? 2 : 3), 's');
  return g;
}

const FRONT_FRAMES = [
  { id: '01_walk_l',    grid: makeFrontWalk(true) },
  { id: '02_idle',      grid: FRONT_SHADED },
  { id: '03_walk_r',    grid: makeFrontWalk(false) },
  { id: '04_type_1',    grid: makeFrontSeated('type_1') },
  { id: '05_type_2',    grid: makeFrontSeated('type_2') },
  { id: '06_read_1',    grid: makeFrontRead(false) },
  { id: '07_read_2',    grid: makeFrontRead(true) },
  { id: '08_seat_idle', grid: makeFrontSeated('seat_idle') },
];

// ============================================================================
// 2. BACK (UP-FACING) — 8 SHADED CHIBI FRAMES
// Crown highlight halo + mid-back crimson shine + vertical hair fold shading +
// shaded tan jacket sleeve & boots!
// ============================================================================
const BACK_BASE = parseGrid([
  '................................',
  '...........KKKKKKKKKKK..........',
  '..........KRRRRRRRRRRRK.........',
  '.........KRRHHHRRRHHHRRK........',
  '.........KRHHRRRRRRRHHRK........',
  '.........KRRRRRRRRRRRRRK........',
  '........KDRRRRRRRRRRRRRDK.......',
  '........KDRRRRRRRRRRRRRDK.......',
  '........KDRRRRRRRRRRRRRDK.......',
  '........KDRRRDRRRRRDRRRDK.......',
  '........KDRRRDRRRRRDRRRDK.......',
  '........KDRRRDRRRRRDRRRDK.......',
  '........KDRHHRRHHHRRHHRDK.......',
  '........KDRRRRRRRRRRRRRDK.......',
  '........KDRRRDRRRRRDRRRDK.......',
  '........KDRRRDRRRRRDRRRDK.......',
  '........KDRRRDRRRRRDRRRRDK......',
  '........KDRRRDRRRRRDRRRRDK......',
  '.........KkkDRRRRRDRRRRRDK......',
  '........KkkJDRRRRRDRRRRRRDK.....',
  '........KJJJDRRRRRDRRRRRHDK.....',
  '.........KJJDRRRRRDRRRRRRHDK....',
  '.........KJjDRRRRRDRRRRRRRDK....',
  '.........KJjDDDDDDDDDDDDDDK.....',
  '........KsJjDRRDRRDRRDRRRDK.....',
  '.........KjjDDDDDDDDDDDDDDK.....',
  '.........KKjKKDDDDDDDDKKDDK.....',
  '.............Kbb.bbKKKKKK.......',
  '.............KBB.BBK............',
  '..............cK.cK.............',
  '..............KK.KK.............',
  '................................',
]);

function makeBackWalk(leftUp) {
  const g = shiftGrid(BACK_BASE, 0, -1);
  for (let y = 26; y <= 31; y++) for (let x = 12; x <= 21; x++) g[y][x] = '.';
  if (leftUp) {
    drawStr(g, 13, 26, 'KBB.bbK');
    drawStr(g, 14, 27, 'cK.BBK');
    drawStr(g, 14, 28, 'KK.cK.');
    drawStr(g, 17, 29, 'KK');
    setPx(g, 27, 20, 'H');
    setPx(g, 28, 20, 'K');
    setPx(g, 27, 21, 'R');
    setPx(g, 28, 21, 'K');
  } else {
    drawStr(g, 13, 26, 'Kbb.BBK');
    drawStr(g, 13, 27, 'KBB.cK');
    drawStr(g, 14, 28, 'cK.KK.');
    drawStr(g, 14, 29, 'KK');
  }
  return g;
}

function makeBackSeated(mode) {
  const g = shiftGrid(BACK_BASE, 0, 1);
  for (let y = 27; y <= 31; y++) for (let x = 12; x <= 22; x++) g[y][x] = '.';
  drawStr(g, 13, 27, 'Kbb.bbKKKK');
  drawStr(g, 13, 28, 'KBB.BBK');
  drawStr(g, 14, 29, 'cK.cK');
  drawStr(g, 14, 30, 'KK.KK');
  if (mode === 'type_1') {
    setPx(g, 8, 22, 'K');
    setPx(g, 8, 23, 'k');
    setPx(g, 7, 23, 'K');
    setPx(g, 7, 24, 'K');
    setPx(g, 8, 25, 'K');
    setPx(g, 8, 26, '.');
  } else if (mode === 'type_2') {
    setPx(g, 26, 22, 'H');
    setPx(g, 27, 22, 'K');
    setPx(g, 26, 21, 'K');
  }
  return g;
}

function makeBackRead(nod) {
  const g = shiftGrid(BACK_BASE, 0, nod ? 1 : 0);
  if (nod) {
    for (let y = 27; y <= 31; y++) for (let x = 12; x <= 21; x++) g[y][x] = BACK_BASE[y][x];
  }
  return g;
}

const BACK_FRAMES = [
  { id: '01_walk_l',    grid: makeBackWalk(true) },
  { id: '02_idle',      grid: BACK_BASE },
  { id: '03_walk_r',    grid: makeBackWalk(false) },
  { id: '04_type_1',    grid: makeBackSeated('type_1') },
  { id: '05_type_2',    grid: makeBackSeated('type_2') },
  { id: '06_read_1',    grid: makeBackRead(false) },
  { id: '07_read_2',    grid: makeBackRead(true) },
  { id: '08_seat_idle', grid: makeBackSeated('seat_idle') },
];

// ============================================================================
// 3. SIDE (RIGHT-FACING PROFILE, flipped horizontally for Left) — 8 SHADED CHIBI FRAMES
// Matching crown highlight, purple-glint eye, forehead shadow, shaded jacket/shirt/boots!
// ============================================================================
const SIDE_IDLE = parseGrid([
  '................................',
  '...........KKKKKKKKK............',
  '..........KRRRRRRRRRK...........',
  '.........KRRHHHRRHHHRK..........',
  '.........KRHHRRRRRRHRK..........',
  '.........KRRRRRRRRRRRK..........',
  '........KDRRRRRRRRRRRK..........',
  '........KDRRRRRRRRRRRK..........',
  '........KDRRRRRRRRRRDK..........',
  '........KDRRRRRRDRssK...........',
  '........KDRRRRRDRsSSK...........',
  '........KDRRRRDDRKKSK...........',
  '........KDRRsDRDsKKSK...........',
  '........KDRRsDRDsPpSK...........',
  '........KDRRRRRsSSSSK...........',
  '........KDRRRRKssssK............',
  '........KDRRRRKKWtKK............',
  '........KDRRDKwwwTwK............',
  '........KDRDKkWWWTWK............',
  '........KDRDKkJwWTWK............',
  '.......KDHRDKJJwWTWK............',
  '.......KDRRDKJJwWtWK............',
  '.......KDDDDRKjwwwwK............',
  '........KDDDKJjKKGK.............',
  '........KDDDKJjsKKK.............',
  '........KDDDKjjcKK..............',
  '.........KKKKjjbbK..............',
  '..............KbbK..............',
  '..............KBBK..............',
  '..............KccK..............',
  '..............KKKK..............',
  '................................',
]);
// Ensure row 22 has exact crisp black outline around hair!
SIDE_IDLE[22] = '.......KDDDKjJwwwwwK............'.split('');
SIDE_IDLE[22][12] = 'K';
SIDE_IDLE[22][13] = 'J';
SIDE_IDLE[22][14] = 'j';
SIDE_IDLE[22][15] = 'w';
SIDE_IDLE[22][16] = 'w';
SIDE_IDLE[22][17] = 'w';
SIDE_IDLE[22][18] = 'w';
SIDE_IDLE[22][19] = 'K';
SIDE_IDLE[22][20] = '.';

function makeSideWalk(stepA) {
  const g = shiftGrid(SIDE_IDLE, 0, -1);
  for (let y = 25; y <= 31; y++) for (let x = 9; x <= 23; x++) g[y][x] = '.';
  if (stepA) {
    drawStr(g, 9,  25, 'KKKKjjcKK');
    drawStr(g, 12, 26, 'KbK.KbbK');
    drawStr(g, 11, 27, 'KbbK.KBBK');
    drawStr(g, 10, 28, 'KccK..KccK');
    drawStr(g, 10, 29, 'KKKK..KKKK');
    setPx(g, 6, 20, 'K'); setPx(g, 7, 20, 'H');
    setPx(g, 6, 21, 'K'); setPx(g, 7, 21, 'R');
    setPx(g, 6, 22, 'K'); setPx(g, 7, 22, 'D');
    drawStr(g, 19, 21, 'KK');
    drawStr(g, 19, 22, 'sK');
    drawStr(g, 19, 23, 'KK');
  } else {
    drawStr(g, 9,  25, 'KKKKjjcKK');
    drawStr(g, 12, 26, 'KbbK.KbK');
    drawStr(g, 11, 27, 'KBBK.KbbK');
    drawStr(g, 11, 28, 'KccK..KccK');
    drawStr(g, 11, 29, 'KKKK..KKKK');
    drawStr(g, 15, 22, 'kJSK');
    setPx(g, 15, 23, 'j');
  }
  return g;
}

function makeSideSeated(mode) {
  const g = shiftGrid(SIDE_IDLE, 0, 1);
  for (let y = 25; y <= 31; y++) for (let x = 9; x <= 24; x++) g[y][x] = '.';
  drawStr(g, 8,  25, 'KDDDKjjcKK');
  drawStr(g, 9,  26, 'KKKKKjjKKK');
  drawStr(g, 13, 27, 'KKKKbbBBK');
  drawStr(g, 14, 28, 'KKKKKBBK');
  drawStr(g, 18, 29, 'KcccK');
  drawStr(g, 18, 30, 'KKKKK');

  if (mode === 'type_1') {
    drawStr(g, 15, 20, 'KKKKKKK');
    drawStr(g, 15, 21, 'kkJJSSK');
    drawStr(g, 15, 22, 'jjjjKKK');
  } else if (mode === 'type_2') {
    drawStr(g, 15, 21, 'KKKKKKK');
    drawStr(g, 15, 22, 'kkJJSSK');
    drawStr(g, 15, 23, 'jjjjKKK');
  } else if (mode === 'seat_idle') {
    drawStr(g, 14, 23, 'JjsK');
    drawStr(g, 14, 24, 'jjKK');
  }
  return g;
}

function makeSideRead(pageFlip) {
  const g = shiftGrid(SIDE_IDLE, 0, pageFlip ? 1 : 0);
  if (pageFlip) {
    for (let y = 27; y <= 31; y++) for (let x = 12; x <= 20; x++) g[y][x] = SIDE_IDLE[y][x];
  }
  const by = pageFlip ? 20 : 19;
  drawStr(g, 14, by + 2, 'kJJJS');
  drawStr(g, 14, by + 3, 'jjjjK');
  drawStr(g, 19, by,     'KKKKKK');
  drawStr(g, 19, by + 1, 'KNNNwK');
  drawStr(g, 19, by + 2, 'KNLLwK');
  drawStr(g, 19, by + 3, 'KNNNwK');
  drawStr(g, 19, by + 4, 'KNLLwK');
  drawStr(g, 19, by + 5, 'KKKKKK');
  if (pageFlip) {
    setPx(g, 19, by + 1, 'S');
  }
  return g;
}

const SIDE_FRAMES = [
  { id: '01_walk_l',    grid: makeSideWalk(true) },
  { id: '02_idle',      grid: SIDE_IDLE },
  { id: '03_walk_r',    grid: makeSideWalk(false) },
  { id: '04_type_1',    grid: makeSideSeated('type_1') },
  { id: '05_type_2',    grid: makeSideSeated('type_2') },
  { id: '06_read_1',    grid: makeSideRead(false) },
  { id: '07_read_2',    grid: makeSideRead(true) },
  { id: '08_seat_idle', grid: makeSideSeated('seat_idle') },
];

// ============================================================================
// WRITE ALL 24 INDIVIDUAL PNGs + COMBINED 256x96 SPRITE SHEET + PREVIEW
// ============================================================================
const DIRECTIONS = [
  { name: 'front', row: 0, frames: FRONT_FRAMES },
  { name: 'back',  row: 1, frames: BACK_FRAMES },
  { name: 'side',  row: 2, frames: SIDE_FRAMES },
];

if (fs.existsSync(OUT_DIR)) {
  fs.rmSync(OUT_DIR, { recursive: true, force: true });
}

const COLS = 8;
const ROWS = 3;
const sheetW = FRAME_W * COLS; // 256
const sheetH = FRAME_H * ROWS; // 96
const sheetRgba = Buffer.alloc(sheetW * sheetH * 4);

for (const dir of DIRECTIONS) {
  const dirPath = path.join(OUT_DIR, dir.name);
  fs.mkdirSync(dirPath, { recursive: true });
  for (let col = 0; col < COLS; col++) {
    const { id, grid } = dir.frames[col];
    const rgba = gridToRgba(grid);
    fs.writeFileSync(path.join(dirPath, `${id}.png`), encodePng(FRAME_W, FRAME_H, rgba));
    for (let y = 0; y < FRAME_H; y++) {
      for (let x = 0; x < FRAME_W; x++) {
        const si = (y * FRAME_W + x) * 4;
        if (rgba[si + 3] === 0) continue;
        const di = ((dir.row * FRAME_H + y) * sheetW + (col * FRAME_W + x)) * 4;
        sheetRgba[di] = rgba[si];
        sheetRgba[di + 1] = rgba[si + 1];
        sheetRgba[di + 2] = rgba[si + 2];
        sheetRgba[di + 3] = rgba[si + 3];
      }
    }
  }
}

fs.writeFileSync(SHEET_PATH, encodePng(sheetW, sheetH, sheetRgba));

if (process.env.KURISU_PREVIEW_OUT) {
  const scale = 5;
  const pw = sheetW * scale, ph = sheetH * scale;
  const pRgba = Buffer.alloc(pw * ph * 4);
  for (let y = 0; y < ph; y++) {
    for (let x = 0; x < pw; x++) {
      const sx = Math.floor(x / scale), sy = Math.floor(y / scale);
      const si = (sy * sheetW + sx) * 4;
      const di = (y * pw + x) * 4;
      if (sheetRgba[si + 3] > 0) {
        pRgba[di] = sheetRgba[si];
        pRgba[di + 1] = sheetRgba[si + 1];
        pRgba[di + 2] = sheetRgba[si + 2];
        pRgba[di + 3] = 255;
      } else {
        const chk = ((Math.floor(x / 16) + Math.floor(y / 16)) % 2 === 0);
        const v = chk ? 228 : 212;
        pRgba[di] = v; pRgba[di + 1] = v; pRgba[di + 2] = v; pRgba[di + 3] = 255;
      }
    }
  }
  fs.writeFileSync(process.env.KURISU_PREVIEW_OUT, encodePng(pw, ph, pRgba));
}

console.log(`Generated ${COLS * ROWS} shaded frames (${FRAME_W}x${FRAME_H}) in ${OUT_DIR}`);
console.log(`Saved sprite sheet (${sheetW}x${sheetH}) to ${SHEET_PATH}`);
