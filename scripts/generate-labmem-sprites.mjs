// C:\Users\lamng\claude-agent-office\scripts\generate-labmem-sprites.mjs
// JavaScript (ESM) / generate-labmem-sprites.mjs / Node.js / x64 / Windows / claude-agent-office
// Generates 256x96 (8 cols x 3 rows @ 32x32) cel-shaded chibi sprite sheets for
// Okabe Rintaro (Lab Member 001) and Itaru "Daru" Hashida (Lab Member 003),
// matching Makise Kurisu's exact 32x32 chibi scale, framing, and animation layout.

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CHAR_DIR = path.join(ROOT, 'public', 'assets', 'characters');

const FRAME_W = 32;
const FRAME_H = 32;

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

// --- 32x32 Grid Helpers ---
function parseGrid(rows) {
  if (rows.length !== FRAME_H) throw new Error(`Expected ${FRAME_H} rows, got ${rows.length}`);
  return rows.map((r, y) => {
    const padded = r.slice(0, FRAME_W).padEnd(FRAME_W, '.');
    if (r.length !== FRAME_W) throw new Error(`Row ${y} len ${r.length} != ${FRAME_W}: "${r}"`);
    return padded.split('');
  });
}

function shiftGrid(grid, dx, dy) {
  const out = Array.from({ length: FRAME_H }, () => Array(FRAME_W).fill('.'));
  for (let y = 0; y < FRAME_H; y++) {
    for (let x = 0; x < FRAME_W; x++) {
      const ch = grid[y][x];
      if (ch === '.') continue;
      const nx = x + dx;
      const ny = y + dy;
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

function gridToRgba(grid, pal) {
  const data = Buffer.alloc(FRAME_W * FRAME_H * 4);
  for (let y = 0; y < FRAME_H; y++) {
    for (let x = 0; x < FRAME_W; x++) {
      const col = pal[grid[y][x]] || pal['.'];
      const i = (y * FRAME_W + x) * 4;
      data[i] = col[0];
      data[i + 1] = col[1];
      data[i + 2] = col[2];
      data[i + 3] = col[3];
    }
  }
  return data;
}

function buildSheet(frontFrames, backFrames, sideFrames, pal, outFile) {
  const rows = [frontFrames, backFrames, sideFrames];
  const sheetW = FRAME_W * 8;
  const sheetH = FRAME_H * 3;
  const rgba = Buffer.alloc(sheetW * sheetH * 4);

  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 8; c++) {
      const fr = gridToRgba(rows[r][c], pal);
      for (let y = 0; y < FRAME_H; y++) {
        const srcOff = y * FRAME_W * 4;
        const dstOff = ((r * FRAME_H + y) * sheetW + c * FRAME_W) * 4;
        fr.copy(rgba, dstOff, srcOff, srcOff + FRAME_W * 4);
      }
    }
  }
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, encodePng(sheetW, sheetH, rgba));
  console.log(`Generated ${outFile} (${sheetW}x${sheetH})`);
}

// ============================================================================
// CHARACTER 1: OKABE RINTARO (Lab Member 001 — Hououin Kyouma)
// Spiky dark swept hair, long crisp white lab coat over grey tee, olive pants,
// flip phone in reading/call frames!
// ============================================================================
const OKABE_PAL = {
  '.': [0x00, 0x00, 0x00, 0],
  'K': [0x00, 0x00, 0x00, 255], // crisp outline
  'H': [0x4c, 0x41, 0x43, 255], // dark hair highlight
  'R': [0x2a, 0x22, 0x25, 255], // dark hair base
  'D': [0x18, 0x13, 0x16, 255], // deep hair shade
  'S': [0xff, 0xe0, 0xbd, 255], // skin base
  's': [0xe8, 0xb5, 0x8b, 255], // skin shadow
  'E': [0x78, 0x47, 0x28, 255], // warm brown iris
  'e': [0xb0, 0x72, 0x42, 255], // eye glint
  'W': [0xfc, 0xfd, 0xff, 255], // crisp white lab coat highlight
  'w': [0xc8, 0xd4, 0xe8, 255], // cool slate-blue lab coat mid shadow
  'd': [0x8c, 0x9d, 0xba, 255], // deep lab coat shadow fold
  'T': [0x6e, 0x76, 0x87, 255], // recessed dark charcoal tee (separates coat from body!)
  't': [0x45, 0x4b, 0x59, 255], // deep cast shadow on tee under lapels
  'P': [0x6e, 0x73, 0x56, 255], // olive-tan trousers
  'p': [0x4d, 0x52, 0x3b, 255], // trousers shade
  'B': [0x4a, 0x34, 0x27, 255], // brown loafers
  'b': [0x2c, 0x1d, 0x15, 255], // loafer shade
  'F': [0x38, 0x42, 0x54, 255], // flip phone shell
  'f': [0x68, 0xd8, 0xff, 255], // glowing phone screen
  'C': [0xb8, 0x14, 0x26, 255], // Dr Pepper crimson can ("An Intellectual Drink"!)
  'c': [0xff, 0xf5, 0xf7, 255], // Dr Pepper crisp white logo band
  'L': [0xd8, 0xe2, 0xf0, 255], // silver aluminum can rim
};

