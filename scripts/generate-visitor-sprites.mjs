// C:\Users\lamng\claude-agent-office\scripts\generate-visitor-sprites.mjs
// JavaScript (ESM) / generate-visitor-sprites.mjs / Node.js / x64 / Windows / claude-agent-office
// Generates 256x96 (8 cols x 3 rows @ 32x32) cel-shaded chibi sprite sheets for visiting
// Steins;Gate Lab Members: Mayuri Shiina (002), Suzuha Amane (008), Faris NyanNyan (007),
// and Luka Urushibara (006) — with crisp separated arms, hands, walk swings & action poses.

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

function parseGrid(rows) {
  if (rows.length !== FRAME_H) throw new Error(`Expected ${FRAME_H} rows, got ${rows.length}`);
  return rows.map((r, y) => {
    if (r.length !== FRAME_W) throw new Error(`Row ${y} len ${r.length} != ${FRAME_W}: "${r}"`);
    return r.split('');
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

function makeFrontWalk(base, leftUp, legCh, shoeCh, shoeShade, armRow = 20, rightX = 20) {
  const g = shiftGrid(base, 0, -1);
  for (let y = 26; y <= 31; y++) for (let x = 10; x <= 22; x++) g[y][x] = '.';
  if (leftUp) {
    drawStr(g, 11, 26, `K${shoeCh}K.${legCh}K`);
    drawStr(g, 11, 27, `K${shoeShade}K.K${shoeCh}K`);
    drawStr(g, 11, 28, `KKK.KKK`);
    drawStr(g, 6, armRow, 'KSSK');
  } else {
    drawStr(g, 11, 26, `K${legCh}.K${shoeCh}K`);
    drawStr(g, 11, 27, `K${shoeCh}K.K${shoeShade}K`);
    drawStr(g, 11, 28, `KKK.KKK`);
    drawStr(g, rightX, armRow, 'KSSK');
  }
  return g;
}

function makeFrontSeated(base, shoeCh, shoeShade) {
  const g = shiftGrid(base, 0, 1);
  for (let y = 27; y <= 31; y++) for (let x = 10; x <= 22; x++) g[y][x] = '.';
  drawStr(g, 11, 27, `K${shoeCh}K.K${shoeCh}K`);
  drawStr(g, 11, 28, `K${shoeShade}K.K${shoeShade}K`);
  drawStr(g, 11, 29, `KKK.KKK`);
  return g;
}

function makeBackWalk(base, leftUp, legCh, shoeCh) {
  const g = shiftGrid(base, 0, -1);
  for (let y = 26; y <= 31; y++) for (let x = 10; x <= 22; x++) g[y][x] = '.';
  if (leftUp) {
    drawStr(g, 11, 26, `K${shoeCh}K.${legCh}K`);
    drawStr(g, 11, 27, `KKK.K${shoeCh}K`);
    drawStr(g, 15, 28, `KKK`);
  } else {
    drawStr(g, 11, 26, `K${legCh}.K${shoeCh}K`);
    drawStr(g, 11, 27, `K${shoeCh}K.KKK`);
    drawStr(g, 11, 28, `KKK`);
  }
  return g;
}

function makeSideWalk(base, stepA, legCh, shoeCh, shoeShade, sleeveCh, armY = 18) {
  const g = shiftGrid(base, 0, -1);
  for (let y = 25; y <= 31; y++) for (let x = 9; x <= 22; x++) g[y][x] = '.';
  if (stepA) {
    drawStr(g, 11, 25, `K${legCh}K.K${legCh}K`);
    drawStr(g, 10, 26, `K${shoeCh}K..K${legCh}K`);
    drawStr(g, 10, 27, `K${shoeShade}K..K${shoeCh}K`);
    drawStr(g, 10, 28, `KKK..KKK`);
    // Arm swings forward with clear skin hand!
    drawStr(g, 15, armY, `K${sleeveCh}${sleeveCh}K`);
    drawStr(g, 16, armY + 1, 'KSSK');
    drawStr(g, 16, armY + 2, 'KKKK');
  } else {
    drawStr(g, 11, 25, `K${legCh}K.K${legCh}K`);
    drawStr(g, 11, 26, `K${legCh}K.K${shoeCh}K`);
    drawStr(g, 11, 27, `K${shoeCh}K.K${shoeShade}K`);
    drawStr(g, 11, 28, `KKK.KKK`);
    // Arm swings back!
    drawStr(g, 9, armY, `K${sleeveCh}${sleeveCh}K`);
    drawStr(g, 9, armY + 1, 'KSSK');
    drawStr(g, 9, armY + 2, 'KKKK');
  }
  return g;
}

function makeSideSeated(base, shoeCh, shoeShade) {
  const g = shiftGrid(base, 0, 1);
  for (let y = 26; y <= 31; y++) for (let x = 10; x <= 22; x++) g[y][x] = '.';
  drawStr(g, 14, 26, `K${shoeCh}${shoeCh}K`);
  drawStr(g, 14, 27, `K${shoeShade}${shoeShade}K`);
  drawStr(g, 14, 28, `KKKK`);
  return g;
}

// ============================================================================
// 1. MAYURI SHIINA ("Mayushii", Lab Member 002)
// Sky-blue sunhat/beret, dark blue-black bob, baby-blue dress with clearly
// outlined puffy short sleeves + bare arms & hands, holding Juicy Karaage #1!
// ============================================================================
const MAYURI_PAL = {
  '.': [0x00, 0x00, 0x00, 0],
  'K': [0x14, 0x10, 0x1e, 255],
  'C': [0x9e, 0xe0, 0xff, 255],
  'c': [0x6e, 0xbe, 0xf2, 255],
  'u': [0x45, 0x8e, 0xc7, 255],
  'H': [0x48, 0x52, 0x73, 255],
  'R': [0x24, 0x29, 0x42, 255],
  'D': [0x16, 0x1a, 0x2e, 255],
  'S': [0xff, 0xe7, 0xca, 255],
  's': [0xf0, 0xc2, 0x9e, 255],
  'P': [0xff, 0xa8, 0xb8, 255],
  'E': [0x3d, 0x8d, 0xe0, 255],
  'e': [0xa6, 0xe0, 0xff, 255],
  'W': [0xfc, 0xfd, 0xff, 255],
  'w': [0xd9, 0xe4, 0xf2, 255],
  'A': [0x8c, 0xd4, 0xff, 255],
  'a': [0x60, 0xb2, 0xe8, 255],
  'd': [0x3f, 0x85, 0xbe, 255],
  'N': [0x28, 0x4b, 0x82, 255],
  'B': [0x6b, 0x42, 0x2c, 255],
  'b': [0x42, 0x25, 0x17, 255],
  'G': [0xf5, 0xb8, 0x48, 255],
  'g': [0xc9, 0x7e, 0x22, 255],
};

const MAYURI_FRONT = parseGrid([
  '................................',
  '..........KKKKKKKKKK............',
  '........KKCCccCCccCCKK..........',
  '.......KCccCCCCCCCCccCK.........',
  '......KcuuccccccccccuucK........',
  '......KuuWWWWWWWWWWWWuuK........',
  '.......KKRRHHRRRRHHHRKK.........',
  '.......KDRRRRRRRRRRRRDK.........',
  '.......KDRRHRRRRRRHRRDK.........',
  '.......KDRRsSRRRRSsRRDK.........',
  '.......KDRsKKSSSSKKsRDK.........',
  '.......KDRsEeSSSSeEsRDK.........',
  '.......KDRsPSSSSSSPsRDK.........',
  '........KDRSSSSSSSSRDK..........',
  '........KKDssSSSSssDKK..........',
  '........KKWWKKNNKKWWKK..........',
  '.......KAAKWWKNNKWWKAAK.........',
  '......KAAaKAAWWWWAAKaAAK........',
  '......KaaAKAAaAAaAAKAaaK........',
  '......KSSSKAAaAAaAAKSSSK........',
  '......KsSSKAAaAAaAAKSSsK........',
  '.......KKK.KAaAAaAK.KKK.........',
  '........KAAaAAaaAAaAAK..........',
  '.......KAAdAAdAAdAAdAAK.........',
  '.......KddddddddddddddK.........',
  '........KKKKWWWWWWKKKK..........',
  '............KW..WK..............',
  '............KW..WK..............',
  '...........KBK..KBK.............',
  '...........KbK..KbK.............',
  '...........KKK..KKK.............',
  '................................',
]);

function makeMayuriFrontKaraage(alt) {
  const g = shiftGrid(MAYURI_FRONT, 0, 0);
  const dy = alt ? -1 : 0;
  // Clear right hanging arm and raise it up holding golden Juicy Karaage #1!
  for (let y = 17; y <= 21; y++) for (let x = 20; x <= 25; x++) g[y][x] = '.';
  drawStr(g, 20, 12 + dy, 'KGGK');
  drawStr(g, 20, 13 + dy, 'KGgK');
  drawStr(g, 20, 14 + dy, 'KSSK');
  drawStr(g, 20, 15 + dy, 'KSsK');
  drawStr(g, 19, 16 + dy, 'KAAK');
  drawStr(g, 19, 17 + dy, 'KaaK');
  return g;
}

const MAYURI_BACK = parseGrid([
  '................................',
  '..........KKKKKKKKKK............',
  '........KKCCccCCccCCKK..........',
  '.......KCccCCCCCCCCccCK.........',
  '......KcuuccccccccccuucK........',
  '......KuuWWWWWWWWWWWWuuK........',
  '.......KKRRHHRRRRHHHRKK.........',
  '.......KDRRRRRRRRRRRRDK.........',
  '.......KDRRRHRRRRHRRRDK.........',
  '.......KDRRRRRRRRRRRRDK.........',
  '.......KDRRRRRRRRRRRRDK.........',
  '.......KDRRRDRRRRDRRRDK.........',
  '.......KDRRRRRRRRRRRRDK.........',
  '........KDDDDDDDDDDDDK..........',
  '.........KKKKKKKKKKKK...........',
  '........KKWWWWWWWWWWKK..........',
  '.......KAAKWWWWWWWWKAAK.........',
  '......KAAaKAAaaAAaaKaAAK........',
  '......KaaAKAAaAAaAAKAaaK........',
  '......KSSSKAAaAAaAAKSSSK........',
  '......KsSSKAAaAAaAAKSSsK........',
  '.......KKK.KAaAAaAK.KKK.........',
  '........KAAaAAaaAAaAAK..........',
  '.......KAAdAAdAAdAAdAAK.........',
  '.......KddddddddddddddK.........',
  '........KKKKWWWWWWKKKK..........',
  '............KW..WK..............',
  '............KW..WK..............',
  '...........KBK..KBK.............',
  '...........KbK..KbK.............',
  '...........KKK..KKK.............',
  '................................',
]);

const MAYURI_SIDE = parseGrid([
  '................................',
  '..........KKKKKKKKK.............',
  '........KKCCccCCccCK............',
  '.......KCccCCCCCCCCcK...........',
  '......KcuuccccccccccuK..........',
  '......KuuWWWWWWWWWWuuK..........',
  '.......KKRRHHRRRRRRKK...........',
  '.......KDRRRRRRRRRRK............',
  '.......KDRRRRRRRDRRK............',
  '.......KDRRRRRDRssK.............',
  '.......KDRRRRRsKKSK.............',
  '.......KDRRRRRsEeSK.............',
  '.......KDRRRRRsPSSK.............',
  '........KDRRRRsSSSK.............',
  '........KKDRRKsssK..............',
  '.........KWWKKNNKK..............',
  '........KAAKAAKWWAK.............',
  '.......KAAaKAAKAAaK.............',
  '.......KaaAKSSKAAaK.............',
  '.......KAAaKSSKAAaK.............',
  '.......KAAaKssKAAaK.............',
  '........KAAaKKAAaaK.............',
  '.......KAAaAAaAAaAK.............',
  '.......KAAdAAdAAdAK.............',
  '.......KddddddddddK.............',
  '........KKKWWWWKKK..............',
  '............KWWK................',
  '............KWWK................',
  '............KBBK................',
  '............KbbK................',
  '............KKKK................',
  '................................',
]);

function makeMayuriSideKaraage(alt) {
  const g = shiftGrid(MAYURI_SIDE, 0, 0);
  const dy = alt ? -1 : 0;
  drawStr(g, 18, 13 + dy, 'KGGK');
  drawStr(g, 18, 14 + dy, 'KGgK');
  drawStr(g, 17, 15 + dy, 'KSSK');
  drawStr(g, 15, 16 + dy, 'KAAK');
  drawStr(g, 15, 17 + dy, 'KaaK');
  return g;
}

buildSheet(
  [
    makeFrontWalk(MAYURI_FRONT, true, 'W', 'B', 'b', 19),
    MAYURI_FRONT,
    makeFrontWalk(MAYURI_FRONT, false, 'W', 'B', 'b', 19),
    makeMayuriFrontKaraage(false),
    makeMayuriFrontKaraage(true),
    makeMayuriFrontKaraage(false),
    makeMayuriFrontKaraage(true),
    makeFrontSeated(MAYURI_FRONT, 'B', 'b'),
  ],
  [
    makeBackWalk(MAYURI_BACK, true, 'W', 'B'),
    MAYURI_BACK,
    makeBackWalk(MAYURI_BACK, false, 'W', 'B'),
    MAYURI_BACK,
    shiftGrid(MAYURI_BACK, 0, 1),
    MAYURI_BACK,
    shiftGrid(MAYURI_BACK, 0, 1),
    makeFrontSeated(MAYURI_BACK, 'B', 'b'),
  ],
  [
    makeSideWalk(MAYURI_SIDE, true, 'W', 'B', 'b', 'A', 18),
    MAYURI_SIDE,
    makeSideWalk(MAYURI_SIDE, false, 'W', 'B', 'b', 'A', 18),
    makeMayuriSideKaraage(false),
    makeMayuriSideKaraage(true),
    makeMayuriSideKaraage(false),
    makeMayuriSideKaraage(true),
    makeSideSeated(MAYURI_SIDE, 'B', 'b'),
  ],
  MAYURI_PAL,
  path.join(CHAR_DIR, 'mayuri_sheet.png'),
);

// ============================================================================
// 2. SUZUHA AMANE ("Part-Time Warrior", Lab Member 008)
// Chestnut twin-braids, cream cropped jacket with clearly separated sleeves
// & sporty skin hands, olive shorts, charcoal tights & boots!
// ============================================================================
const SUZUHA_PAL = {
  '.': [0x00, 0x00, 0x00, 0],
  'K': [0x14, 0x10, 0x1e, 255],
  'H': [0x9e, 0x6a, 0x47, 255],
  'R': [0x6e, 0x44, 0x2c, 255],
  'D': [0x47, 0x29, 0x1a, 255],
  'S': [0xff, 0xdf, 0xbd, 255],
  's': [0xe3, 0xb2, 0x88, 255],
  'E': [0x3d, 0x85, 0xd6, 255],
  'e': [0xa8, 0xe2, 0xff, 255],
  'W': [0xf5, 0xf2, 0xe8, 255],
  'w': [0xd6, 0xcf, 0xbf, 255],
  'O': [0xe0, 0x7b, 0x39, 255],
  'T': [0x4d, 0x61, 0x42, 255],
  't': [0x35, 0x45, 0x2d, 255],
  'L': [0x2b, 0x2c, 0x3b, 255],
  'l': [0x1b, 0x1c, 0x29, 255],
  'B': [0x59, 0x3b, 0x28, 255],
  'b': [0x38, 0x22, 0x15, 255],
};

const SUZUHA_FRONT = parseGrid([
  '................................',
  '...........KKKKKKKK.............',
  '.........KKRRHHRRRRKK...........',
  '........KRHHRRRRRRHHK...........',
  '.......KDRRRRRRRRRRRDK..........',
  '.......KDRRHRRRRRRHRDK..........',
  '.......KDRRRRRRRRRRRDK..........',
  '.......KDRRsSRRRRSsRDK..........',
  '.......KDRsKKSSSSKKsDK..........',
  '.......KDRsEeSSSSeEsDK..........',
  '.......KDRsSSSSSSSSsDK..........',
  '........KDRSSSSSSSSDK...........',
  '........KDRKssSSssKDK...........',
  '.......KKWKKOOOOOOKWKK..........',
  '......KWWKDRKTTTTKDRKWWK........',
  '......KWwKDRKTTTTKDRKwWK........',
  '......KWwKDKWTTTTWKDKwWK........',
  '......KWWKKWWttttWWKKWWK........',
  '......KSSK.KTTTTTTK.KSSK........',
  '......KsSK.KTTTTTTK.KSsK........',
  '.......KK..KTTTTTTK..KK.........',
  '..........KTTtTTTtTTK...........',
  '..........KTTtKtKtTTK...........',
  '..........KtttK.KtttK...........',
  '...........KLK...KLK............',
  '...........KlK...KlK............',
  '...........KLK...KLK............',
  '...........KBK...KBK............',
  '...........KbK...KbK............',
  '...........KKK...KKK............',
  '................................',
  '................................',
]);

function makeSuzuhaFrontSalute(alt) {
  const g = shiftGrid(SUZUHA_FRONT, 0, 0);
  const dy = alt ? -1 : 0;
  // Clear right hanging arm and raise right hand in Part-Time Warrior salute!
  for (let y = 14; y <= 20; y++) for (let x = 20; x <= 25; x++) g[y][x] = '.';
  drawStr(g, 20, 11 + dy, 'KSSK');
  drawStr(g, 20, 12 + dy, 'KSsK');
  drawStr(g, 19, 13 + dy, 'KWWK');
  drawStr(g, 19, 14 + dy, 'KWwK');
  drawStr(g, 19, 15 + dy, 'KWWK');
  return g;
}

const SUZUHA_BACK = parseGrid([
  '................................',
  '...........KKKKKKKK.............',
  '.........KKRRHHRRRRKK...........',
  '........KRHHRRRRRRHHK...........',
  '.......KDRRRRRRRRRRRDK..........',
  '.......KDRRRHRRRRHRRDK..........',
  '.......KDRRRRRRRRRRRDK..........',
  '.......KDRRRRRRRRRRRDK..........',
  '.......KDRRRDRRRRDRRDK..........',
  '.......KDRRRRRRRRRRRDK..........',
  '.......KDRRRRRRRRRRRDK..........',
  '........KDDDDDDDDDDDK...........',
  '........KDRKssssssKDK...........',
  '.......KKWKKWWWWWWKWKK..........',
  '......KWWKDRWOOOOOWDRKWWK.......',
  '......KWwKDRWWWWWWWDRKwWK.......',
  '......KWwKDKWWwwwWWKDKwWK.......',
  '......KWWKKWWwwwwWWKKWWK........',
  '......KSSK.KTTTTTTK.KSSK........',
  '......KsSK.KTTTTTTK.KSsK........',
  '.......KK..KTTTTTTK..KK.........',
  '..........KTTtTTTtTTK...........',
  '..........KTTtKtKtTTK...........',
  '..........KtttK.KtttK...........',
  '...........KLK...KLK............',
  '...........KlK...KlK............',
  '...........KLK...KLK............',
  '...........KBK...KBK............',
  '...........KbK...KbK............',
  '...........KKK...KKK............',
  '................................',
  '................................',
]);

const SUZUHA_SIDE = parseGrid([
  '................................',
  '...........KKKKKKK..............',
  '.........KKRRHHRRRKK............',
  '........KRHHRRRRRRRK............',
  '.......KDRRRRRRRRRRK............',
  '.......KDRRRRRRRRDRK............',
  '.......KDRRRRRRRssK.............',
  '.......KDRRRRRRsKKSK............',
  '.......KDRRRRRRsEeSK............',
  '.......KDRRRRRRsSSSK............',
  '........KDRRRRRsSSSK............',
  '........KKDRRRKsssK.............',
  '.........KWWKKOOOK..............',
  '........KWWKWWKTTK..............',
  '........KWwKWWKTTK..............',
  '........KWwKWWKTTK..............',
  '........KWWKSSKttK..............',
  '........KwwKSSKTTK..............',
  '.........KKKsSKTTK..............',
  '..........KKKTTTTK..............',
  '..........KTTtTTtK..............',
  '..........KtttTTtK..............',
  '...........KKLLLK...............',
  '............KLLK................',
  '............KllK................',
  '............KLLK................',
  '............KBBK................',
  '............KbbK................',
  '............KKKK................',
  '................................',
  '................................',
  '................................',
]);

function makeSuzuhaSideSalute(alt) {
  const g = shiftGrid(SUZUHA_SIDE, 0, 0);
  const dy = alt ? -1 : 0;
  drawStr(g, 17, 13 + dy, 'KSSK');
  drawStr(g, 15, 14 + dy, 'KWWK');
  drawStr(g, 14, 15 + dy, 'KWwK');
  return g;
}

buildSheet(
  [
    makeFrontWalk(SUZUHA_FRONT, true, 'L', 'B', 'b', 18),
    SUZUHA_FRONT,
    makeFrontWalk(SUZUHA_FRONT, false, 'L', 'B', 'b', 18),
    makeSuzuhaFrontSalute(false),
    makeSuzuhaFrontSalute(true),
    makeSuzuhaFrontSalute(false),
    makeSuzuhaFrontSalute(true),
    makeFrontSeated(SUZUHA_FRONT, 'B', 'b'),
  ],
  [
    makeBackWalk(SUZUHA_BACK, true, 'L', 'B'),
    SUZUHA_BACK,
    makeBackWalk(SUZUHA_BACK, false, 'L', 'B'),
    SUZUHA_BACK,
    shiftGrid(SUZUHA_BACK, 0, 1),
    SUZUHA_BACK,
    shiftGrid(SUZUHA_BACK, 0, 1),
    makeFrontSeated(SUZUHA_BACK, 'B', 'b'),
  ],
  [
    makeSideWalk(SUZUHA_SIDE, true, 'L', 'B', 'b', 'W', 16),
    SUZUHA_SIDE,
    makeSideWalk(SUZUHA_SIDE, false, 'L', 'B', 'b', 'W', 16),
    makeSuzuhaSideSalute(false),
    makeSuzuhaSideSalute(true),
    makeSuzuhaSideSalute(false),
    makeSuzuhaSideSalute(true),
    makeSideSeated(SUZUHA_SIDE, 'B', 'b'),
  ],
  SUZUHA_PAL,
  path.join(CHAR_DIR, 'suzuha_sheet.png'),
);

// ============================================================================
// 3. FARIS NYANNYAN (Lab Member 007)
// Pink twin-tails, cat ears, May Queen+Nyan² maid dress with crisp puffed
// black/white maid sleeves + visible arms & cat-paw "nyan-nyan!" pose!
// ============================================================================
const FARIS_PAL = {
  '.': [0x00, 0x00, 0x00, 0],
  'K': [0x14, 0x10, 0x1e, 255],
  'H': [0xff, 0xb8, 0xd9, 255],
  'R': [0xf2, 0x79, 0xb5, 255],
  'D': [0xc7, 0x48, 0x89, 255],
  'C': [0x2a, 0x24, 0x36, 255],
  'c': [0x45, 0x3b, 0x57, 255],
  'S': [0xff, 0xe8, 0xd0, 255],
  's': [0xeb, 0xbd, 0x9b, 255],
  'E': [0xd9, 0x8d, 0x2b, 255],
  'e': [0xff, 0xe3, 0x8c, 255],
  'W': [0xfc, 0xfb, 0xff, 255],
  'w': [0xdc, 0xd6, 0xeb, 255],
  'P': [0xff, 0x5c, 0xa8, 255],
  'B': [0x24, 0x1d, 0x2e, 255],
  'b': [0x12, 0x0d, 0x1a, 255],
};

const FARIS_FRONT = parseGrid([
  '................................',
  '........KK........KK............',
  '.......KCKK......KKCK...........',
  '.......KCPKKKKKKKPKCK...........',
  '........KRRHHRRRHHRK............',
  '.......KDRRRRRRRRRRDK...........',
  '......KDRRHRRRRRRHRRDK..........',
  '......KDRRsSRRRRSsRRDK..........',
  '......KDRsKKSSSSKKsRDK..........',
  '......KDRsEeSSSSeEsRDK..........',
  '......KDRsSSSSSSSSsRDK..........',
  '.....KDRR.KSSSSSSK.RRDK.........',
  '.....KDRK.KssSSssK.KRDK.........',
  '.....KDRKKKWWPPWWKKKRDK.........',
  '.....KDKCCKCCWWCCKCCKDK.........',
  '......KKWCKCWWWWCKCWKK..........',
  '......KSSSKCWWWWCKSSSK..........',
  '......KsSSKCWWWWCKSSsK..........',
  '.......KKK.KWWWWK.KKK...........',
  '........KCCcWWWWcCCK............',
  '.......KCCcWWWWWWcCCK...........',
  '.......KCCWWWWWWWWCCK...........',
  '.......KWWWWWWWWWWWWK...........',
  '........KKKKKKKKKKKK............',
  '............KW..WK..............',
  '............KW..WK..............',
  '............KW..WK..............',
  '...........KBK..KBK.............',
  '...........KbK..KbK.............',
  '...........KKK..KKK.............',
  '................................',
  '................................',
]);

function makeFarisFrontNyan(alt) {
  const g = shiftGrid(FARIS_FRONT, 0, 0);
  const dy = alt ? -1 : 0;
  // Clear lower arms and raise both hands into cute cat-paw "Nyan-nyan!" pose!
  for (let y = 16; y <= 18; y++) {
    for (let x = 6; x <= 10; x++) g[y][x] = '.';
    for (let x = 18; x <= 23; x++) g[y][x] = '.';
  }
  drawStr(g, 7, 13 + dy, 'KSSK');
  drawStr(g, 8, 14 + dy, 'KCK');
  drawStr(g, 19, 13 + dy, 'KSSK');
  drawStr(g, 19, 14 + dy, 'KCK');
  return g;
}

const FARIS_BACK = parseGrid([
  '................................',
  '........KK........KK............',
  '.......KCKK......KKCK...........',
  '.......KCCKKKKKKKCCCK...........',
  '........KRRHHRRRHHRK............',
  '.......KDRRRRRRRRRRDK...........',
  '......KDRRRHRRRRHRRRDK..........',
  '......KDRRRRRRRRRRRRDK..........',
  '......KDRRRRRRRRRRRRDK..........',
  '......KDRRRDRRRRDRRRDK..........',
  '......KDRRRRRRRRRRRRDK..........',
  '.....KDRRKDDDDDDDDKRRDK.........',
  '.....KDRK.KKKKKKKK.KRDK.........',
  '.....KDRKKKCCCCCCKKKRDK.........',
  '.....KDKCCKCCWWCCKCCKDK.........',
  '......KKWCKCWPPWCKCWKK..........',
  '......KSSSKCWPPWCKSSSK..........',
  '......KsSSKCWWWWCKSSsK..........',
  '.......KKK.KWWWWK.KKK...........',
  '........KCCcCCCCcCCK............',
  '.......KCCcCCCCCCcCCK...........',
  '.......KCCCCCCCCCCCCK...........',
  '.......KWWWWWWWWWWWWK...........',
  '........KKKKKKKKKKKK............',
  '............KW..WK..............',
  '............KW..WK..............',
  '............KW..WK..............',
  '...........KBK..KBK.............',
  '...........KbK..KbK.............',
  '...........KKK..KKK.............',
  '................................',
  '................................',
]);

const FARIS_SIDE = parseGrid([
  '................................',
  '..........KK..KK................',
  '.........KCKKKPCK...............',
  '.........KCCKKCCK...............',
  '........KRRHHRRRRK..............',
  '.......KDRRRRRRRRRK.............',
  '......KDRRRRRRRRDRK.............',
  '......KDRRRRRRRssK..............',
  '......KDRRRRRRsKKSK.............',
  '......KDRRRRRRsEeSK.............',
  '.....KDRRRRRRRsSSSK.............',
  '.....KDRR.KDRRsSSSK.............',
  '.....KDRK..KKKsssK..............',
  '.....KDK...KWWPPKK..............',
  '......K...KCKCCWCK..............',
  '..........KCKWWCCK..............',
  '..........KSKSSWCK..............',
  '..........KCKsSWCK..............',
  '.........KCCcKKWCCK.............',
  '........KCCcWWWWcCCK............',
  '........KCCWWWWWWCCK............',
  '........KWWWWWWWWWWK............',
  '.........KKKKKKKKKK.............',
  '............KWWK................',
  '............KWWK................',
  '............KWWK................',
  '............KBBK................',
  '............KbbK................',
  '............KKKK................',
  '................................',
  '................................',
  '................................',
]);

function makeFarisSideNyan(alt) {
  const g = shiftGrid(FARIS_SIDE, 0, 0);
  const dy = alt ? -1 : 0;
  drawStr(g, 17, 13 + dy, 'KSSK');
  drawStr(g, 16, 14 + dy, 'KCCK');
  return g;
}

buildSheet(
  [
    makeFrontWalk(FARIS_FRONT, true, 'W', 'B', 'b', 16, 18),
    FARIS_FRONT,
    makeFrontWalk(FARIS_FRONT, false, 'W', 'B', 'b', 16, 18),
    makeFarisFrontNyan(false),
    makeFarisFrontNyan(true),
    makeFarisFrontNyan(false),
    makeFarisFrontNyan(true),
    makeFrontSeated(FARIS_FRONT, 'B', 'b'),
  ],
  [
    makeBackWalk(FARIS_BACK, true, 'W', 'B'),
    FARIS_BACK,
    makeBackWalk(FARIS_BACK, false, 'W', 'B'),
    FARIS_BACK,
    shiftGrid(FARIS_BACK, 0, 1),
    FARIS_BACK,
    shiftGrid(FARIS_BACK, 0, 1),
    makeFrontSeated(FARIS_BACK, 'B', 'b'),
  ],
  [
    makeSideWalk(FARIS_SIDE, true, 'W', 'B', 'b', 'C', 15),
    FARIS_SIDE,
    makeSideWalk(FARIS_SIDE, false, 'W', 'B', 'b', 'C', 15),
    makeFarisSideNyan(false),
    makeFarisSideNyan(true),
    makeFarisSideNyan(false),
    makeFarisSideNyan(true),
    makeSideSeated(FARIS_SIDE, 'B', 'b'),
  ],
  FARIS_PAL,
  path.join(CHAR_DIR, 'faris_sheet.png'),
);

// ============================================================================
// 4. LUKA URUSHIBARA ("Lukako", Lab Member 006)
// Sleek jet-black hair, Yanabayashi Shrine white kosode with wide clearly
// outlined kimono sleeves + visible hands, scarlet miko hakama!
// ============================================================================
const LUKA_PAL = {
  '.': [0x00, 0x00, 0x00, 0],
  'K': [0x14, 0x10, 0x1e, 255],
  'H': [0x4c, 0x49, 0x69, 255],
  'R': [0x22, 0x20, 0x33, 255],
  'D': [0x12, 0x10, 0x1c, 255],
  'S': [0xff, 0xe9, 0xd4, 255],
  's': [0xe8, 0xbe, 0x9e, 255],
  'E': [0x3b, 0x33, 0x52, 255],
  'e': [0xa6, 0xa2, 0xc7, 255],
  'W': [0xfc, 0xfb, 0xff, 255],
  'w': [0xd9, 0xd8, 0xe8, 255],
  'M': [0xe0, 0x36, 0x36, 255],
  'm': [0xb0, 0x20, 0x24, 255],
  'd': [0x7d, 0x14, 0x18, 255],
  'B': [0xd4, 0x44, 0x44, 255],
  'b': [0x87, 0x5c, 0x38, 255],
  'T': [0x74, 0xc7, 0x79, 255], // green tea cup!
};

const LUKA_FRONT = parseGrid([
  '................................',
  '...........KKKKKKKK.............',
  '.........KKRRHHRRRRKK...........',
  '........KRRHHRRRRRHHRK..........',
  '.......KDRRRRRRRRRRRRDK.........',
  '.......KDRRHRRRRRRHRRDK.........',
  '.......KDRRRRRRRRRRRRDK.........',
  '.......KDRRsSRRRRSsRRDK.........',
  '.......KDRsKKSSSSKKsRDK.........',
  '.......KDRsEeSSSSeEsRDK.........',
  '.......KDRsSSSSSSSSsRDK.........',
  '.......KDRKSSSSSSSSKRDK.........',
  '.......KDRKssSSSSssKRDK.........',
  '.......KDRKWWMWWMWWKRDK.........',
  '......KKWKKWWWMMWWWKKWKK........',
  '.....KWWwKWWWWwwWWWWKwWWK.......',
  '.....KWwwKWWWWWWWWWWKwwWK.......',
  '.....KWWwKWWwwwwwwWWKwWWK.......',
  '.....KSSwKMMMMMMMMMMKwSSK.......',
  '.....KsSKKMMmMMmMMmMKKsSK.......',
  '......KK..KMMmMMmMMK..KK........',
  '........KMMmMMmMMmMMK...........',
  '.......KMMmMMmMMmMMmMK..........',
  '.......KMMmMMmMMmMMmMK..........',
  '.......KMMdMMdMMdMMdMK..........',
  '.......KdddddddddddddK..........',
  '........KKKKWWWWWWKKKK..........',
  '............KW..WK..............',
  '...........KBK..KBK.............',
  '...........KbK..KbK.............',
  '...........KKK..KKK.............',
  '................................',
]);

function makeLukaFrontTea(alt) {
  const g = shiftGrid(LUKA_FRONT, 0, 0);
  const dy = alt ? -1 : 0;
  // Holding out a warm green tea cup with both hands politely!
  drawStr(g, 11, 16 + dy, 'KSSKTTKSSK');
  drawStr(g, 11, 17 + dy, 'KsSKwwKSsK');
  drawStr(g, 12, 18 + dy, 'KKKKKKKK');
  return g;
}

const LUKA_BACK = parseGrid([
  '................................',
  '...........KKKKKKKK.............',
  '.........KKRRHHRRRRKK...........',
  '........KRRHHRRRRRHHRK..........',
  '.......KDRRRRRRRRRRRRDK.........',
  '.......KDRRRHRRRRHRRRDK.........',
  '.......KDRRRRRRRRRRRRDK.........',
  '.......KDRRRRRRRRRRRRDK.........',
  '.......KDRRRDRRRRDRRRDK.........',
  '.......KDRRRRRRRRRRRRDK.........',
  '.......KDRRRRRRRRRRRRDK.........',
  '.......KDRRDRRRRRDRRRDK.........',
  '.......KDDDDDDDDDDDDDDK.........',
  '.......KDRKWWWWWWWWKRDK.........',
  '......KKWKKWWWWWWWWKKWKK........',
  '.....KWWwKWWWWWWWWWWKwWWK.......',
  '.....KWwwKWWWWWWWWWWKwwWK.......',
  '.....KWWwKWWwwwwwwWWKwWWK.......',
  '.....KSSwKMMMMMMMMMMKwSSK.......',
  '.....KsSKKMMmMMmMMmMKKsSK.......',
  '......KK..KMMmMMmMMK..KK........',
  '........KMMmMMmMMmMMK...........',
  '.......KMMmMMmMMmMMmMK..........',
  '.......KMMmMMmMMmMMmMK..........',
  '.......KMMdMMdMMdMMdMK..........',
  '.......KdddddddddddddK..........',
  '........KKKKWWWWWWKKKK..........',
  '............KW..WK..............',
  '...........KBK..KBK.............',
  '...........KbK..KbK.............',
  '...........KKK..KKK.............',
  '................................',
]);

const LUKA_SIDE = parseGrid([
  '................................',
  '...........KKKKKKK..............',
  '.........KKRRHHRRRKK............',
  '........KRHHRRRRRRRK............',
  '.......KDRRRRRRRRRRK............',
  '.......KDRRRRRRRRDRK............',
  '.......KDRRRRRRRssK.............',
  '.......KDRRRRRRsKKSK............',
  '.......KDRRRRRRsEeSK............',
  '.......KDRRRRRRsSSSK............',
  '.......KDRRRRRRsSSSK............',
  '.......KDRRRRRKsssK.............',
  '.......KDRKKWWMWKK..............',
  '.......KDKWWKWWWWK..............',
  '........KWwWKWWWWK..............',
  '........KWwWKSSWWK..............',
  '........KwwWKSSwWK..............',
  '.........KKKMsSMMK..............',
  '.........KMMmKKmMK..............',
  '.........KMMmMMmMK..............',
  '........KMMmMMmMMMK.............',
  '........KMMmMMmMMMK.............',
  '........KMMdMMdMMMK.............',
  '........KdddddddddK.............',
  '.........KKKWWWKKK..............',
  '............KWWK................',
  '............KBBK................',
  '............KbbK................',
  '............KKKK................',
  '................................',
  '................................',
  '................................',
]);

function makeLukaSideTea(alt) {
  const g = shiftGrid(LUKA_SIDE, 0, 0);
  const dy = alt ? -1 : 0;
  drawStr(g, 17, 14 + dy, 'KTTK');
  drawStr(g, 16, 15 + dy, 'KSSK');
  drawStr(g, 14, 16 + dy, 'KWWK');
  return g;
}

buildSheet(
  [
    makeFrontWalk(LUKA_FRONT, true, 'W', 'B', 'b', 18),
    LUKA_FRONT,
    makeFrontWalk(LUKA_FRONT, false, 'W', 'B', 'b', 18),
    makeLukaFrontTea(false),
    makeLukaFrontTea(true),
    makeLukaFrontTea(false),
    makeLukaFrontTea(true),
    makeFrontSeated(LUKA_FRONT, 'B', 'b'),
  ],
  [
    makeBackWalk(LUKA_BACK, true, 'W', 'B'),
    LUKA_BACK,
    makeBackWalk(LUKA_BACK, false, 'W', 'B'),
    LUKA_BACK,
    shiftGrid(LUKA_BACK, 0, 1),
    LUKA_BACK,
    shiftGrid(LUKA_BACK, 0, 1),
    makeFrontSeated(LUKA_BACK, 'B', 'b'),
  ],
  [
    makeSideWalk(LUKA_SIDE, true, 'W', 'B', 'b', 'W', 15),
    LUKA_SIDE,
    makeSideWalk(LUKA_SIDE, false, 'W', 'B', 'b', 'W', 15),
    makeLukaSideTea(false),
    makeLukaSideTea(true),
    makeLukaSideTea(false),
    makeLukaSideTea(true),
    makeSideSeated(LUKA_SIDE, 'B', 'b'),
  ],
  LUKA_PAL,
  path.join(CHAR_DIR, 'luka_sheet.png'),
);
