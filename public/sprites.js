// Hand-crafted Indie 2D Pixel Art Sprite & Furniture Renderers
// Everything draws on integer pixel coordinates for razor-sharp pixel art.

export const CHARACTER_STYLES = [
  {
    name: 'Opus',
    skin: '#f6c8a4',
    skinShade: '#d99e77',
    hair: '#2c1e2e',
    hairHi: '#4f3852',
    shirt: '#d96b43',
    shirtShade: '#a64829',
    pants: '#2c3652',
    accessory: 'glasses',
    accColor: '#ffdf80',
  },
  {
    name: 'Neon',
    skin: '#f2c19c',
    skinShade: '#d4966e',
    hair: '#3a225c',
    hairHi: '#6b3fa0',
    shirt: '#2ab7a9',
    shirtShade: '#1b857b',
    pants: '#222436',
    accessory: 'headphones',
    accColor: '#5ce1e6',
  },
  {
    name: 'Scout',
    skin: '#e0a980',
    skinShade: '#bd8057',
    hair: '#6e3222',
    hairHi: '#9e4c36',
    shirt: '#6ca34d',
    shirtShade: '#4a7533',
    pants: '#42362d',
    accessory: 'cap',
    accColor: '#e8b948',
  },
  {
    name: 'Ops',
    skin: '#f7d1b5',
    skinShade: '#d9a989',
    hair: '#b9c4d4',
    hairHi: '#e6edf7',
    shirt: '#4a556e',
    shirtShade: '#2e364a',
    pants: '#1e222e',
    accessory: 'beanie',
    accColor: '#ff9248',
  },
  {
    name: 'QA',
    skin: '#f5c7a9',
    skinShade: '#d99f7e',
    hair: '#1f2b4d',
    hairHi: '#3d528a',
    shirt: '#e05a84',
    shirtShade: '#ab375c',
    pants: '#2f2940',
    accessory: 'catears',
    accColor: '#ff9ec2',
  },
  {
    name: 'Mochi',
    skin: '#f8d3b8',
    skinShade: '#daa889',
    hair: '#d9a441',
    hairHi: '#f7d074',
    shirt: '#7a63d9',
    shirtShade: '#5440a8',
    pants: '#2b3247',
    accessory: 'glasses',
    accColor: '#ffffff',
  },
];

const OUT = '#171324';