const OKABE_FRONT = parseGrid([
  '................................',
  '..........KK...KKK..............',
  '.........KRRKKKRRRK.............',
  '........KRRHHHRRHHK.............',
  '........KRHHRRRRRRRK............',
  '.......KDRRRRRRRRRRDK...........',
  '.......KDRRRRRRRRRRDK...........',
  '.......KDRRRDRRRDRRDK...........',
  '........KDRRRsRRRsRDK...........',
  '........KDRsSRRRSSRDK...........',
  '........KDsKKsRDsKKsK...........',
  '........KsSKKSSSSKKSK...........',
  '........KsSEeSSSSeESK...........',
  '.........KsSSSSSSSSK............',
  '.........KKsssssssKK............',
  '.........KWKKtttKKWK............',
  '........KWWwKTTTKwWWK...........',
  '.......KWWwwKTTTKwwWWK..........',
  '.......KWWwWKTTTKWwWWK..........',
  '.......KWWwWKtttKWwWWK..........',
  '.......KWwdWKPPPKWdwWK..........',
  '.......KWwdWKpPpKWdwWK..........',
  '.......KSwdWKPPPKWdwSK..........',
  '........KWdWKpKpKWdWK...........',
  '........KWddKPKPKddWK...........',
  '........KdddKPKPKdddK...........',
  '.........KKK.pKp.KKK............',
  '.............P.P................',
  '............KB.BK...............',
  '............Kb.bK...............',
  '............KK.KK...............',
  '................................',
]);

function makeOkabeFrontWalk(leftUp) {
  const g = shiftGrid(OKABE_FRONT, 0, -1);
  for (let y = 25; y <= 31; y++) for (let x = 10; x <= 22; x++) g[y][x] = '.';
  if (leftUp) {
    drawStr(g, 8,  24, 'KdddKpKpKdddK');
    drawStr(g, 9,  25, 'KKK.KPKPKKK');
    drawStr(g, 12, 26, 'KBK.p.P');
    drawStr(g, 12, 27, 'KK..KBK');
    drawStr(g, 16, 28, 'KK');
    setPx(g, 7, 21, 'S'); setPx(g, 20, 22, 'w');
  } else {
    drawStr(g, 8,  24, 'KdddKpKpKdddK');
    drawStr(g, 9,  25, 'KKK.KPKPKKK');
    drawStr(g, 12, 26, 'P.p.KBK');
    drawStr(g, 12, 27, 'KBK..KK');
    drawStr(g, 12, 28, 'KK');
    setPx(g, 20, 21, 'S'); setPx(g, 7, 22, 'w');
  }
  return g;
}

function makeOkabeFrontSeated(mode) {
  const g = shiftGrid(OKABE_FRONT, 0, 1);
  for (let y = 26; y <= 31; y++) for (let x = 10; x <= 22; x++) g[y][x] = '.';
  drawStr(g, 9,  26, 'KddKKpKpKKddK');
  drawStr(g, 12, 27, 'KB.BK');
  drawStr(g, 12, 28, 'Kb.bK');
  drawStr(g, 12, 29, 'KK.KK');
  if (mode === 'type_1') {
    drawStr(g, 10, 20, 'KKK'); drawStr(g, 10, 21, 'WSS'); drawStr(g, 10, 22, 'wKK');
    drawStr(g, 16, 21, 'KKK'); drawStr(g, 16, 22, 'SSW'); drawStr(g, 16, 23, 'KKw');
  } else if (mode === 'type_2') {
    drawStr(g, 10, 21, 'KKK'); drawStr(g, 10, 22, 'wSs'); drawStr(g, 10, 23, 'wKK');
    drawStr(g, 16, 20, 'KKK'); drawStr(g, 16, 21, 'SSW'); drawStr(g, 16, 22, 'KKw');
  }
  return g;
}

