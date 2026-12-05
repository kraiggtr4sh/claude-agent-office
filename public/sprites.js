// Hand-crafted Indie 2D Pixel Art Characters & Role-Themed Furniture Sprites
// All coordinates are snapped to integers for razor-sharp pixel art.

export const CHARACTER_STYLES = [
  {
    name: 'Opus',
    skin: '#f6c8a4', skinShade: '#d99e77',
    hair: '#2c1e2e', hairHi: '#4f3852',
    shirt: '#d96b43', shirtShade: '#a64829',
    pants: '#2c3652',
    accessory: 'glasses', accColor: '#ffdf80',
  },
  {
    name: 'Neon',
    skin: '#f2c19c', skinShade: '#d4966e',
    hair: '#3a225c', hairHi: '#6b3fa0',
    shirt: '#2ab7a9', shirtShade: '#1b857b',
    pants: '#222436',
    accessory: 'headphones', accColor: '#5ce1e6',
  },
  {
    name: 'Scout',
    skin: '#e0a980', skinShade: '#bd8057',
    hair: '#6e3222', hairHi: '#9e4c36',
    shirt: '#6ca34d', shirtShade: '#4a7533',
    pants: '#42362d',
    accessory: 'cap', accColor: '#e8b948',
  },
  {
    name: 'Ops',
    skin: '#f7d1b5', skinShade: '#d9a989',
    hair: '#b9c4d4', hairHi: '#e6edf7',
    shirt: '#4a556e', shirtShade: '#2e364a',
    pants: '#1e222e',
    accessory: 'beanie', accColor: '#ff9248',
  },
  {
    name: 'QA',
    skin: '#f5c7a9', skinShade: '#d99f7e',
    hair: '#1f2b4d', hairHi: '#3d528a',
    shirt: '#e05a84', shirtShade: '#ab375c',
    pants: '#2f2940',
    accessory: 'catears', accColor: '#ff9ec2',
  },
  {
    name: 'Mochi',
    skin: '#f8d3b8', skinShade: '#daa889',
    hair: '#d9a441', hairHi: '#f7d074',
    shirt: '#7a63d9', shirtShade: '#5440a8',
    pants: '#2b3247',
    accessory: 'glasses', accColor: '#ffffff',
  },
];

const OUT = '#171324';