function px(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

// Draw a 16x22 indie RPG pixel character centered horizontally at (cx, footY)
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

  // Selection / hover pixel ring under feet
  if (selected || hovered) {
    ctx.fillStyle = selected ? 'rgba(255, 190, 85, 0.35)' : 'rgba(92, 225, 230, 0.25)';
    ctx.fillRect(x - 1, footY - 3, 18, 5);
    ctx.fillStyle = selected ? '#ffbe55' : '#5ce1e6';
    ctx.fillRect(x, footY - 4, 16, 1);
    ctx.fillRect(x, footY + 2, 16, 1);
    ctx.fillRect(x - 1, footY - 3, 1, 5);
    ctx.fillRect(x + 16, footY - 3, 1, 5);
  }

  // Soft ground shadow
  px(ctx, x + 2, footY - 2, 12, 3, 'rgba(10, 8, 18, 0.42)');

  // --- LEGS & SHOES ---
  if (!seated) {
    const leftStride = walking ? (walkPhase === 1 ? -1 : walkPhase === 3 ? 1 : 0) : 0;
    const rightStride = walking ? (walkPhase === 3 ? -1 : walkPhase === 1 ? 1 : 0) : 0;

    // Outline legs
    px(ctx, x + 4, y + 15 + leftStride, 3, 5, OUT);
    px(ctx, x + 9, y + 15 + rightStride, 3, 5, OUT);
    // Pants
    px(ctx, x + 5, y + 15 + leftStride, 2, 3, st.pants);
    px(ctx, x + 9, y + 15 + rightStride, 2, 3, st.pants);
    // Shoes
    px(ctx, x + 4, y + 18 + leftStride, 3, 2, '#1f1c2b');
    px(ctx, x + 9, y + 18 + rightStride, 3, 2, '#1f1c2b');
    px(ctx, x + 5, y + 18 + leftStride, 1, 1, '#e6e1f0');
    px(ctx, x + 10, y + 18 + rightStride, 1, 1, '#e6e1f0');
  } else {
    // Tucked seated legs
    px(ctx, x + 4, y + 15, 8, 3, st.pants);
  }

  // --- TORSO / SHIRT ---
  px(ctx, x + 3, y + 9, 10, 7, OUT);
  px(ctx, x + 4, y + 10, 8, 5, st.shirt);
  px(ctx, x + 4, y + 14, 8, 1, st.shirtShade);
  // Collar highlight
  if (facing !== 'up') {
    px(ctx, x + 7, y + 10, 2, 1, '#f4efe6');
  }

  // --- ARMS ---
  const armSwing = walking ? (walkPhase === 1 ? 1 : walkPhase === 3 ? -1 : 0) : 0;
  const typeOffsetL = typing ? (Math.floor(t * 14) % 2 === 0 ? -1 : 0) : 0;
  const typeOffsetR = typing ? (Math.floor(t * 14) % 2 === 1 ? -1 : 0) : 0;

  if (waving) {
    const waveY = Math.floor(t * 8) % 2 === 0 ? -3 : -2;
    px(ctx, x + 1, y + 10, 3, 5, OUT);
    px(ctx, x + 2, y + 11, 2, 3, st.shirtShade);
    // Raised right arm waving
    px(ctx, x + 12, y + 6 + waveY, 3, 6, OUT);
    px(ctx, x + 13, y + 7 + waveY, 1, 3, st.shirt);
    px(ctx, x + 13, y + 6 + waveY, 1, 2, st.skin);
  } else {
    // Left arm
    px(ctx, x + 1, y + 10 + armSwing + typeOffsetL, 3, 5, OUT);
    px(ctx, x + 2, y + 11 + armSwing + typeOffsetL, 2, 3, st.shirtShade);
    px(ctx, x + 2, y + 13 + armSwing + typeOffsetL, 1, 1, st.skin);
    // Right arm
    px(ctx, x + 12, y + 10 - armSwing + typeOffsetR, 3, 5, OUT);
    px(ctx, x + 12, y + 11 - armSwing + typeOffsetR, 2, 3, st.shirtShade);
    px(ctx, x + 13, y + 13 - armSwing + typeOffsetR, 1, 1, st.skin);
  }

  // Coffee mug in hand when taking a break
  if (coffee && !walking) {
    px(ctx, x + 13, y + 11, 3, 3, '#f7f3eb');
    px(ctx, x + 14, y + 11, 1, 1, '#5c3824');
    // tiny steam pixel
    if (Math.floor(t * 4) % 2 === 0) {
      px(ctx, x + 14, y + 9, 1, 1, 'rgba(255,255,255,0.65)');
    }
  }

  // --- HEAD ---
  px(ctx, x + 3, y + 1, 10, 9, OUT);
  px(ctx, x + 4, y + 2, 8, 7, st.skin);
  px(ctx, x + 4, y + 8, 8, 1, st.skinShade);

  // --- HAIR ---
  px(ctx, x + 3, y + 0, 10, 4, OUT);
  px(ctx, x + 4, y + 1, 8, 3, st.hair);
  px(ctx, x + 5, y + 1, 4, 1, st.hairHi);

  if (facing === 'up') {
    // Back of head covered in hair
    px(ctx, x + 4, y + 2, 8, 6, st.hair);
    px(ctx, x + 5, y + 2, 5, 2, st.hairHi);
  } else {
    // Side locks
    px(ctx, x + 4, y + 3, 1, 3, st.hair);
    px(ctx, x + 11, y + 3, 1, 3, st.hair);

    // Eyes (with occasional natural blink!)
    const blinking = Math.floor(t * 2 + styleIndex * 3) % 13 === 0 && (t % 0.5) < 0.12;
    const eyeShift = facing === 'left' ? -1 : facing === 'right' ? 1 : 0;
    if (!blinking) {
      px(ctx, x + 5 + eyeShift, y + 5, 2, 2, '#181425');
      px(ctx, x + 9 + eyeShift, y + 5, 2, 2, '#181425');
      // Eye shine
      px(ctx, x + 5 + eyeShift, y + 5, 1, 1, '#ffffff');
      px(ctx, x + 9 + eyeShift, y + 5, 1, 1, '#ffffff');
    } else {
      px(ctx, x + 5 + eyeShift, y + 6, 2, 1, '#181425');
      px(ctx, x + 9 + eyeShift, y + 6, 2, 1, '#181425');
    }
    // Rosy cheek pixels
    px(ctx, x + 4 + eyeShift, y + 7, 1, 1, '#f29595');
    px(ctx, x + 11 + eyeShift, y + 7, 1, 1, '#f29595');
  }

  // --- ACCESSORIES ---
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

// Cute Office Ginger Cat (sleeping curled up or strolling around the lounge)
export function drawOfficeCat(ctx, cx, cy, state, t) {
  const x = Math.round(cx - 6);
  const y = Math.round(cy - 5);
  px(ctx, x + 1, y + 6, 10, 3, 'rgba(10, 8, 18, 0.35)');

  if (state === 'sleep') {
    const breath = Math.sin(t * 2.2) > 0.3 ? 1 : 0;
    // Curled up cat body
    px(ctx, x + 1, y + 2 + breath, 10, 5 - breath, OUT);
    px(ctx, x + 2, y + 3 + breath, 8, 3 - breath, '#e88b43');
    px(ctx, x + 4, y + 3 + breath, 2, 2, '#c96828'); // tabby stripe
    px(ctx, x + 7, y + 3 + breath, 2, 2, '#c96828');
    // Head tucked left
    px(ctx, x + 1, y + 1, 4, 4, '#f09c59');
    px(ctx, x + 1, y + 0, 1, 1, '#e88b43'); // ear
    px(ctx, x + 4, y + 0, 1, 1, '#e88b43'); // ear
    px(ctx, x + 2, y + 3, 2, 1, '#181425'); // closed eyes
    // Tail curled
    px(ctx, x + 10, y + 4, 2, 2, '#f09c59');
  } else {
    // Walking cat
    const step = Math.floor(t * 7) % 2;
    px(ctx, x + 2, y + 2, 8, 4, OUT);
    px(ctx, x + 3, y + 3, 6, 2, '#e88b43');
    px(ctx, x + 5, y + 3, 1, 2, '#c96828');
    // Head
    px(ctx, x + 8, y + 0, 4, 4, '#f09c59');
    px(ctx, x + 8, y - 1, 1, 1, '#e88b43');
    px(ctx, x + 11, y - 1, 1, 1, '#e88b43');
    px(ctx, x + 10, y + 2, 1, 1, '#181425');
    // Wagging tail
    px(ctx, x + 1, y + 1 + step, 2, 2, '#f09c59');
    // Legs
    px(ctx, x + 3, y + 6 + step, 1, 2, '#c96828');
    px(ctx, x + 8, y + 6 + (1 - step), 1, 2, '#c96828');
  }
}

// --- FURNITURE SPRITES ---

export function drawDesk(ctx, x, y, screenMode, t) {
  // 3x2 tiles = 48x32 px
  // Shadow
  px(ctx, x + 2, y + 27, 44, 5, 'rgba(8, 6, 16, 0.38)');

  // Desk legs
  px(ctx, x + 3, y + 22, 4, 8, '#3d2a20');
  px(ctx, x + 41, y + 22, 4, 8, '#3d2a20');

  // Desk body (warm oak wood)
  px(ctx, x + 1, y + 8, 46, 17, OUT);
  px(ctx, x + 2, y + 9, 44, 12, '#a87043');
  px(ctx, x + 2, y + 9, 44, 2, '#c78c5a'); // top highlight
  px(ctx, x + 2, y + 21, 44, 3, '#7d4f2d'); // front edge

  // Left Monitor + Right Monitor (dual setup!)
  drawMonitor(ctx, x + 5, y + 1, 16, 11, screenMode, t, 0);
  drawMonitor(ctx, x + 23, y + 2, 14, 10, screenMode, t, 1);

  // Mechanical Keyboard + Mouse
  px(ctx, x + 12, y + 15, 14, 4, '#242233');
  px(ctx, x + 13, y + 16, 12, 2, '#4f4c6b');
  px(ctx, x + 29, y + 16, 3, 3, '#36334a');

  // Tiny coffee mug on right side of desk
  px(ctx, x + 39, y + 12, 4, 4, '#f2eadc');
  px(ctx, x + 40, y + 12, 2, 1, '#5e3824');
  // Mini succulent on left corner
  px(ctx, x + 3, y + 14, 3, 3, '#c4633d');
  px(ctx, x + 3, y + 12, 3, 2, '#53b868');
}

function drawMonitor(ctx, x, y, w, h, mode, t, idx) {
  // Stand
  px(ctx, x + Math.floor(w / 2) - 2, y + h, 4, 3, '#252333');
  px(ctx, x + Math.floor(w / 2) - 4, y + h + 2, 8, 1, '#3b3852');

  // Bezel
  px(ctx, x, y, w, h, OUT);
  px(ctx, x + 1, y + 1, w - 2, h - 2, '#2d2a40');

  // Screen interior
  const sx = x + 2;
  const sy = y + 2;
  const sw = w - 4;
  const sh = h - 4;

  if (!mode || mode === 'off') {
    px(ctx, sx, sy, sw, sh, '#161926');
    // Subtle screensaver dot
    const dx = Math.floor((t * 3 + idx * 4) % Math.max(1, sw - 2));
    px(ctx, sx + dx, sy + 2, 2, 1, '#2d3b54');
    return;
  }

  if (mode === 'coding') {
    px(ctx, sx, sy, sw, sh, '#0f1f1c');
    const scroll = Math.floor(t * 5 + idx * 2) % 4;
    const colors = ['#64e38c', '#5ce1e6', '#ffbe55', '#b388ff'];
    for (let r = 0; r < sh; r += 2) {
      const len = 3 + ((r * 7 + scroll * 3 + idx * 5) % Math.max(2, sw - 3));
      px(ctx, sx + 1, sy + r, len, 1, colors[(r + scroll) % colors.length]);
    }
  } else if (mode === 'terminal') {
    px(ctx, sx, sy, sw, sh, '#1c150e');
    for (let r = 0; r < sh - 1; r += 2) {
      px(ctx, sx + 1, sy + r, Math.min(sw - 2, 4 + ((r * 5 + Math.floor(t * 6)) % 6)), 1, '#ffbe55');
    }
    if (Math.floor(t * 4) % 2 === 0) {
      px(ctx, sx + 1, sy + sh - 2, 2, 1, '#fff0c2');
    }
  } else if (mode === 'reading' || mode === 'browsing') {
    px(ctx, sx, sy, sw, sh, '#122238');
    px(ctx, sx + 1, sy + 1, sw - 2, 1, '#5ce1e6');
    for (let r = 3; r < sh; r += 2) {
      px(ctx, sx + 1, sy + r, sw - 3, 1, '#8fb8de');
    }
  } else if (mode === 'error') {
    px(ctx, sx, sy, sw, sh, Math.floor(t * 5) % 2 === 0 ? '#4d141b' : '#2b0c10');
    px(ctx, sx + 2, sy + 2, sw - 4, 2, '#ff595e');
  } else {
    // thinking / planning / done
    px(ctx, sx, sy, sw, sh, '#1b1730');
    px(ctx, sx + 2, sy + 2, sw - 4, 1, '#b388ff');
    px(ctx, sx + 2, sy + 4, sw - 5, 1, '#64e38c');
  }
}

export function drawChair(ctx, cx, cy) {
  const x = Math.round(cx - 6);
  const y = Math.round(cy - 6);
  px(ctx, x + 2, y + 8, 8, 3, 'rgba(8,6,16,0.35)');
  px(ctx, x + 1, y + 1, 10, 8, OUT);
  px(ctx, x + 2, y + 2, 8, 6, '#3b425c');
  px(ctx, x + 3, y + 3, 6, 4, '#50597a');
  px(ctx, x + 2, y + 8, 8, 2, '#272c40');
}

export function drawBookshelf(ctx, x, y) {
  // 32x32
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

export function drawSideBookshelf(ctx, x, y) {
  // 16x32 vertical bookshelf along left wall
  px(ctx, x, y, 16, 30, OUT);
  px(ctx, x + 1, y + 1, 14, 28, '#6e4328');
  px(ctx, x + 2, y + 2, 12, 26, '#422716');
  const colors = ['#5ce1e6', '#ffbe55', '#e05a84', '#64e38c', '#b388ff'];
  for (let shelf = 0; shelf < 3; shelf++) {
    const sy = y + 3 + shelf * 8;
    px(ctx, x + 2, sy + 6, 12, 2, '#7d4d2f');
    for (let i = 0; i < 3; i++) {
      px(ctx, x + 3 + i * 4, sy + 1, 3, 5, colors[(i + shelf * 2) % colors.length]);
    }
  }
}

export function drawWhiteboard(ctx, x, y, t) {
  // 80x30 wall-mounted board
  px(ctx, x, y + 2, 80, 26, OUT);
  px(ctx, x + 1, y + 3, 78, 24, '#8b96a8'); // metal frame
  px(ctx, x + 3, y + 5, 74, 20, '#eef2f5'); // white surface

  // Architecture flowchart doodles
  px(ctx, x + 7, y + 8, 12, 6, '#3d7be0');
  px(ctx, x + 8, y + 9, 10, 4, '#d9e8ff');
  px(ctx, x + 19, y + 11, 7, 1, '#2c3652');
  px(ctx, x + 26, y + 8, 14, 6, '#53b868');
  px(ctx, x + 27, y + 9, 12, 4, '#dcffe3');
  px(ctx, x + 40, y + 11, 6, 1, '#2c3652');
  px(ctx, x + 46, y + 8, 12, 6, '#9c5ce6');
  px(ctx, x + 47, y + 9, 10, 4, '#f0e0ff');

  // Sticky notes!
  px(ctx, x + 62, y + 7, 5, 5, '#ffdf5e');
  px(ctx, x + 69, y + 8, 5, 5, '#ff85a8');
  px(ctx, x + 63, y + 14, 5, 5, '#7ef2ff');
  px(ctx, x + 10, y + 17, 22, 1, '#6c7a89');
  px(ctx, x + 10, y + 20, 16, 1, '#6c7a89');

  // Marker tray
  px(ctx, x + 18, y + 26, 44, 2, '#5a6375');
  px(ctx, x + 22, y + 25, 6, 1, '#e05a5a');
  px(ctx, x + 30, y + 25, 6, 1, '#3d7be0');
  if (Math.sin(t * 2) > 0.85) {
    px(ctx, x + 70, y + 16, 3, 3, '#64e38c');
  }
}

export function drawServerRack(ctx, x, y, active, t, idx = 0) {
  // 32x32
  px(ctx, x + 2, y + 28, 28, 4, 'rgba(8,6,16,0.45)');
  px(ctx, x + 2, y + 1, 28, 28, OUT);
  px(ctx, x + 3, y + 2, 26, 26, '#232838');
  px(ctx, x + 4, y + 3, 24, 24, '#181c29');

  // 4 Server blades with blinking pixel LEDs
  for (let i = 0; i < 4; i++) {
    const by = y + 4 + i * 6;
    px(ctx, x + 5, by, 22, 5, '#2b3247');
    px(ctx, x + 6, by + 1, 12, 3, '#171b26'); // vent grill
    // Blinking LEDs
    const speed = active ? 9 : 2.5;
    const on1 = Math.floor(t * speed + i * 2 + idx * 3) % 3 !== 0;
    const on2 = Math.floor(t * (speed * 1.4) + i * 5 + idx) % 2 === 0;
    px(ctx, x + 20, by + 2, 2, 1, on1 ? '#64e38c' : '#1f422b');
    px(ctx, x + 23, by + 2, 2, 1, on2 ? (active ? '#ffbe55' : '#5ce1e6') : '#243547');
  }
}

export function drawCoffeeBar(ctx, x, y, t) {
  // 64x32
  px(ctx, x + 1, y + 28, 62, 4, 'rgba(8,6,16,0.4)');
  px(ctx, x + 1, y + 8, 62, 21, OUT);
  px(ctx, x + 2, y + 9, 60, 12, '#b87d4b'); // warm wood counter top
  px(ctx, x + 2, y + 9, 60, 2, '#d69d6b');
  px(ctx, x + 2, y + 21, 60, 7, '#694025'); // front paneling
  // Vertical panel stripes
  for (let i = 0; i < 6; i++) {
    px(ctx, x + 8 + i * 9, y + 22, 1, 5, '#4d2d18');
  }

  // Espresso Machine (left side)
  px(ctx, x + 6, y + 1, 14, 13, OUT);
  px(ctx, x + 7, y + 2, 12, 11, '#c94646'); // retro red espresso body
  px(ctx, x + 8, y + 3, 10, 3, '#e86868');
  px(ctx, x + 9, y + 7, 8, 5, '#2b2838'); // cup bay
  px(ctx, x + 12, y + 9, 3, 3, '#f7f3eb'); // cup
  // Animated rising pixel steam!
  const steamOff = Math.floor(t * 4) % 3;
  px(ctx, x + 12, y - 1 - steamOff, 1, 2, 'rgba(255,255,255,0.55)');
  px(ctx, x + 14, y - 2 - ((steamOff + 1) % 3), 1, 2, 'rgba(255,255,255,0.45)');

  // Stacked mugs & pastry plate
  px(ctx, x + 26, y + 10, 5, 4, '#f7f3eb');
  px(ctx, x + 33, y + 11, 5, 3, '#7ef2ff');
  px(ctx, x + 44, y + 10, 12, 5, '#f4efe6'); // plate
  px(ctx, x + 46, y + 11, 3, 3, '#e89d48'); // croissant
  px(ctx, x + 51, y + 11, 3, 3, '#ff85a8'); // donut!
}

export function drawSofa(ctx, x, y) {
  // 48x32 cozy velvet couch
  px(ctx, x + 2, y + 26, 44, 5, 'rgba(8,6,16,0.38)');
  px(ctx, x + 1, y + 6, 46, 21, OUT);
  // Backrest
  px(ctx, x + 2, y + 7, 44, 9, '#2b6f75');
  px(ctx, x + 3, y + 8, 42, 3, '#3b8f96');
  // Cushions
  px(ctx, x + 5, y + 15, 18, 9, '#39888f');
  px(ctx, x + 25, y + 15, 18, 9, '#39888f');
  // Armrests
  px(ctx, x + 2, y + 12, 4, 13, '#22595e');
  px(ctx, x + 42, y + 12, 4, 13, '#22595e');
  // Throw pillows
  px(ctx, x + 7, y + 12, 5, 5, '#ffbe55');
  px(ctx, x + 36, y + 12, 5, 5, '#ff6b9d');
}

export function drawArcade(ctx, x, y, t) {
  // 32x32 retro arcade cabinet
  px(ctx, x + 4, y + 28, 24, 4, 'rgba(8,6,16,0.45)');
  px(ctx, x + 5, y + 0, 22, 29, OUT);
  px(ctx, x + 6, y + 1, 20, 27, '#4c2b73');
  // Marquee header
  px(ctx, x + 7, y + 2, 18, 4, '#ffbe55');
  px(ctx, x + 9, y + 3, 14, 2, '#e04868');
  // CRT Screen with mini animated pixel game
  px(ctx, x + 8, y + 7, 16, 11, '#12101c');
  const pxX = 9 + Math.floor((Math.sin(t * 3) + 1) * 6);
  px(ctx, x + pxX, y + 15, 3, 2, '#64e38c'); // ship
  px(ctx, x + 11, y + 9 + (Math.floor(t * 2) % 2), 2, 2, '#ff6b9d'); // alien
  px(ctx, x + 17, y + 9 + (Math.floor(t * 2 + 1) % 2), 2, 2, '#5ce1e6');
  // Joystick & buttons
  px(ctx, x + 7, y + 19, 18, 3, '#2b243b');
  px(ctx, x + 10, y + 19, 2, 2, '#ff595e');
  px(ctx, x + 18, y + 20, 2, 1, '#5ce1e6');
  px(ctx, x + 21, y + 20, 2, 1, '#ffbe55');
}

export function drawPlant(ctx, x, y, t) {
  // 16x32 lush potted monstera
  px(ctx, x + 3, y + 27, 10, 3, 'rgba(8,6,16,0.35)');
  // Pot
  px(ctx, x + 4, y + 20, 8, 8, OUT);
  px(ctx, x + 5, y + 21, 6, 6, '#c7643c');
  px(ctx, x + 4, y + 19, 8, 2, '#de7a50');
  // Leaves with gentle sway
  const sway = Math.sin(t * 1.5 + x) > 0.5 ? 1 : 0;
  px(ctx, x + 5, y + 10, 6, 10, '#2a7d46');
  px(ctx, x + 2 + sway, y + 12, 5, 5, '#3da85e');
  px(ctx, x + 9 + sway, y + 11, 5, 5, '#3da85e');
  px(ctx, x + 5 + sway, y + 7, 6, 5, '#59cc78');
  px(ctx, x + 3, y + 16, 4, 3, '#226639');
  px(ctx, x + 10, y + 15, 4, 3, '#226639');
}

export function drawWaterCooler(ctx, x, y, t) {
  px(ctx, x + 2, y + 27, 12, 3, 'rgba(8,6,16,0.35)');
  // Stand
  px(ctx, x + 3, y + 14, 10, 14, OUT);
  px(ctx, x + 4, y + 15, 8, 12, '#e3e8f0');
  px(ctx, x + 6, y + 18, 2, 2, '#ff595e');
  px(ctx, x + 9, y + 18, 2, 2, '#3d8be0');
  // Water jug
  px(ctx, x + 4, y + 5, 8, 10, OUT);
  px(ctx, x + 5, y + 6, 6, 8, '#5ce1e6');
  px(ctx, x + 6, y + 7, 2, 4, '#b8f7fa');
  if (Math.floor(t * 2) % 5 === 0) {
    px(ctx, x + 8, y + 9, 1, 1, '#ffffff');
  }
}