function makeOkabeFrontCall(alt) {
  const g = shiftGrid(OKABE_FRONT, 0, 0);
  // Iconic "An Intellectual Drink" — Okabe holding a cold crimson Dr Pepper can!
  const dy = alt ? -1 : 0;
  drawStr(g, 19, 14 + dy, 'KLK');
  drawStr(g, 19, 15 + dy, 'KCK');
  drawStr(g, 19, 16 + dy, 'KcK');
  drawStr(g, 19, 17 + dy, 'KCK');
  drawStr(g, 19, 18 + dy, 'KSK');
  drawStr(g, 18, 19 + dy, 'KWK');
  // Subtle fizz sparkle above the Dr Pepper can!
  if (alt) setPx(g, 20, 12, 'c');
  return g;
}

const OKABE_BACK = parseGrid([
  '................................',
  '..........KK...KKK..............',
  '.........KRRKKKRRRK.............',
  '........KRRHHHRRHHK.............',
  '........KRHHRRRRRRRK............',
  '.......KDRRRRRRRRRRDK...........',
  '.......KDRRRRRRRRRRDK...........',
  '.......KDRRRDRRRDRRDK...........',
  '.......KDRRRRRRRRRRDK...........',
  '........KDRRDRRRDRDK............',
  '........KDRRRRRRRRDK............',
  '........KDRRDRRRDRDK............',
  '.........KDDDDDDDDK.............',
  '.........KKssssssKK.............',
  '.........KWWWWWWWWK.............',
  '........KWWwwwwwwWWK............',
  '.......KWWwWWWWWWwWWK...........',
  '.......KWWwWWWWWWwWWK...........',
  '.......KWWwWWWWWWwWWK...........',
  '.......KWWwWwwwwWwWWK...........',
  '.......KWwdWWWWWWdwWK...........',
  '.......KWwdWWWWWWdwWK...........',
  '.......KSwdWWWWWWdwSK...........',
  '........KWdWwwwwWdWK............',
  '........KWddddddddWK............',
  '........KddddddddddK............',
  '.........KKKpKKpKKK.............',
  '............P..P................',
  '............KB.BK...............',
  '............Kb.bK...............',
  '............KK.KK...............',
  '................................',
]);

function makeOkabeBackWalk(leftUp) {
  const g = shiftGrid(OKABE_BACK, 0, -1);
  for (let y = 25; y <= 31; y++) for (let x = 10; x <= 22; x++) g[y][x] = '.';
  if (leftUp) {
    drawStr(g, 9,  25, 'KKKpKKpKKK');
    drawStr(g, 12, 26, 'KBK.P');
    drawStr(g, 12, 27, 'KK.KBK');
    drawStr(g, 15, 28, 'KK');
  } else {
    drawStr(g, 9,  25, 'KKKpKKpKKK');
    drawStr(g, 12, 26, 'P.KBK');
    drawStr(g, 12, 27, 'KBK.KK');
    drawStr(g, 12, 28, 'KK');
  }
  return g;
}

function makeOkabeBackSeated(mode) {
  const g = shiftGrid(OKABE_BACK, 0, 1);
  for (let y = 26; y <= 31; y++) for (let x = 10; x <= 22; x++) g[y][x] = '.';
  drawStr(g, 9,  26, 'KKKpKKpKKK');
  drawStr(g, 12, 27, 'KB.BK');
  drawStr(g, 12, 28, 'Kb.bK');
  drawStr(g, 12, 29, 'KK.KK');
  if (mode === 'type_1') { setPx(g, 6, 21, 'K'); setPx(g, 7, 21, 'W'); }
  if (mode === 'type_2') { setPx(g, 21, 21, 'K'); setPx(g, 20, 21, 'W'); }
  return g;
}