function px(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

// ============================================================================
// CHARACTERS & OFFICE CAT
// ============================================================================

export function drawCharacter(ctx, cx, footY, opts) {
  const {
    styleIndex = 0,
    facing = 'down',
    walking = false,
    seated = false,
    typing = false,
    coffee = false,
    waving = false,
    selected = false,
    hovered = false,
    t = 0,
  } = opts;

  const st = CHARACTER_STYLES[styleIndex % CHARACTER_STYLES.length];
  const x = Math.round(cx - 8);
  const walkPhase = walking ? Math.floor(t * 9) % 4 : 0;
  const bob = walking ? (walkPhase % 2 === 1 ? -1 : 0) : (Math.sin(t * 3 + styleIndex) > 0.7 ? -1 : 0);
  const y = Math.round(footY - 21 + (seated ? 2 : bob));

  if (selected || hovered) {
    ctx.fillStyle = selected ? 'rgba(255, 190, 85, 0.35)' : 'rgba(92, 225, 230, 0.25)';
    ctx.fillRect(x - 1, footY - 3, 18, 5);
    ctx.fillStyle = selected ? '#ffbe55' : '#5ce1e6';
    ctx.fillRect(x, footY - 4, 16, 1);
    ctx.fillRect(x, footY + 2, 16, 1);
    ctx.fillRect(x - 1, footY - 3, 1, 5);
    ctx.fillRect(x + 16, footY - 3, 1, 5);
  }

  px(ctx, x + 2, footY - 2, 12, 3, 'rgba(10, 8, 18, 0.42)');

  // Legs
  if (!seated) {
    const leftStride = walking ? (walkPhase === 1 ? -1 : walkPhase === 3 ? 1 : 0) : 0;
    const rightStride = walking ? (walkPhase === 3 ? -1 : walkPhase === 1 ? 1 : 0) : 0;
    px(ctx, x + 4, y + 15 + leftStride, 3, 5, OUT);
    px(ctx, x + 9, y + 15 + rightStride, 3, 5, OUT);
    px(ctx, x + 5, y + 15 + leftStride, 2, 3, st.pants);
    px(ctx, x + 9, y + 15 + rightStride, 2, 3, st.pants);
    px(ctx, x + 4, y + 18 + leftStride, 3, 2, '#1f1c2b');
    px(ctx, x + 9, y + 18 + rightStride, 3, 2, '#1f1c2b');
    px(ctx, x + 5, y + 18 + leftStride, 1, 1, '#e6e1f0');
    px(ctx, x + 10, y + 18 + rightStride, 1, 1, '#e6e1f0');
  } else {
    px(ctx, x + 4, y + 15, 8, 3, st.pants);
  }

  // Torso
  px(ctx, x + 3, y + 9, 10, 7, OUT);
  px(ctx, x + 4, y + 10, 8, 5, st.shirt);
  px(ctx, x + 4, y + 14, 8, 1, st.shirtShade);
  if (facing !== 'up') px(ctx, x + 7, y + 10, 2, 1, '#f4efe6');

  // Arms
  const armSwing = walking ? (walkPhase === 1 ? 1 : walkPhase === 3 ? -1 : 0) : 0;
  const typeL = typing ? (Math.floor(t * 14) % 2 === 0 ? -1 : 0) : 0;
  const typeR = typing ? (Math.floor(t * 14) % 2 === 1 ? -1 : 0) : 0;

  if (waving) {
    const waveY = Math.floor(t * 8) % 2 === 0 ? -3 : -2;
    px(ctx, x + 1, y + 10, 3, 5, OUT);
    px(ctx, x + 2, y + 11, 2, 3, st.shirtShade);
    px(ctx, x + 12, y + 6 + waveY, 3, 6, OUT);
    px(ctx, x + 13, y + 7 + waveY, 1, 3, st.shirt);
    px(ctx, x + 13, y + 6 + waveY, 1, 2, st.skin);
  } else {
    px(ctx, x + 1, y + 10 + armSwing + typeL, 3, 5, OUT);
    px(ctx, x + 2, y + 11 + armSwing + typeL, 2, 3, st.shirtShade);
    px(ctx, x + 2, y + 13 + armSwing + typeL, 1, 1, st.skin);
    px(ctx, x + 12, y + 10 - armSwing + typeR, 3, 5, OUT);
    px(ctx, x + 12, y + 11 - armSwing + typeR, 2, 3, st.shirtShade);
    px(ctx, x + 13, y + 13 - armSwing + typeR, 1, 1, st.skin);
  }

  if (coffee && !walking) {
    px(ctx, x + 13, y + 11, 3, 3, '#f7f3eb');
    px(ctx, x + 14, y + 11, 1, 1, '#5c3824');
    if (Math.floor(t * 4) % 2 === 0) px(ctx, x + 14, y + 9, 1, 1, 'rgba(255,255,255,0.65)');
  }

  // Head & Hair
  px(ctx, x + 3, y + 1, 10, 9, OUT);
  px(ctx, x + 4, y + 2, 8, 7, st.skin);
  px(ctx, x + 4, y + 8, 8, 1, st.skinShade);
  px(ctx, x + 3, y + 0, 10, 4, OUT);
  px(ctx, x + 4, y + 1, 8, 3, st.hair);
  px(ctx, x + 5, y + 1, 4, 1, st.hairHi);

  if (facing === 'up') {
    px(ctx, x + 4, y + 2, 8, 6, st.hair);
    px(ctx, x + 5, y + 2, 5, 2, st.hairHi);
  } else {
    px(ctx, x + 4, y + 3, 1, 3, st.hair);
    px(ctx, x + 11, y + 3, 1, 3, st.hair);
    const blinking = Math.floor(t * 2 + styleIndex * 3) % 13 === 0 && (t % 0.5) < 0.12;
    const eyeShift = facing === 'left' ? -1 : facing === 'right' ? 1 : 0;
    if (!blinking) {
      px(ctx, x + 5 + eyeShift, y + 5, 2, 2, '#181425');
      px(ctx, x + 9 + eyeShift, y + 5, 2, 2, '#181425');
      px(ctx, x + 5 + eyeShift, y + 5, 1, 1, '#ffffff');
      px(ctx, x + 9 + eyeShift, y + 5, 1, 1, '#ffffff');
    } else {
      px(ctx, x + 5 + eyeShift, y + 6, 2, 1, '#181425');
      px(ctx, x + 9 + eyeShift, y + 6, 2, 1, '#181425');
    }
    px(ctx, x + 4 + eyeShift, y + 7, 1, 1, '#f29595');
    px(ctx, x + 11 + eyeShift, y + 7, 1, 1, '#f29595');
  }

  // Accessories
  if (st.accessory === 'glasses' && facing !== 'up') {
    const eyeShift = facing === 'left' ? -1 : facing === 'right' ? 1 : 0;
    px(ctx, x + 4 + eyeShift, y + 5, 3, 1, st.accColor);
    px(ctx, x + 9 + eyeShift, y + 5, 3, 1, st.accColor);
    px(ctx, x + 7 + eyeShift, y + 5, 2, 1, st.accColor);
  } else if (st.accessory === 'headphones') {
    px(ctx, x + 4, y + 0, 8, 1, st.accColor);
    px(ctx, x + 2, y + 3, 2, 4, st.accColor);
    px(ctx, x + 12, y + 3, 2, 4, st.accColor);
  } else if (st.accessory === 'cap') {
    px(ctx, x + 3, y + 0, 10, 2, st.accColor);
    px(ctx, x + 4, y + 2, 10, 1, st.accColor);
  } else if (st.accessory === 'beanie') {
    px(ctx, x + 4, y - 1, 8, 3, st.accColor);
    px(ctx, x + 7, y - 2, 2, 1, '#fff3db');
  } else if (st.accessory === 'catears') {
    px(ctx, x + 4, y - 1, 2, 2, st.accColor);
    px(ctx, x + 10, y - 1, 2, 2, st.accColor);
  }
}

export function drawOfficeCat(ctx, cx, cy, state, t) {
  const x = Math.round(cx - 6);
  const y = Math.round(cy - 5);
  px(ctx, x + 1, y + 6, 10, 3, 'rgba(10, 8, 18, 0.35)');

  if (state === 'sleep') {
    const breath = Math.sin(t * 2.2) > 0.3 ? 1 : 0;
    px(ctx, x + 1, y + 2 + breath, 10, 5 - breath, OUT);
    px(ctx, x + 2, y + 3 + breath, 8, 3 - breath, '#e88b43');
    px(ctx, x + 4, y + 3 + breath, 2, 2, '#c96828');
    px(ctx, x + 7, y + 3 + breath, 2, 2, '#c96828');
    px(ctx, x + 1, y + 1, 4, 4, '#f09c59');
    px(ctx, x + 1, y + 0, 1, 1, '#e88b43');
    px(ctx, x + 4, y + 0, 1, 1, '#e88b43');
    px(ctx, x + 2, y + 3, 2, 1, '#181425');
    px(ctx, x + 10, y + 4, 2, 2, '#f09c59');
  } else {
    const step = Math.floor(t * 7) % 2;
    px(ctx, x + 2, y + 2, 8, 4, OUT);
    px(ctx, x + 3, y + 3, 6, 2, '#e88b43');
    px(ctx, x + 5, y + 3, 1, 2, '#c96828');
    px(ctx, x + 8, y + 0, 4, 4, '#f09c59');
    px(ctx, x + 8, y - 1, 1, 1, '#e88b43');
    px(ctx, x + 11, y - 1, 1, 1, '#e88b43');
    px(ctx, x + 10, y + 2, 1, 1, '#181425');
    px(ctx, x + 1, y + 1 + step, 2, 2, '#f09c59');
    px(ctx, x + 3, y + 6 + step, 1, 2, '#c96828');
    px(ctx, x + 8, y + 6 + (1 - step), 1, 2, '#c96828');
  }
}

// ============================================================================
// MONITOR HELPER
// ============================================================================

function drawMonitor(ctx, x, y, w, h, mode, t, idx = 0) {
  px(ctx, x + Math.floor(w / 2) - 2, y + h, 4, 3, '#252333');
  px(ctx, x + Math.floor(w / 2) - 4, y + h + 2, 8, 1, '#3b3852');
  px(ctx, x, y, w, h, OUT);
  px(ctx, x + 1, y + 1, w - 2, h - 2, '#2d2a40');

  const sx = x + 2, sy = y + 2, sw = w - 4, sh = h - 4;
  if (!mode || mode === 'off') {
    px(ctx, sx, sy, sw, sh, '#161926');
    const dx = Math.floor((t * 3 + idx * 4) % Math.max(1, sw - 2));
    px(ctx, sx + dx, sy + 2, 2, 1, '#2d3b54');
    return;
  }

  if (mode === 'coding') {
    px(ctx, sx, sy, sw, sh, '#0d1f1b');
    const scroll = Math.floor(t * 5 + idx * 2) % 4;
    const colors = ['#64e38c', '#5ce1e6', '#ffbe55', '#b388ff'];
    for (let r = 0; r < sh; r += 2) {
      const len = 3 + ((r * 7 + scroll * 3 + idx * 5) % Math.max(2, sw - 3));
      px(ctx, sx + 1, sy + r, len, 1, colors[(r + scroll) % colors.length]);
    }
  } else if (mode === 'terminal') {
    px(ctx, sx, sy, sw, sh, '#1f150c');
    for (let r = 0; r < sh - 1; r += 2) {
      px(ctx, sx + 1, sy + r, Math.min(sw - 2, 4 + ((r * 5 + Math.floor(t * 6)) % 6)), 1, '#ffbe55');
    }
    if (Math.floor(t * 4) % 2 === 0) px(ctx, sx + 1, sy + sh - 2, 2, 1, '#fff0c2');
  } else if (mode === 'reading' || mode === 'browsing') {
    px(ctx, sx, sy, sw, sh, '#122238');
    px(ctx, sx + 1, sy + 1, sw - 2, 1, '#5ce1e6');
    for (let r = 3; r < sh; r += 2) px(ctx, sx + 1, sy + r, sw - 3, 1, '#8fb8de');
  } else if (mode === 'qa') {
    // Pass/fail test matrix!
    px(ctx, sx, sy, sw, sh, '#171526');
    for (let r = 0; r < sh; r += 2) {
      const pass = (r + Math.floor(t * 2) + idx) % 5 !== 0;
      px(ctx, sx + 1, sy + r, 2, 1, pass ? '#64e38c' : '#ff595e');
      px(ctx, sx + 4, sy + r, Math.max(2, sw - 6), 1, '#a9b4cc');
    }
  } else if (mode === 'error') {
    px(ctx, sx, sy, sw, sh, Math.floor(t * 5) % 2 === 0 ? '#4d141b' : '#2b0c10');
    px(ctx, sx + 2, sy + 2, sw - 4, 2, '#ff595e');
  } else {
    // architect / planning / thinking
    px(ctx, sx, sy, sw, sh, '#1c1833');
    px(ctx, sx + 1, sy + 1, 4, 2, '#ffbe55');
    px(ctx, sx + 7, sy + 2, 4, 2, '#b388ff');
    px(ctx, sx + 5, sy + 2, 2, 1, '#ffffff');
    px(ctx, sx + 2, sy + 5, sw - 4, 1, '#64e38c');
  }
}

export function drawChair(ctx, cx, cy, accent = '#3b425c') {
  const x = Math.round(cx - 6);
  const y = Math.round(cy - 6);
  px(ctx, x + 2, y + 8, 8, 3, 'rgba(8,6,16,0.35)');
  px(ctx, x + 1, y + 1, 10, 8, OUT);
  px(ctx, x + 2, y + 2, 8, 6, accent);
  px(ctx, x + 3, y + 3, 6, 4, '#5a6385');
  px(ctx, x + 2, y + 8, 8, 2, '#272c40');
}

// ============================================================================
// WING 1: ARCHITECT / LEAD SUITE FURNITURE
// ============================================================================

export function drawExecutiveDesk(ctx, x, y, screenMode, t) {
  px(ctx, x + 2, y + 27, 44, 5, 'rgba(8,6,16,0.42)');
  px(ctx, x + 3, y + 22, 5, 8, '#331e14');
  px(ctx, x + 40, y + 22, 5, 8, '#331e14');
  // Rich dark walnut executive desk
  px(ctx, x + 1, y + 8, 46, 17, OUT);
  px(ctx, x + 2, y + 9, 44, 12, '#6e3d24');
  px(ctx, x + 2, y + 9, 44, 2, '#8f5536');
  px(ctx, x + 2, y + 21, 44, 3, '#4a2614');
  // Leather desk blotter
  px(ctx, x + 11, y + 13, 22, 7, '#224034');
  px(ctx, x + 12, y + 14, 20, 5, '#2b5242');
  // Brass gold nameplate on front of desk
  px(ctx, x + 19, y + 22, 10, 2, '#ffbe55');
  // Dual roadmap monitors
  drawMonitor(ctx, x + 7, y + 1, 16, 11, screenMode || 'planning', t, 0);
  drawMonitor(ctx, x + 25, y + 2, 13, 10, screenMode, t, 1);
  // Warm brass Banker's Lamp on right corner
  px(ctx, x + 40, y + 12, 4, 4, '#d9a441');
  px(ctx, x + 39, y + 9, 6, 3, '#44b86a'); // green glass shade
  px(ctx, x + 40, y + 10, 4, 1, '#9dffb8');
  // Espresso cup on left
  px(ctx, x + 4, y + 13, 4, 4, '#f4efe6');
  px(ctx, x + 5, y + 13, 2, 1, '#4a2816');
}

export function drawBlueprintTable(ctx, x, y) {
  // 48x32 drafting table covered in cyan architectural blueprints!
  px(ctx, x + 2, y + 27, 44, 5, 'rgba(8,6,16,0.38)');
  px(ctx, x + 4, y + 22, 3, 8, '#4a3525');
  px(ctx, x + 41, y + 22, 3, 8, '#4a3525');
  px(ctx, x + 1, y + 6, 46, 18, OUT);
  px(ctx, x + 2, y + 7, 44, 15, '#c4986a'); // light drafting wood
  px(ctx, x + 2, y + 21, 44, 2, '#8c633b');
  // Large blue architectural blueprint sheet
  px(ctx, x + 5, y + 9, 28, 11, '#1d56a8');
  px(ctx, x + 6, y + 10, 26, 9, '#286fd1');
  // Crisp white technical floorplan lines on blueprint
  px(ctx, x + 8, y + 11, 10, 1, '#d9edff');
  px(ctx, x + 8, y + 11, 1, 6, '#d9edff');
  px(ctx, x + 18, y + 11, 1, 6, '#d9edff');
  px(ctx, x + 8, y + 16, 11, 1, '#d9edff');
  px(ctx, x + 21, y + 12, 8, 5, '#d9edff');
  px(ctx, x + 22, y + 13, 6, 3, '#286fd1');
  // Rolled blueprint tubes & golden ruler on right
  px(ctx, x + 36, y + 9, 8, 3, '#e3f1ff');
  px(ctx, x + 36, y + 13, 8, 3, '#fff0c2');
  px(ctx, x + 35, y + 18, 9, 2, '#ffbe55'); // brass T-square
}

export function drawWhiteboard(ctx, x, y, t) {
  px(ctx, x, y + 2, 80, 26, OUT);
  px(ctx, x + 1, y + 3, 78, 24, '#8b96a8');
  px(ctx, x + 3, y + 5, 74, 20, '#eef2f5');
  px(ctx, x + 7, y + 8, 12, 6, '#3d7be0');
  px(ctx, x + 8, y + 9, 10, 4, '#d9e8ff');
  px(ctx, x + 19, y + 11, 7, 1, '#2c3652');
  px(ctx, x + 26, y + 8, 14, 6, '#53b868');
  px(ctx, x + 27, y + 9, 12, 4, '#dcffe3');
  px(ctx, x + 40, y + 11, 6, 1, '#2c3652');
  px(ctx, x + 46, y + 8, 12, 6, '#9c5ce6');
  px(ctx, x + 47, y + 9, 10, 4, '#f0e0ff');
  px(ctx, x + 62, y + 7, 5, 5, '#ffdf5e');
  px(ctx, x + 69, y + 8, 5, 5, '#ff85a8');
  px(ctx, x + 63, y + 14, 5, 5, '#7ef2ff');
  px(ctx, x + 10, y + 17, 22, 1, '#6c7a89');
  px(ctx, x + 10, y + 20, 16, 1, '#6c7a89');
  px(ctx, x + 18, y + 26, 44, 2, '#5a6375');
  if (Math.sin(t * 2) > 0.85) px(ctx, x + 70, y + 16, 3, 3, '#64e38c');
}

// ============================================================================
// WING 2: EXPLORE / RESEARCH LAB FURNITURE
// ============================================================================

export function drawCorkboard(ctx, x, y) {
  // 80x26 detective/codebase clue pinboard with red yarn!
  px(ctx, x, y + 2, 80, 26, OUT);
  px(ctx, x + 1, y + 3, 78, 24, '#7d4d2c'); // wood frame
  px(ctx, x + 3, y + 5, 74, 20, '#b88454'); // corkboard texture
  px(ctx, x + 5, y + 7, 12, 9, '#f7f3eb'); // map note 1
  px(ctx, x + 10, y + 7, 2, 2, '#ff595e');  // red pin
  px(ctx, x + 24, y + 11, 14, 10, '#fff3b0'); // clue note 2
  px(ctx, x + 30, y + 11, 2, 2, '#ff595e');
  px(ctx, x + 45, y + 7, 13, 9, '#d6f5ff'); // doc note 3
  px(ctx, x + 51, y + 7, 2, 2, '#ff595e');
  px(ctx, x + 63, y + 12, 11, 9, '#f7f3eb'); // note 4
  px(ctx, x + 68, y + 12, 2, 2, '#ff595e');
  // Red yarn connecting the clues!
  px(ctx, x + 12, y + 8, 12, 1, '#e04848');
  px(ctx, x + 24, y + 9, 6, 1, '#e04848');
  px(ctx, x + 32, y + 11, 14, 1, '#e04848');
  px(ctx, x + 46, y + 9, 5, 1, '#e04848');
  px(ctx, x + 53, y + 8, 10, 1, '#e04848');
  px(ctx, x + 63, y + 10, 5, 1, '#e04848');
}

export function drawResearchDesk(ctx, x, y, screenMode, t) {
  px(ctx, x + 2, y + 27, 44, 5, 'rgba(8,6,16,0.38)');
  px(ctx, x + 3, y + 22, 4, 8, '#4a3525');
  px(ctx, x + 41, y + 22, 4, 8, '#4a3525');
  px(ctx, x + 1, y + 8, 46, 17, OUT);
  px(ctx, x + 2, y + 9, 44, 12, '#9e744c');
  px(ctx, x + 2, y + 9, 44, 2, '#bd9064');
  px(ctx, x + 2, y + 21, 44, 3, '#704e30');
  // Docs monitor
  drawMonitor(ctx, x + 14, y + 1, 18, 11, screenMode || 'reading', t, 0);
  // Open reference book on left
  px(ctx, x + 4, y + 12, 9, 6, '#f4efe6');
  px(ctx, x + 8, y + 12, 1, 6, '#b8a894');
  px(ctx, x + 5, y + 14, 2, 1, '#3d7be0');
  px(ctx, x + 10, y + 14, 2, 1, '#3d7be0');
  // Mini Desktop Globe on right!
  px(ctx, x + 37, y + 14, 6, 3, '#8c633b'); // stand
  px(ctx, x + 37, y + 7, 6, 6, OUT);
  px(ctx, x + 38, y + 8, 4, 4, '#3da8e0');  // ocean
  px(ctx, x + 39, y + 9, 2, 2, '#64e38c');  // continent
  // Magnifying glass on desk
  px(ctx, x + 33, y + 16, 3, 3, '#7ef2ff');
  px(ctx, x + 35, y + 18, 2, 2, '#8c633b');
}

export function drawBookshelf(ctx, x, y) {
  px(ctx, x, y, 32, 30, OUT);
  px(ctx, x + 1, y + 1, 30, 28, '#6e4328');
  px(ctx, x + 2, y + 2, 28, 26, '#422716');
  const bookColors = ['#e05a5a', '#53b868', '#5ce1e6', '#ffbe55', '#b388ff', '#f08c4b', '#e8d8b5'];
  for (let shelf = 0; shelf < 3; shelf++) {
    const sy = y + 3 + shelf * 8;
    px(ctx, x + 2, sy + 6, 28, 2, '#7d4d2f');
    let bx = x + 3;
    for (let i = 0; i < 8; i++) {
      const bw = 2 + ((i + shelf) % 2);
      const bh = 4 + ((i * 3 + shelf) % 2);
      if (bx + bw > x + 29) break;
      px(ctx, bx, sy + (6 - bh), bw, bh, bookColors[(i + shelf * 3) % bookColors.length]);
      bx += bw + 1;
    }
  }
}

export function drawFilingCabinet(ctx, x, y) {
  px(ctx, x + 2, y + 28, 28, 4, 'rgba(8,6,16,0.38)');
  px(ctx, x + 2, y + 2, 28, 27, OUT);
  px(ctx, x + 3, y + 3, 26, 25, '#5b6b73');
  for (let i = 0; i < 3; i++) {
    const dy = y + 5 + i * 8;
    px(ctx, x + 5, dy, 22, 6, '#71848e');
    px(ctx, x + 13, dy + 2, 6, 2, '#e3e8f0'); // drawer handle
  }
  // Stacked folders on top
  px(ctx, x + 6, y + 0, 9, 3, '#ffdf80');
  px(ctx, x + 17, y + 0, 8, 3, '#7ef2ff');
}

// ============================================================================
// WING 3: DEVOPS / SERVER BUNKER FURNITURE
// ============================================================================

export function drawTelemetryWall(ctx, x, y, active, t) {
  // 80x26 wall-mounted CI/CD pipeline & live metrics dashboard
  px(ctx, x, y + 2, 80, 26, OUT);
  px(ctx, x + 1, y + 3, 78, 24, '#242938');
  px(ctx, x + 3, y + 5, 74, 20, '#0f141f');
  // Animated CPU / Pipeline Bars
  const barColors = ['#64e38c', '#5ce1e6', '#ffbe55', '#64e38c', '#ff9248', '#5ce1e6', '#64e38c'];
  for (let i = 0; i < 7; i++) {
    const h = 4 + Math.floor((Math.sin(t * (active ? 6 : 2) + i * 1.1) + 1) * 6);
    px(ctx, x + 6 + i * 6, y + 22 - h, 4, h, barColors[i]);
  }
  // Pipeline status pills on right half
  px(ctx, x + 52, y + 7, 22, 4, '#1b4a2e');
  px(ctx, x + 54, y + 8, 14, 2, '#64e38c');
  px(ctx, x + 52, y + 13, 22, 4, '#473314');
  px(ctx, x + 54, y + 14, Math.floor(8 + (t * 4) % 10), 2, '#ffbe55');
  px(ctx, x + 52, y + 19, 22, 4, '#163547');
  px(ctx, x + 54, y + 20, 16, 2, '#5ce1e6');
}

export function drawOpsConsole(ctx, x, y, screenMode, t) {
  // Industrial charcoal metal command console with triple terminal screens
  px(ctx, x + 2, y + 27, 44, 5, 'rgba(8,6,16,0.45)');
  px(ctx, x + 3, y + 22, 4, 8, '#1b202e');
  px(ctx, x + 41, y + 22, 4, 8, '#1b202e');
  px(ctx, x + 1, y + 8, 46, 17, OUT);
  px(ctx, x + 2, y + 9, 44, 12, '#353d52');
  px(ctx, x + 2, y + 9, 44, 2, '#4d5875');
  px(ctx, x + 2, y + 21, 44, 3, '#222838');
  // Yellow hazard stripe along front edge
  for (let i = 0; i < 40; i += 8) {
    px(ctx, x + 4 + i, y + 22, 4, 1, '#ffbe55');
  }
  // Triple monitors!
  drawMonitor(ctx, x + 3, y + 2, 13, 10, screenMode || 'terminal', t, 0);
  drawMonitor(ctx, x + 17, y + 1, 14, 11, screenMode || 'terminal', t, 1);
  drawMonitor(ctx, x + 32, y + 2, 13, 10, screenMode || 'terminal', t, 2);
  // Keyboard + blinking amber beacon
  px(ctx, x + 15, y + 15, 16, 4, '#1a1e2b');
  px(ctx, x + 16, y + 16, 14, 2, '#ffbe55');
  const beaconOn = Math.floor(t * 4) % 2 === 0;
  px(ctx, x + 4, y + 15, 4, 4, beaconOn ? '#ff9248' : '#7a3f1a');
}

export function drawServerRack(ctx, x, y, active, t, idx = 0) {
  px(ctx, x + 2, y + 28, 28, 4, 'rgba(8,6,16,0.45)');
  px(ctx, x + 2, y + 1, 28, 28, OUT);
  px(ctx, x + 3, y + 2, 26, 26, '#232838');
  px(ctx, x + 4, y + 3, 24, 24, '#181c29');
  for (let i = 0; i < 4; i++) {
    const by = y + 4 + i * 6;
    px(ctx, x + 5, by, 22, 5, '#2b3247');
    px(ctx, x + 6, by + 1, 12, 3, '#171b26');
    const speed = active ? 9 : 2.5;
    const on1 = Math.floor(t * speed + i * 2 + idx * 3) % 3 !== 0;
    const on2 = Math.floor(t * (speed * 1.4) + i * 5 + idx) % 2 === 0;
    px(ctx, x + 20, by + 2, 2, 1, on1 ? '#64e38c' : '#1f422b');
    px(ctx, x + 23, by + 2, 2, 1, on2 ? (active ? '#ffbe55' : '#5ce1e6') : '#243547');
  }
}

export function drawUpsRack(ctx, x, y, t) {
  px(ctx, x + 2, y + 28, 28, 4, 'rgba(8,6,16,0.42)');
  px(ctx, x + 3, y + 6, 26, 23, OUT);
  px(ctx, x + 4, y + 7, 24, 21, '#2a3040');
  // Patch cables + battery gauge
  px(ctx, x + 6, y + 10, 20, 4, '#171b26');
  px(ctx, x + 7, y + 11, 4, 2, '#ffbe55');
  px(ctx, x + 13, y + 11, 4, 2, '#5ce1e6');
  px(ctx, x + 19, y + 11, 4, 2, '#ff6b9d');
  // Battery bar
  px(ctx, x + 6, y + 18, 20, 6, '#171b26');
  const charge = 12 + (Math.floor(t * 2) % 6);
  px(ctx, x + 7, y + 19, charge, 4, '#64e38c');
}

// ============================================================================
// WING 4: CODING STUDIO FURNITURE
// ============================================================================

export function drawCodingDesk(ctx, x, y, screenMode, t) {
  // Sleek dark indie dev desk with glowing RGB strip + ultrawide code screens!
  px(ctx, x + 2, y + 27, 44, 5, 'rgba(8,6,16,0.42)');
  px(ctx, x + 3, y + 22, 4, 8, '#1b1a29');
  px(ctx, x + 41, y + 22, 4, 8, '#1b1a29');
  px(ctx, x + 1, y + 8, 46, 17, OUT);
  px(ctx, x + 2, y + 9, 44, 12, '#2d2a42');
  px(ctx, x + 2, y + 9, 44, 2, '#423e61');
  px(ctx, x + 2, y + 21, 44, 3, '#1f1d2e');
  // Neon RGB edge strip!
  const rgb = Math.floor(t * 2 + x) % 2 === 0 ? '#5ce1e6' : '#64e38c';
  px(ctx, x + 2, y + 21, 44, 1, rgb);
  // Dual coding monitors
  drawMonitor(ctx, x + 5, y + 1, 18, 11, screenMode || 'coding', t, 0);
  drawMonitor(ctx, x + 25, y + 2, 15, 10, screenMode || 'coding', t, 1);
  // RGB Mechanical Keyboard + mouse + energy drink can
  px(ctx, x + 12, y + 15, 15, 4, '#14121f');
  px(ctx, x + 13, y + 16, 4, 2, '#ff6b9d');
  px(ctx, x + 17, y + 16, 4, 2, '#5ce1e6');
  px(ctx, x + 21, y + 16, 5, 2, '#64e38c');
  px(ctx, x + 30, y + 16, 3, 3, '#423e61');
  // Energy drink can
  px(ctx, x + 41, y + 12, 3, 5, '#64e38c');
  px(ctx, x + 41, y + 12, 3, 1, '#e6edf7');
}

export function drawMiniFridge(ctx, x, y, t) {
  px(ctx, x + 1, y + 27, 14, 4, 'rgba(8,6,16,0.4)');
  px(ctx, x + 1, y + 6, 14, 22, OUT);
  px(ctx, x + 2, y + 7, 12, 20, '#272b3d');
  // Glass door glowing cyan with energy drink cans!
  px(ctx, x + 3, y + 9, 10, 15, '#133042');
  px(ctx, x + 4, y + 11, 3, 4, '#64e38c');
  px(ctx, x + 8, y + 11, 3, 4, '#5ce1e6');
  px(ctx, x + 4, y + 17, 3, 4, '#ff6b9d');
  px(ctx, x + 8, y + 17, 3, 4, '#ffbe55');
  if (Math.floor(t * 2) % 2 === 0) px(ctx, x + 3, y + 9, 10, 1, '#5ce1e6');
}

export function drawNeonSign(ctx, x, y, t) {
  // Glowing `</>` pixel neon sign on Coding Studio glass divider
  const pulse = Math.sin(t * 3) > -0.6;
  px(ctx, x + 2, y + 2, 28, 11, '#141224');
  const c1 = pulse ? '#5ce1e6' : '#327b80';
  const c2 = pulse ? '#ff6b9d' : '#80324c';
  // `<`
  px(ctx, x + 8, y + 4, 2, 1, c1);
  px(ctx, x + 6, y + 6, 2, 2, c1);
  px(ctx, x + 8, y + 9, 2, 1, c1);
  // `/`
  px(ctx, x + 16, y + 4, 2, 2, c2);
  px(ctx, x + 14, y + 6, 2, 2, c2);
  px(ctx, x + 12, y + 8, 2, 2, c2);
  // `>`
  px(ctx, x + 20, y + 4, 2, 1, c1);
  px(ctx, x + 22, y + 6, 2, 2, c1);
  px(ctx, x + 20, y + 9, 2, 1, c1);
}

// ============================================================================
// WING 5: QA & REVIEW LAB FURNITURE
// ============================================================================

export function drawQaBench(ctx, x, y, screenMode, t) {
  // Crisp white/steel QA testing lab bench with Pass/Fail monitors
  px(ctx, x + 2, y + 27, 44, 5, 'rgba(8,6,16,0.38)');
  px(ctx, x + 3, y + 22, 4, 8, '#465266');
  px(ctx, x + 41, y + 22, 4, 8, '#465266');
  px(ctx, x + 1, y + 8, 46, 17, OUT);
  px(ctx, x + 2, y + 9, 44, 12, '#cfd8e3');
  px(ctx, x + 2, y + 9, 44, 2, '#eef3f8');
  px(ctx, x + 2, y + 21, 44, 3, '#8b99ad');
  // Test Suite Runner Monitors
  drawMonitor(ctx, x + 6, y + 1, 17, 11, screenMode === 'error' ? 'error' : 'qa', t, 0);
  drawMonitor(ctx, x + 25, y + 2, 15, 10, screenMode === 'error' ? 'error' : 'qa', t, 1);
  // Checklist clipboard + red/green test indicator lights
  px(ctx, x + 4, y + 13, 6, 7, '#a87043');
  px(ctx, x + 5, y + 14, 4, 5, '#ffffff');
  px(ctx, x + 14, y + 15, 14, 4, '#2b3242');
  px(ctx, x + 39, y + 14, 3, 3, '#64e38c');
  px(ctx, x + 43, y + 14, 2, 3, Math.floor(t * 3) % 4 === 0 ? '#ff595e' : '#592025');
}

export function drawDeviceRack(ctx, x, y, t) {
  // Multi-device test stand (tablets, phones & mini monitor)
  px(ctx, x + 2, y + 27, 28, 4, 'rgba(8,6,16,0.38)');
  px(ctx, x + 2, y + 3, 28, 25, OUT);
  px(ctx, x + 3, y + 4, 26, 23, '#4e5b6e');
  // Top shelf: 3 smartphones testing UI
  px(ctx, x + 4, y + 13, 24, 2, '#8b99ad');
  for (let i = 0; i < 3; i++) {
    const pxX = x + 6 + i * 7;
    px(ctx, pxX, y + 6, 5, 7, '#181c29');
    const col = (Math.floor(t * 2) + i) % 3 === 0 ? '#64e38c' : '#5ce1e6';
    px(ctx, pxX + 1, y + 7, 3, 5, col);
  }
  // Bottom shelf: 2 tablets
  px(ctx, x + 4, y + 24, 24, 2, '#8b99ad');
  px(ctx, x + 5, y + 16, 9, 7, '#181c29');
  px(ctx, x + 6, y + 17, 7, 5, '#ff85a8');
  px(ctx, x + 17, y + 16, 9, 7, '#181c29');
  px(ctx, x + 18, y + 17, 7, 5, '#64e38c');
}

export function drawBugBoard(ctx, x, y) {
  // Standing QA Bug Tracker easel
  px(ctx, x + 3, y + 26, 10, 4, 'rgba(8,6,16,0.35)');
  px(ctx, x + 4, y + 20, 2, 8, '#5e4633');
  px(ctx, x + 10, y + 20, 2, 8, '#5e4633');
  px(ctx, x + 1, y + 6, 14, 16, OUT);
  px(ctx, x + 2, y + 7, 12, 14, '#eef2f5');
  // Bug cards (red/green checks)
  px(ctx, x + 4, y + 9, 3, 3, '#64e38c');
  px(ctx, x + 8, y + 10, 4, 1, '#5a6375');
  px(ctx, x + 4, y + 14, 3, 3, '#ff595e');
  px(ctx, x + 8, y + 15, 4, 1, '#5a6375');
}

// ============================================================================
// WING 6: CAFE & COZY LOUNGE FURNITURE
// ============================================================================

export function drawCoffeeBar(ctx, x, y, t) {
  px(ctx, x + 1, y + 28, 62, 4, 'rgba(8,6,16,0.4)');
  px(ctx, x + 1, y + 8, 62, 21, OUT);
  px(ctx, x + 2, y + 9, 60, 12, '#b87d4b');
  px(ctx, x + 2, y + 9, 60, 2, '#d69d6b');
  px(ctx, x + 2, y + 21, 60, 7, '#694025');
  for (let i = 0; i < 6; i++) px(ctx, x + 8 + i * 9, y + 22, 1, 5, '#4d2d18');

  px(ctx, x + 6, y + 1, 14, 13, OUT);
  px(ctx, x + 7, y + 2, 12, 11, '#c94646');
  px(ctx, x + 8, y + 3, 10, 3, '#e86868');
  px(ctx, x + 9, y + 7, 8, 5, '#2b2838');
  px(ctx, x + 12, y + 9, 3, 3, '#f7f3eb');
  const steamOff = Math.floor(t * 4) % 3;
  px(ctx, x + 12, y - 1 - steamOff, 1, 2, 'rgba(255,255,255,0.55)');
  px(ctx, x + 14, y - 2 - ((steamOff + 1) % 3), 1, 2, 'rgba(255,255,255,0.45)');

  px(ctx, x + 26, y + 10, 5, 4, '#f7f3eb');
  px(ctx, x + 33, y + 11, 5, 3, '#7ef2ff');
  px(ctx, x + 44, y + 10, 12, 5, '#f4efe6');
  px(ctx, x + 46, y + 11, 3, 3, '#e89d48');
  px(ctx, x + 51, y + 11, 3, 3, '#ff85a8');
}

export function drawSofa(ctx, x, y) {
  px(ctx, x + 2, y + 26, 44, 5, 'rgba(8,6,16,0.38)');
  px(ctx, x + 1, y + 6, 46, 21, OUT);
  px(ctx, x + 2, y + 7, 44, 9, '#2b6f75');
  px(ctx, x + 3, y + 8, 42, 3, '#3b8f96');
  px(ctx, x + 5, y + 15, 18, 9, '#39888f');
  px(ctx, x + 25, y + 15, 18, 9, '#39888f');
  px(ctx, x + 2, y + 12, 4, 13, '#22595e');
  px(ctx, x + 42, y + 12, 4, 13, '#22595e');
  px(ctx, x + 7, y + 12, 5, 5, '#ffbe55');
  px(ctx, x + 36, y + 12, 5, 5, '#ff6b9d');
}

export function drawArcade(ctx, x, y, t) {
  px(ctx, x + 4, y + 28, 24, 4, 'rgba(8,6,16,0.45)');
  px(ctx, x + 5, y + 0, 22, 29, OUT);
  px(ctx, x + 6, y + 1, 20, 27, '#4c2b73');
  px(ctx, x + 7, y + 2, 18, 4, '#ffbe55');
  px(ctx, x + 9, y + 3, 14, 2, '#e04868');
  px(ctx, x + 8, y + 7, 16, 11, '#12101c');
  const pxX = 9 + Math.floor((Math.sin(t * 3) + 1) * 6);
  px(ctx, x + pxX, y + 15, 3, 2, '#64e38c');
  px(ctx, x + 11, y + 9 + (Math.floor(t * 2) % 2), 2, 2, '#ff6b9d');
  px(ctx, x + 17, y + 9 + (Math.floor(t * 2 + 1) % 2), 2, 2, '#5ce1e6');
  px(ctx, x + 7, y + 19, 18, 3, '#2b243b');
  px(ctx, x + 10, y + 19, 2, 2, '#ff595e');
  px(ctx, x + 18, y + 20, 2, 1, '#5ce1e6');
  px(ctx, x + 21, y + 20, 2, 1, '#ffbe55');
}

export function drawPlant(ctx, x, y, t) {
  px(ctx, x + 3, y + 27, 10, 3, 'rgba(8,6,16,0.35)');
  px(ctx, x + 4, y + 20, 8, 8, OUT);
  px(ctx, x + 5, y + 21, 6, 6, '#c7643c');
  px(ctx, x + 4, y + 19, 8, 2, '#de7a50');
  const sway = Math.sin(t * 1.5 + x) > 0.5 ? 1 : 0;
  px(ctx, x + 5, y + 10, 6, 10, '#2a7d46');
  px(ctx, x + 2 + sway, y + 12, 5, 5, '#3da85e');
  px(ctx, x + 9 + sway, y + 11, 5, 5, '#3da85e');
  px(ctx, x + 5 + sway, y + 7, 6, 5, '#59cc78');
  px(ctx, x + 3, y + 16, 4, 3, '#226639');
  px(ctx, x + 10, y + 15, 4, 3, '#226639');
}