const OKABE_SIDE = parseGrid([
  '................................',
  '..........KK..KK................',
  '.........KRRKKRRK...............',
  '........KRRHHHRRRK..............',
  '........KRHHRRRRRRK.............',
  '........KDRRRRRRRRK.............',
  '........KDRRRRRRRRK.............',
  '........KDRRRRRRDRK.............',
  '........KDRRRRDRssK.............',
  '........KDRRRDRsSSK.............',
  '........KDRRDRsKKSK.............',
  '........KDRRsDsKKSK.............',
  '........KDRRsDsEeSK.............',
  '.........KDRRsSSSSK.............',
  '.........KKDRKsssK..............',
  '.........KWWKKtKK...............',
  '........KWWwwKTTK...............',
  '........KWWwWKTTK...............',
  '........KWWwWKTTK...............',
  '........KWWwWKttK...............',
  '........KWwdWKPPK...............',
  '........KWwdWKpPK...............',
  '........KWwdSKPPK...............',
  '........KWddWKpPK...............',
  '........KdddWKPPK...............',
  '.........KKddKppK...............',
  '............KKPPK...............',
  '.............KPPK...............',
  '.............KBBK...............',
  '.............KbbK...............',
  '.............KKKK...............',
  '................................',
]);

function makeOkabeSideWalk(stepA) {
  const g = shiftGrid(OKABE_SIDE, 0, -1);
  for (let y = 24; y <= 31; y++) for (let x = 8; x <= 22; x++) g[y][x] = '.';
  if (stepA) {
    drawStr(g, 9,  24, 'KKddKpPK');
    drawStr(g, 11, 25, 'KPK.KPK');
    drawStr(g, 10, 26, 'KBBK.KPK');
    drawStr(g, 10, 27, 'KbbK.KBBK');
    drawStr(g, 10, 28, 'KKKK.KKKK');
    drawStr(g, 16, 20, 'WSK');
  } else {
    drawStr(g, 9,  24, 'KKddKpPK');
    drawStr(g, 11, 25, 'KPK.KPK');
    drawStr(g, 11, 26, 'KPK.KBBK');
    drawStr(g, 11, 27, 'KBBK.KbbK');
    drawStr(g, 11, 28, 'KKKK.KKKK');
    drawStr(g, 12, 20, 'WSK');
  }
  return g;
}

function makeOkabeSideSeated(mode) {
  const g = shiftGrid(OKABE_SIDE, 0, 1);
  for (let y = 25; y <= 31; y++) for (let x = 9; x <= 23; x++) g[y][x] = '.';
  drawStr(g, 9,  25, 'KdddKKPPKK');
  drawStr(g, 11, 26, 'KKPPPPPPK');
  drawStr(g, 15, 27, 'KBBK');
  drawStr(g, 15, 28, 'KbbK');
  drawStr(g, 15, 29, 'KKKK');
  if (mode === 'type_1' || mode === 'type_2') {
    const dy = mode === 'type_1' ? 0 : 1;
    drawStr(g, 15, 20 + dy, 'WWSSK');
    drawStr(g, 15, 21 + dy, 'wwKKK');
  }
  return g;
}

function makeOkabeSideCall(alt) {
  const g = shiftGrid(OKABE_SIDE, 0, 0);
  // Holding up his cold crimson Dr Pepper can in side profile!
  const dy = alt ? -1 : 0;
  drawStr(g, 17, 14 + dy, 'KLK');
  drawStr(g, 17, 15 + dy, 'KCK');
  drawStr(g, 17, 16 + dy, 'KcK');
  drawStr(g, 17, 17 + dy, 'KCK');
  drawStr(g, 16, 18 + dy, 'KSK');
  drawStr(g, 15, 19 + dy, 'KWK');
  return g;
}

const OKABE_FRONT_FRAMES = [
  makeOkabeFrontWalk(true),
  OKABE_FRONT,
  makeOkabeFrontWalk(false),
  makeOkabeFrontSeated('type_1'),
  makeOkabeFrontSeated('type_2'),
  makeOkabeFrontCall(false),
  makeOkabeFrontCall(true),
  makeOkabeFrontSeated('seat_idle'),
];
const OKABE_BACK_FRAMES = [
  makeOkabeBackWalk(true),
  OKABE_BACK,
  makeOkabeBackWalk(false),
  makeOkabeBackSeated('type_1'),
  makeOkabeBackSeated('type_2'),
  OKABE_BACK,
  shiftGrid(OKABE_BACK, 0, 1),
  makeOkabeBackSeated('seat_idle'),
];
const OKABE_SIDE_FRAMES = [
  makeOkabeSideWalk(true),
  OKABE_SIDE,
  makeOkabeSideWalk(false),
  makeOkabeSideSeated('type_1'),
  makeOkabeSideSeated('type_2'),
  makeOkabeSideCall(false),
  makeOkabeSideCall(true),
  makeOkabeSideSeated('seat_idle'),
];

buildSheet(
  OKABE_FRONT_FRAMES,
  OKABE_BACK_FRAMES,
  OKABE_SIDE_FRAMES,
  OKABE_PAL,
  path.join(CHAR_DIR, 'okabe_sheet.png'),
);

// ============================================================================
// CHARACTER 2: ITARU "DARU" HASHIDA (Lab Member 003 — Super Hacka)
// Olive-green cap with white badge, glasses, stockier chibi build, sage-green
// open overshirt over dark charcoal tee, tan cargo pants, sneakers!
// ============================================================================
const DARU_PAL = {
  '.': [0x00, 0x00, 0x00, 0],
  'K': [0x00, 0x00, 0x00, 255], // crisp outline
  'C': [0x55, 0x73, 0x46, 255], // olive cap base
  'c': [0x75, 0x99, 0x62, 255], // cap highlight
  'v': [0x38, 0x4f, 0x2d, 255], // cap brim / dark olive shade
  'W': [0xf5, 0xf5, 0xef, 255], // white cap emblem / sneaker trim
  'R': [0x4c, 0x36, 0x29, 255], // short brown hair
  'D': [0x30, 0x21, 0x19, 255], // hair shadow
  'S': [0xff, 0xde, 0xba, 255], // skin base
  's': [0xe6, 0xb2, 0x89, 255], // skin shadow
  'G': [0xe8, 0xf6, 0xff, 255], // glasses bright lens glint
  'g': [0x8c, 0xab, 0xc4, 255], // glasses lens tint
  'J': [0x8f, 0xa8, 0x7e, 255], // sage-green collared overshirt
  'j': [0x68, 0x80, 0x59, 255], // overshirt shadow
  'k': [0xb2, 0xc9, 0xa1, 255], // overshirt highlight
  'T': [0x3d, 0x42, 0x4d, 255], // dark inner tee
  't': [0x27, 0x2a, 0x33, 255], // inner tee shadow
  'P': [0xa6, 0x8d, 0x65, 255], // khaki cargo pants
  'p': [0x7d, 0x68, 0x47, 255], // pants shadow
  'B': [0x42, 0x44, 0x52, 255], // dark sneakers
  'N': [0x23, 0x30, 0x28, 255], // handheld cyber deck / tablet
  'L': [0x64, 0xe3, 0x8c, 255], // green terminal glow on deck
};

const DARU_FRONT = parseGrid([
  '................................',
  '..........KKKKKKKKKKKK..........',
  '........KKCCcccWWcccCCKK........',
  '.......KCCcCCCWWWWCCCcCCK.......',
  '.......KCCCCWWWWWWWWCCCCK.......',
  '......KvvCCCCCCCCCCCCCCvvK......',
  '.....KKvvvvvvvvvvvvvvvvvvKK.....',
  '......KDRRRRRRRRRRRRRRRRDK......',
  '......KDRssSSSSSSSSSSssRDK......',
  '.....KDsSSKKKsSSSSsKKKSSsDK.....',
  '.....KsSSKGgKSKKKKSkGGKSSsK.....',
  '.....KsSSKgKKSssssSKKgKSSsK.....',
  '......KsSSKKKSSSSSSKKKSSsK......',
  '......KsssSSSSSSSSSSSSsssK......',
  '.......KKssssssssssssssKK.......',
  '......KJkKKttttttttttKKkJK......',
  '.....KJkJJkTTTTTTTTTTkJJkJK.....',
  '....KJJJJJkTTTTTTTTTTkJJJJJK....',
  '....KJJJJJkTTTTTTTTTTkJJJJJK....',
  '....KJJJjJkTTTTTTTTTTkJjJJJK....',
  '....KJJJjJkTTTTTTTTTTkJjJJJK....',
  '....KJJJjJkttttttttttkJjJJJK....',
  '....KSJjJjKKKKKKKKKKKKjJjJSK....',
  '.....KJjJjKPPPPPPPPPPKjJjJK.....',
  '.....KKjjjKPPPppppPPPKjjjKK.....',
  '.......KKKKPPPpKKpPPPKKKK.......',
  '..........KPPPKKKKPPPK..........',
  '..........KpppK..KpppK..........',
  '.........KBBWPK..KPWBBK.........',
  '.........KBBBBK..KBBBBK.........',
  '.........KKKKKK..KKKKKK.........',
  '................................',
]);

function makeDaruFrontWalk(leftUp) {
  const g = shiftGrid(DARU_FRONT, 0, -1);
  for (let y = 25; y <= 31; y++) for (let x = 8; x <= 24; x++) g[y][x] = '.';
  if (leftUp) {
    drawStr(g, 10, 25, 'KpppK..KpppK');
    drawStr(g, 9,  26, 'KBBWPK.KPPPK');
    drawStr(g, 9,  27, 'KKKKKK.KPWBBK');
    drawStr(g, 16, 28, 'KBBBBK');
    drawStr(g, 16, 29, 'KKKKKK');
  } else {
    drawStr(g, 10, 25, 'KpppK..KpppK');
    drawStr(g, 10, 26, 'KPPPK.KPWBBK');
    drawStr(g, 9,  27, 'KBBWPK.KKKKKK');
    drawStr(g, 9,  28, 'KBBBBK');
    drawStr(g, 9,  29, 'KKKKKK');
  }
  return g;
}

function makeDaruFrontSeated(mode) {
  const g = shiftGrid(DARU_FRONT, 0, 1);
  for (let y = 26; y <= 31; y++) for (let x = 8; x <= 24; x++) g[y][x] = '.';
  drawStr(g, 10, 26, 'KPPPKKKKPPPK');
  drawStr(g, 9,  27, 'KBBWPK..KPWBBK');
  drawStr(g, 9,  28, 'KBBBBK..KBBBBK');
  drawStr(g, 9,  29, 'KKKKKK..KKKKKK');
  if (mode === 'type_1') {
    drawStr(g, 7,  20, 'KKK'); drawStr(g, 7,  21, 'JSS'); drawStr(g, 7,  22, 'jKK');
    drawStr(g, 21, 21, 'KKK'); drawStr(g, 21, 22, 'SSJ'); drawStr(g, 21, 23, 'KKj');
  } else if (mode === 'type_2') {
    drawStr(g, 7,  21, 'KKK'); drawStr(g, 7,  22, 'jSs'); drawStr(g, 7,  23, 'jKK');
    drawStr(g, 21, 20, 'KKK'); drawStr(g, 21, 21, 'SSJ'); drawStr(g, 21, 22, 'KKj');
  }
  return g;
}

function makeDaruFrontRead(alt) {
  const g = shiftGrid(DARU_FRONT, 0, alt ? 1 : 0);
  drawStr(g, 11, 19, 'KKKKKKKKKK');
  drawStr(g, 11, 20, 'KNNLNNLNNK');
  drawStr(g, 11, 21, 'KNLLNNLLNK');
  drawStr(g, 11, 22, 'KNNNNNNNNK');
  drawStr(g, 11, 23, 'KKKKKKKKKK');
  return g;
}

const DARU_BACK = parseGrid([
  '................................',
  '..........KKKKKKKKKKKK..........',
  '........KKCCccccccccCCKK........',
  '.......KCCcCCCCCCCCCCcCCK.......',
  '.......KCCCCCCCCCCCCCCCCK.......',
  '......KvvCCCCCCCCCCCCCCvvK......',
  '......KvvCCCvvvvvvvvCCCvvK......',
  '......KDRRRRvvvvvvvvRRRRDK......',
  '......KDRRRRRRRRRRRRRRRRDK......',
  '......KDRRRRDRRRRRRDRRRRDK......',
  '......KDRRRRRRRRRRRRRRRRDK......',
  '.......KDRRRDRRRRRRDRRRDK.......',
  '.......KDDDDDDDDDDDDDDDDK.......',
  '........KKssssssssssssKK........',
  '......KJJkJJJJJJJJJJJJkJJK......',
  '.....KJkJJJJJJJJJJJJJJJJkJK.....',
  '....KJJJJJJJJJJJJJJJJJJJJJJK....',
  '....KJJJJJJjJJJJJJJJjJJJJJJK....',
  '....KJJJJJJjJJJJJJJJjJJJJJJK....',
  '....KJJJJjJjJJJJJJJJjJjJJJJK....',
  '....KJJJJjJjJJJJJJJJjJjJJJJK....',
  '....KJJJjJjjjjjjjjjjjjJjJJJK....',
  '....KSJjJjKPPPPPPPPPPKjJjJSK....',
  '.....KJjJjKPPPppppPPPKjJjJK.....',
  '.....KKjjjKPPPpKKpPPPKjjjKK.....',
  '.......KKKKPPPKKKKPPPKKKK.......',
  '..........KpppK..KpppK..........',
  '..........KPPPK..KPPPK..........',
  '.........KBBWPK..KPWBBK.........',
  '.........KBBBBK..KBBBBK.........',
  '.........KKKKKK..KKKKKK.........',
  '................................',
]);

function makeDaruBackWalk(leftUp) {
  const g = shiftGrid(DARU_BACK, 0, -1);
  for (let y = 25; y <= 31; y++) for (let x = 8; x <= 24; x++) g[y][x] = '.';
  if (leftUp) {
    drawStr(g, 10, 25, 'KpppK..KpppK');
    drawStr(g, 9,  26, 'KBBWPK.KPPPK');
    drawStr(g, 9,  27, 'KKKKKK.KPWBBK');
    drawStr(g, 16, 28, 'KBBBBK');
    drawStr(g, 16, 29, 'KKKKKK');
  } else {
    drawStr(g, 10, 25, 'KpppK..KpppK');
    drawStr(g, 10, 26, 'KPPPK.KPWBBK');
    drawStr(g, 9,  27, 'KBBWPK.KKKKKK');
    drawStr(g, 9,  28, 'KBBBBK');
    drawStr(g, 9,  29, 'KKKKKK');
  }
  return g;
}

function makeDaruBackSeated(mode) {
  const g = shiftGrid(DARU_BACK, 0, 1);
  for (let y = 26; y <= 31; y++) for (let x = 8; x <= 24; x++) g[y][x] = '.';
  drawStr(g, 10, 26, 'KPPPKKKKPPPK');
  drawStr(g, 9,  27, 'KBBWPK..KPWBBK');
  drawStr(g, 9,  28, 'KBBBBK..KBBBBK');
  drawStr(g, 9,  29, 'KKKKKK..KKKKKK');
  if (mode === 'type_1') { setPx(g, 4, 20, 'K'); setPx(g, 5, 20, 'J'); }
  if (mode === 'type_2') { setPx(g, 27, 20, 'K'); setPx(g, 26, 20, 'J'); }
  return g;
}

const DARU_SIDE = parseGrid([
  '................................',
  '.........KKKKKKKKKKK............',
  '.......KKCCcccccCCWWK...........',
  '......KCCcCCCCCCCWWWWK..........',
  '......KCCCCCCCCCCCWWWK..........',
  '......KvvCCCCCCCCCvvvKKKK.......',
  '......KvvvvvvvvvvvvvvvvvK.......',
  '......KDRRRRRRRRRRRssK..........',
  '......KDRRRRRRRRRRsSSSK.........',
  '......KDRRRRRRRsSSKKKK..........',
  '......KDRRRRsRRsSKGgKK..........',
  '......KDRRRRsRRsSKgKKK..........',
  '.......KDRRRRRRsSSKKKK..........',
  '.......KDRRRRRsSSSSSSK..........',
  '........KKDRKKssssssK...........',
  '......KJJkJJJJKKtttK............',
  '.....KJkJJJJJJJkTTTK............',
  '....KJJJJJJJJJJkTTTTK...........',
  '....KJJJJJJJJJJkTTTTK...........',
  '....KJJJJjJJJJJkTTTTK...........',
  '....KJJJJjJJJJJkTTTTK...........',
  '....KJJJJjJJJSKKtttK............',
  '.....KJJJjJJJKKPPPPK............',
  '......KjjjjjKKPPPPPK............',
  '.......KKKKKKppppppK............',
  '...........KPPPPPPK.............',
  '...........KppppppK.............',
  '............KPPPPK..............',
  '............KBBWWK..............',
  '............KBBBBK..............',
  '............KKKKKK..............',
  '................................',
]);

function makeDaruSideWalk(stepA) {
  const g = shiftGrid(DARU_SIDE, 0, -1);
  for (let y = 24; y <= 31; y++) for (let x = 8; x <= 24; x++) g[y][x] = '.';
  if (stepA) {
    drawStr(g, 11, 24, 'KPPPPPK');
    drawStr(g, 10, 25, 'KPPK.KPPK');
    drawStr(g, 9,  26, 'KBBWK.KPPK');
    drawStr(g, 9,  27, 'KBBBK.KBBWK');
    drawStr(g, 9,  28, 'KKKKK.KKKKK');
    drawStr(g, 19, 20, 'JSK');
  } else {
    drawStr(g, 11, 24, 'KPPPPPK');
    drawStr(g, 10, 25, 'KPPK.KPPK');
    drawStr(g, 10, 26, 'KPPK.KBBWK');
    drawStr(g, 10, 27, 'KBBWK.KBBBK');
    drawStr(g, 10, 28, 'KKKKK.KKKKK');
    drawStr(g, 13, 20, 'JSK');
  }
  return g;
}

function makeDaruSideSeated(mode) {
  const g = shiftGrid(DARU_SIDE, 0, 1);
  for (let y = 24; y <= 31; y++) for (let x = 8; x <= 25; x++) g[y][x] = '.';
  drawStr(g, 9,  24, 'KKKKKKPPPPPP');
  drawStr(g, 11, 25, 'KPPPPPPPK');
  drawStr(g, 16, 26, 'KBBWWK');
  drawStr(g, 16, 27, 'KBBBBK');
  drawStr(g, 16, 28, 'KKKKKK');
  if (mode === 'type_1' || mode === 'type_2') {
    const dy = mode === 'type_1' ? 0 : 1;
    drawStr(g, 18, 20 + dy, 'JJSSK');
    drawStr(g, 18, 21 + dy, 'jjKKK');
  }
  return g;
}

function makeDaruSideRead(alt) {
  const g = shiftGrid(DARU_SIDE, 0, alt ? 1 : 0);
  drawStr(g, 17, 19, 'KKKKK');
  drawStr(g, 17, 20, 'KNLNK');
  drawStr(g, 17, 21, 'KNLLK');
  drawStr(g, 17, 22, 'KKKKK');
  return g;
}

const DARU_FRONT_FRAMES = [
  makeDaruFrontWalk(true),
  DARU_FRONT,
  makeDaruFrontWalk(false),
  makeDaruFrontSeated('type_1'),
  makeDaruFrontSeated('type_2'),
  makeDaruFrontRead(false),
  makeDaruFrontRead(true),
  makeDaruFrontSeated('seat_idle'),
];
const DARU_BACK_FRAMES = [
  makeDaruBackWalk(true),
  DARU_BACK,
  makeDaruBackWalk(false),
  makeDaruBackSeated('type_1'),
  makeDaruBackSeated('type_2'),
  DARU_BACK,
  shiftGrid(DARU_BACK, 0, 1),
  makeDaruBackSeated('seat_idle'),
];
const DARU_SIDE_FRAMES = [
  makeDaruSideWalk(true),
  DARU_SIDE,
  makeDaruSideWalk(false),
  makeDaruSideSeated('type_1'),
  makeDaruSideSeated('type_2'),
  makeDaruSideRead(false),
  makeDaruSideRead(true),
  makeDaruSideSeated('seat_idle'),
];

buildSheet(
  DARU_FRONT_FRAMES,
  DARU_BACK_FRAMES,
  DARU_SIDE_FRAMES,
  DARU_PAL,
  path.join(CHAR_DIR, 'daru_sheet.png'),
);

// ============================================================================
// CHARACTER 3: STEINS;GATE 0 "BLACK OKABE" (Beta Worldline 1.130205)
// Mourning black blazer over black turtleneck, dark trousers, somber look,
// glowing crimson-amber Amadeus smartphone in call/read frames!
// ============================================================================
const OKABE_ZERO_PAL = {
  ...OKABE_PAL,
  'H': [0x3d, 0x36, 0x3b, 255], // slightly cooler/muted dark hair highlight
  'R': [0x22, 0x1d, 0x22, 255], // darker somber hair base
  'D': [0x12, 0x0f, 0x13, 255], // deep shadow
  'W': [0x2b, 0x2e, 0x38, 255], // sleek black blazer base (replaces white lab coat!)
  'w': [0x1e, 0x20, 0x29, 255], // blazer mid shadow
  'd': [0x12, 0x13, 0x1a, 255], // deep blazer hem
  'T': [0x1d, 0x1f, 0x26, 255], // black turtleneck
  't': [0x12, 0x13, 0x19, 255], // turtleneck shadow
  'P': [0x25, 0x27, 0x30, 255], // black dress slacks
  'p': [0x16, 0x17, 0x1f, 255], // slacks shadow
  'B': [0x1e, 0x1c, 0x24, 255], // black dress shoes
  'b': [0x0f, 0x0e, 0x14, 255], // shoe shadow
  'F': [0x22, 0x24, 0x2e, 255], // Amadeus smartphone shell
  'f': [0xff, 0x52, 0x52, 255], // glowing crimson Amadeus [Kurisu] screen!
};

buildSheet(
  OKABE_FRONT_FRAMES,
  OKABE_BACK_FRAMES,
  OKABE_SIDE_FRAMES,
  OKABE_ZERO_PAL,
  path.join(CHAR_DIR, 'okabe_zero_sheet.png'),
);

