// Pixel Art Characters & Role-Themed Furniture Sprites
// Powered by MIT-licensed 2D pixel game sprites from pablodelucca/pixel-agents
// with seamless fallback while images load. All coordinates are snapped to integers.

import { getAsset, getTintedAsset } from './asset-loader.js';

export const CHARACTER_STYLES = [
  {
    name: 'Makise Kurisu',
    skin: '#fff6c4', skinShade: '#ffc8a4',
    hair: '#a81020', hairHi: '#e01c30',
    shirt: '#d8a460', shirtShade: '#986828',
    pants: '#1c1a24',
    accessory: 'none', accColor: '#a81020',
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
  {
    name: 'Okabe Rintaro',
    skin: '#ffe0bd', skinShade: '#e8b58b',
    hair: '#2a2225', hairHi: '#4c4143',
    shirt: '#f8fafd', shirtShade: '#d6dfeb',
    pants: '#6e7356',
    accessory: 'none', accColor: '#f8fafd',
  },
  {
    name: 'Itaru "Daru" Hashida',
    skin: '#ffdeba', skinShade: '#e6b289',
    hair: '#4c3629', hairHi: '#6b4e3c',
    shirt: '#8fa87e', shirtShade: '#688059',
    pants: '#a68d65',
    accessory: 'cap', accColor: '#557346',
  },
  {
    name: 'Mayuri Shiina',
    skin: '#ffe7ca', skinShade: '#f0c29e',
    hair: '#242942', hairHi: '#485273',
    shirt: '#8cd4ff', shirtShade: '#60b2e8',
    pants: '#fcfdff',
    accessory: 'cap', accColor: '#6ebef2',
  },
  {
    name: 'Suzuha Amane',
    skin: '#ffdfbd', skinShade: '#e3b288',
    hair: '#6e442c', hairHi: '#9e6a47',
    shirt: '#f5f2e8', shirtShade: '#d6cfbf',
    pants: '#4d6142',
    accessory: 'none', accColor: '#e07b39',
  },
  {
    name: 'Faris NyanNyan',
    skin: '#ffe8d0', skinShade: '#ebbd9b',
    hair: '#f279b5', hairHi: '#ffb8d9',
    shirt: '#2a2436', shirtShade: '#fcfbff',
    pants: '#fcfbff',
    accessory: 'catears', accColor: '#ff5ca8',
  },
  {
    name: 'Luka Urushibara',
    skin: '#ffe9d4', skinShade: '#e8be9e',
    hair: '#222033', hairHi: '#4c4969',
    shirt: '#fcfbff', shirtShade: '#d9d8e8',
    pants: '#e03636',
    accessory: 'none', accColor: '#e03636',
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
    reading = false,
    coffee = false,
    waving = false,
    selected = false,
    hovered = false,
    worldline = 'sg',
    steinsGateEnabled = true,
    drunk = false,
    t = 0,
  } = opts;

  const isZero = steinsGateEnabled && worldline === 'sg0';
  const rawIdx = Math.abs(styleIndex);

  // Custom 8x3 HD character sheets: Femme Soule (12, Bar plugin) & Steins;Gate Lab Members (0, 6..11, S;G plugin)
  const customSheetKey = rawIdx === 12
    ? (drunk ? 'char_femme_drunk' : 'char_femme')
    : !steinsGateEnabled
      ? null
      : rawIdx === 0
        ? 'char_kurisu'
        : rawIdx === 6
          ? (isZero ? 'char_okabe_zero' : 'char_okabe')
          : rawIdx === 7
            ? 'char_daru'
            : rawIdx === 8
              ? 'char_mayuri'
              : rawIdx === 9
                ? 'char_suzuha'
                : rawIdx === 10
                  ? 'char_faris'
                  : rawIdx === 11
                    ? 'char_luka'
                    : null;
  const idx = rawIdx % 6;
  const chibiSheet = customSheetKey ? getAsset(customSheetKey) : null;
  if (chibiSheet) {
    // Dynamic 8x3 sheet slicer (supports both legacy 256x96 and HD 3520x1320 sheets)
    const fw = (chibiSheet.naturalWidth || chibiSheet.width) / 8;
    const fh = (chibiSheet.naturalHeight || chibiSheet.height) / 3;
    const isHiRes = fw > 32;
    const drawH = isHiRes ? 32 : 29;
    const drawW = Math.round(drawH * (fw / fh));
    const sxBase = Math.round(cx - drawW / 2);
    if (selected || hovered) {
      const boxBase = Math.round(cx - 8);
      ctx.fillStyle = selected ? 'rgba(255, 190, 85, 0.35)' : 'rgba(92, 225, 230, 0.25)';
      ctx.fillRect(boxBase - 1, Math.round(footY - 3), 18, 5);
      ctx.fillStyle = selected ? '#ffbe55' : '#5ce1e6';
      ctx.fillRect(boxBase, Math.round(footY - 4), 16, 1);
      ctx.fillRect(boxBase, Math.round(footY + 2), 16, 1);
      ctx.fillRect(boxBase - 1, Math.round(footY - 3), 1, 5);
      ctx.fillRect(boxBase + 16, Math.round(footY - 3), 1, 5);
    }

    // Soft pixel ground shadow
    px(ctx, cx - 6, footY - 2, 12, 3, 'rgba(10, 8, 18, 0.42)');

    // 3 rows: 0=front/down, 1=back/up, 2=side/right (flipped for left)
    // HD cols: 0-2 walk, 3-4 sit/type, 5-6 read, 7 standing idle
    const row = facing === 'up' ? 1 : (facing === 'right' || facing === 'left') ? 2 : 0;
    const flipX = facing === 'left';

    let col = isHiRes ? 7 : 1; // standing idle
    if (rawIdx === 12 && drunk) {
      // Full 8-frame Drunken Goddess Reflux drinking & tipsy swaying loop!
      col = Math.floor(t * 5.2) % 8;
    } else if (walking) {
      const cycle = [0, 1, 2, 1];
      col = cycle[Math.floor(t * 9) % 4];
    } else if (reading) {
      col = 5 + (Math.floor(t * 2.4) % 2);
    } else if (typing) {
      col = 3 + (Math.floor(t * 7.5) % 2);
    } else if (seated) {
      col = isHiRes ? 3 : 7;
    }

    const waveHop = waving ? (Math.floor(t * 7) % 2 === 0 ? -2 : 0) : 0;
    // Seated frames sit naturally inside the split office chair (tucked against the desk, mesh backrest covering lower torso)
    const sitOffsetY = seated ? (facing === 'up' ? 1 : 0) : 0;
    const drawY = Math.round(footY - (isHiRes ? 31 : 28) + sitOffsetY + waveHop);

    const isAmadeus = isZero && rawIdx === 0;
    ctx.save();
    ctx.imageSmoothingEnabled = isHiRes;
    if (isHiRes) ctx.imageSmoothingQuality = 'high';
    if (isAmadeus) {
      // Steins;Gate 0 Beta Worldline: Makise Kurisu manifests as Amadeus [Kurisu] AI hologram!
      ctx.globalAlpha = 0.80 + Math.sin(t * 7.5) * 0.06;
    }
    if (flipX) {
      ctx.translate(Math.round(cx), 0);
      ctx.scale(-1, 1);
      ctx.drawImage(chibiSheet, col * fw, row * fh, fw, fh, -Math.round(drawW / 2), drawY, drawW, drawH);
    } else {
      ctx.drawImage(chibiSheet, col * fw, row * fh, fw, fh, sxBase, drawY, drawW, drawH);
    }
    ctx.restore();

    if (isAmadeus) {
      const scanOff = Math.floor(t * 14) % 4;
      ctx.fillStyle = 'rgba(255, 92, 92, 0.24)';
      for (let sy = drawY + 4 + scanOff; sy < drawY + drawH - 3; sy += 4) {
        ctx.fillRect(Math.round(cx - 7), sy, 14, 1);
      }
      const moteY = drawY + 18 - (Math.floor(t * 10) % 14);
      px(ctx, cx + 6, moteY, 1, 1, '#ff7b7b');
      px(ctx, cx - 7, moteY + 3, 1, 1, '#ffcf70');
      ctx.fillStyle = 'rgba(255, 88, 88, 0.32)';
      ctx.fillRect(Math.round(cx - 7), Math.round(footY - 1), 14, 1);
    }

    if (coffee && !walking && !isAmadeus && !(rawIdx === 12 && drunk)) {
      const mx = Math.round(cx + 5);
      const my = drawY + (isHiRes ? 20 : 18);
      if (rawIdx === 12) {
        // Glowing Reflux pink cocktail glass
        px(ctx, mx, my - 1, 3, 4, '#ff6ec7');
        px(ctx, mx + 1, my - 2, 1, 1, '#ffd4f0');
      } else if (steinsGateEnabled && (rawIdx === 6 || rawIdx === 0)) {
        // Iconic crimson Dr Pepper can
        px(ctx, mx, my - 1, 3, 4, '#8f1b2b');
        px(ctx, mx, my - 1, 3, 1, '#d8dee9');
        px(ctx, mx + 1, my + 1, 1, 1, '#f7f3eb');
      } else {
        px(ctx, mx, my, 3, 3, '#f7f3eb');
        px(ctx, mx + 1, my, 1, 1, '#5c3824');
        if (Math.floor(t * 4) % 2 === 0) px(ctx, mx + 1, my - 2, 1, 1, 'rgba(255,255,255,0.65)');
      }
    }
    if (rawIdx === 12 && drunk) {
      // Tipsy pink sparkle bubbles drifting beside Femme Soule!
      const by = drawY + 10 - (Math.floor(t * 9) % 10);
      px(ctx, Math.round(cx + 8), by, 2, 2, '#ff85d4');
      px(ctx, Math.round(cx - 9), by + 4, 2, 2, '#ffd4f0');
    }
    return;
  }

  const sheet = getAsset(`char_${idx}`);
  if (sheet) {
    const sxBase = Math.round(cx - 8);
    if (selected || hovered) {
      ctx.fillStyle = selected ? 'rgba(255, 190, 85, 0.35)' : 'rgba(92, 225, 230, 0.25)';
      ctx.fillRect(sxBase - 1, Math.round(footY - 3), 18, 5);
      ctx.fillStyle = selected ? '#ffbe55' : '#5ce1e6';
      ctx.fillRect(sxBase, Math.round(footY - 4), 16, 1);
      ctx.fillRect(sxBase, Math.round(footY + 2), 16, 1);
      ctx.fillRect(sxBase - 1, Math.round(footY - 3), 1, 5);
      ctx.fillRect(sxBase + 16, Math.round(footY - 3), 1, 5);
    }

    // Soft pixel ground shadow
    px(ctx, sxBase + 2, footY - 2, 12, 3, 'rgba(10, 8, 18, 0.42)');

    // 128x96 sheet: 3 rows (0=down, 1=up, 2=right; flip for left) x 8 cols (16x32 each)
    // cols: 0-2 walk, 3-4 type, 5-6 read, 7 seated idle
    const row = facing === 'up' ? 1 : (facing === 'right' || facing === 'left') ? 2 : 0;
    const flipX = facing === 'left';

    let col = 1; // standing idle
    if (walking) {
      const cycle = [0, 1, 2, 1];
      col = cycle[Math.floor(t * 9) % 4];
    } else if (reading) {
      col = 5 + (Math.floor(t * 2.4) % 2);
    } else if (typing) {
      col = 3 + (Math.floor(t * 7.5) % 2);
    } else if (seated) {
      col = 7;
    }

    const waveHop = waving ? (Math.floor(t * 7) % 2 === 0 ? -2 : 0) : 0;
    const drawY = Math.round(footY - 30 + (seated ? 2 : 0) + waveHop);

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (flipX) {
      ctx.translate(Math.round(cx), 0);
      ctx.scale(-1, 1);
      ctx.drawImage(sheet, col * 16, row * 32, 16, 32, -8, drawY, 16, 32);
    } else {
      ctx.drawImage(sheet, col * 16, row * 32, 16, 32, sxBase, drawY, 16, 32);
    }
    ctx.restore();

    if (coffee && !walking) {
      const mx = sxBase + 13;
      const my = drawY + 18;
      px(ctx, mx, my, 3, 3, '#f7f3eb');
      px(ctx, mx + 1, my, 1, 1, '#5c3824');
      if (Math.floor(t * 4) % 2 === 0) px(ctx, mx + 1, my - 2, 1, 1, 'rgba(255,255,255,0.65)');
    }
    return;
  }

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

export function drawOfficeCat(ctx, cx, cy, state, t, dir = 'right') {
  const petSheet = getAsset('pet_cat');
  if (petSheet) {
    px(ctx, cx - 6, cy - 1, 12, 3, 'rgba(10, 8, 18, 0.35)');
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (state === 'sleep') {
      const col = 3 + (Math.floor(t * 2.2) % 3);
      ctx.drawImage(petSheet, col * 16, 0, 16, 32, Math.round(cx - 8), Math.round(cy - 27), 16, 32);
    } else {
      const col = Math.floor(t * 6) % 3;
      if (dir === 'left') {
        ctx.translate(Math.round(cx), 0);
        ctx.scale(-1, 1);
        ctx.drawImage(petSheet, col * 32, 64, 32, 32, -16, Math.round(cy - 28), 32, 32);
      } else {
        ctx.drawImage(petSheet, col * 32, 64, 32, 32, Math.round(cx - 16), Math.round(cy - 28), 32, 32);
      }
    }
    ctx.restore();
    return;
  }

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

function drawPcSprite(ctx, x, y, screenMode, t, idx = 0) {
  const isOn = screenMode && screenMode !== 'off';
  const frameKey = isOn ? `pc_on_${1 + (Math.floor(t * 3.5 + idx) % 3)}` : 'pc_off';
  const sprite = getAsset(frameKey);
  if (!sprite) return false;
  ctx.drawImage(sprite, Math.round(x), Math.round(y));
  // Subtle status tint over monitor screen glass when active in non-green modes
  if (isOn && screenMode === 'error' && Math.floor(t * 5) % 2 === 0) {
    px(ctx, x + 4, y + 6, 8, 4, 'rgba(255, 70, 80, 0.72)');
  } else if (isOn && screenMode === 'terminal') {
    px(ctx, x + 4, y + 6, 8, 4, 'rgba(255, 180, 60, 0.35)');
  } else if (isOn && (screenMode === 'reading' || screenMode === 'browsing')) {
    px(ctx, x + 4, y + 6, 8, 4, 'rgba(92, 225, 230, 0.32)');
  }
  return true;
}

// Split back-facing office chair (off_chair_warm / off_chair_dark, 32x64 -> 16x32):
//   Tucked under the desk at (cy - 22) so the occupant sits INSIDE the seat rather than on the top rim.
//   Part 1 (drawChairTop,  srcY 0..24 -> h 12): drawn BEHIND seated agent so head/hat/shoulders stay above top rim
//   Part 2 (drawChairBack, srcY 24..64 -> h 20): drawn IN FRONT of seated agent so mesh backrest & armrests cover hips/legs
const CHAIR_SPLIT_SRC_Y = 24;
const CHAIR_SPLIT_DRAW_Y = 12;
const CHAIR_OFFSET_Y = 22;

export function drawChairTop(ctx, cx, cy, accent = '#3b425c') {
  const isWarm = accent === '#5c3b2e' || accent === '#3c5749';
  const chairImg = getAsset(isWarm ? 'off_chair_warm' : 'off_chair_dark');
  if (chairImg) {
    const sw = chairImg.naturalWidth || chairImg.width || 32;
    ctx.drawImage(
      chairImg,
      0, 0, sw, CHAIR_SPLIT_SRC_Y,
      Math.round(cx - 8), Math.round(cy - CHAIR_OFFSET_Y), 16, CHAIR_SPLIT_DRAW_Y,
    );
    return;
  }
  const fallback = getTintedAsset('chair_back', accent, 0.32);
  if (fallback) ctx.drawImage(fallback, Math.round(cx - 8), Math.round(cy - 8));
}

export function drawChairBack(ctx, cx, cy, accent = '#3b425c') {
  const isWarm = accent === '#5c3b2e' || accent === '#3c5749';
  const chairImg = getAsset(isWarm ? 'off_chair_warm' : 'off_chair_dark');
  if (chairImg) {
    const sw = chairImg.naturalWidth || chairImg.width || 32;
    const sh = chairImg.naturalHeight || chairImg.height || 64;
    ctx.drawImage(
      chairImg,
      0, CHAIR_SPLIT_SRC_Y, sw, sh - CHAIR_SPLIT_SRC_Y,
      Math.round(cx - 8), Math.round(cy - CHAIR_OFFSET_Y + CHAIR_SPLIT_DRAW_Y), 16, 32 - CHAIR_SPLIT_DRAW_Y,
    );
  }
}

export function drawChair(ctx, cx, cy, accent = '#3b425c') {
  drawChairTop(ctx, cx, cy, accent);
  drawChairBack(ctx, cx, cy, accent);
}

// ============================================================================
// WING 7: FEMME SOULE'S BAR ("REFLUX BAR" — DRUNKEN GODDESS REFLUX PLUGIN)
// ============================================================================

export function drawBarBackShelf(ctx, x, y, t) {
  // 7x2 tile (112x32) illuminated mahogany liquor shelf + glowing pink neon "REFLUX" sign
  px(ctx, x + 1, y - 8, 110, 34, '#1a0e1b');
  px(ctx, x + 2, y - 7, 108, 32, '#2e1629');
  px(ctx, x + 3, y - 6, 106, 30, '#221020');
  // Neon pink top trim & sign glow
  const glow = 0.72 + Math.sin(t * 3.8) * 0.22;
  ctx.fillStyle = `rgba(255, 110, 199, ${glow.toFixed(2)})`;
  ctx.fillRect(Math.round(x + 30), Math.round(y - 12), 52, 7);
  px(ctx, x + 31, y - 11, 50, 5, '#2b0d24');
  // Pixel neon tube bars ("REFLUX")
  for (let i = 0; i < 6; i++) {
    px(ctx, x + 35 + i * 7, y - 10, 5, 3, i % 2 === 0 ? '#ff6ec7' : '#ffcf86');
  }
  // Two horizontal wooden liquor shelves packed with glowing bottles
  px(ctx, x + 4, y + 6, 104, 2, '#5c303e');
  px(ctx, x + 4, y + 18, 104, 2, '#5c303e');
  const bottleColors = ['#ff5cb8', '#ffcf70', '#70e8ff', '#ff7aa8', '#c780ff', '#ff944d', '#ff5cb8', '#64e38c'];
  for (let row = 0; row < 2; row++) {
    const sy = y + (row === 0 ? 0 : 12);
    for (let i = 0; i < 16; i++) {
      const bx = x + 6 + i * 6;
      const col = bottleColors[(i + row * 3) % bottleColors.length];
      px(ctx, bx, sy + 1, 3, 5, col);
      px(ctx, bx + 1, sy - 1, 1, 2, '#efe6f5');
      px(ctx, bx, sy + 2, 1, 2, 'rgba(255,255,255,0.45)');
    }
  }
}

export function drawBarCounter(ctx, x, y, t, hovered = false) {
  // 7x2 tile (112x32) gothic mahogany bar counter with brass rail, Reflux bottles & warm lamps
  if (hovered) {
    px(ctx, x, y, 112, 32, 'rgba(255, 110, 199, 0.28)');
  }
  px(ctx, x + 2, y + 27, 108, 5, 'rgba(8, 4, 14, 0.48)');
  // Mahogany counter body
  px(ctx, x + 1, y + 4, 110, 25, OUT);
  px(ctx, x + 2, y + 5, 108, 10, '#6a2e42'); // glossy plum-mahogany bar top
  px(ctx, x + 2, y + 5, 108, 2, '#91465e');  // specular rim
  px(ctx, x + 2, y + 15, 108, 13, '#3b1a29'); // front paneled wainscot
  for (let p = 0; p < 5; p++) {
    px(ctx, x + 5 + p * 21, y + 17, 17, 8, '#2b121f');
    px(ctx, x + 6 + p * 21, y + 18, 15, 6, '#4a2134');
  }
  // Brass footrest rail along bottom
  px(ctx, x + 4, y + 26, 104, 2, '#d9a441');
  px(ctx, x + 4, y + 26, 104, 1, '#ffe08a');
  // Glowing pink Reflux elixir bottles + cocktail glasses + silver shaker on counter top
  const pulse = Math.sin(t * 4.5) > 0 ? '#ff9de0' : '#ff5cb8';
  // Left warm bar lamp
  px(ctx, x + 8, y + 1, 6, 4, '#ffcf70');
  px(ctx, x + 10, y + 5, 2, 4, '#d9a441');
  // Center signature glowing pink Reflux bottle & martini glasses
  px(ctx, x + 46, y + 2, 4, 8, '#ff48b0');
  px(ctx, x + 47, y + 0, 2, 2, '#fff0fa');
  px(ctx, x + 47, y + 4, 2, 3, pulse);
  px(ctx, x + 54, y + 5, 5, 4, '#c48cff');
  px(ctx, x + 55, y + 6, 3, 2, '#ff7ac6');
  px(ctx, x + 62, y + 5, 5, 4, '#70e8ff');
  px(ctx, x + 63, y + 6, 3, 2, '#ffe08a');
  // Silver cocktail shaker
  px(ctx, x + 76, y + 3, 4, 7, '#cfd7e1');
  px(ctx, x + 77, y + 2, 2, 1, '#ffffff');
  // Right warm bar lamp
  px(ctx, x + 98, y + 1, 6, 4, '#ffcf70');
  px(ctx, x + 100, y + 5, 2, 4, '#d9a441');
}

export function drawBarStool(ctx, x, y) {
  // 1x1 tile (16x16) velvet swivel bar stool with brass footrest
  px(ctx, x + 3, y + 12, 10, 3, 'rgba(8, 4, 14, 0.42)');
  px(ctx, x + 7, y + 8, 2, 6, '#8f98a6');
  px(ctx, x + 4, y + 11, 8, 1, '#d9a441'); // brass foot ring
  px(ctx, x + 4, y + 13, 8, 2, '#3d3647');
  // Crimson velvet cushioned round seat
  px(ctx, x + 3, y + 3, 10, 6, OUT);
  px(ctx, x + 4, y + 4, 8, 4, '#b83268');
  px(ctx, x + 5, y + 4, 6, 2, '#e3568d');
}

export function drawBarBooth(ctx, x, y) {
  // 3x2 tile (48x32) plush tufted velvet VIP booth sofa
  px(ctx, x + 2, y + 26, 44, 5, 'rgba(8, 4, 14, 0.42)');
  px(ctx, x + 1, y + 4, 46, 24, OUT);
  px(ctx, x + 2, y + 5, 44, 10, '#6e1d45'); // high velvet backrest
  px(ctx, x + 3, y + 6, 42, 3, '#942c5e');  // backrest highlight
  // Vertical velvet tufting channels
  for (let i = 1; i < 4; i++) {
    px(ctx, x + 2 + i * 11, y + 6, 1, 9, '#421029');
  }
  // Plush seat cushion + side armrests
  px(ctx, x + 2, y + 15, 44, 11, '#8c2758');
  px(ctx, x + 4, y + 16, 40, 7, '#a8346b');
  px(ctx, x + 2, y + 12, 4, 14, '#591638');
  px(ctx, x + 42, y + 12, 4, 14, '#591638');
  // Gold stud accents
  px(ctx, x + 3, y + 13, 2, 2, '#e6b85c');
  px(ctx, x + 43, y + 13, 2, 2, '#e6b85c');
}

export function drawBarTable(ctx, x, y, t) {
  // 3x1 tile (48x16) dark cocktail table with flickering candle & pink Reflux bottle
  px(ctx, x + 2, y + 12, 44, 4, 'rgba(8, 4, 14, 0.4)');
  px(ctx, x + 2, y + 2, 44, 11, OUT);
  px(ctx, x + 3, y + 3, 42, 7, '#4a2335');
  px(ctx, x + 3, y + 3, 42, 2, '#69344c');
  px(ctx, x + 3, y + 10, 42, 2, '#29121e');
  // Flickering tabletop candle
  px(ctx, x + 22, y + 4, 4, 4, '#f5ebd6');
  const flame = Math.sin(t * 9 + x) > 0 ? '#fff2a6' : '#ff9e42';
  px(ctx, x + 23, y + 1, 2, 3, flame);
  // Pink Reflux bottle & two glasses
  px(ctx, x + 10, y + 1, 3, 6, '#ff5cb8');
  px(ctx, x + 11, y + 0, 1, 1, '#ffe8f8');
  px(ctx, x + 34, y + 4, 3, 3, '#ff85d4');
  px(ctx, x + 39, y + 4, 3, 3, '#70e8ff');
}

export function drawBarJukebox(ctx, x, y, t, hovered = false) {
  // 2x2 tile (32x32) retro neon jukebox
  if (hovered) {
    px(ctx, x, y, 32, 32, 'rgba(255, 184, 108, 0.30)');
  }
  px(ctx, x + 3, y + 27, 26, 5, 'rgba(8, 4, 14, 0.45)');
  px(ctx, x + 4, y + 2, 24, 27, OUT);
  px(ctx, x + 6, y + 1, 20, 2, OUT);
  // Glowing neon arch tubing
  const neonCols = ['#ff5cb8', '#ffcf70', '#5ce1e6', '#c780ff'];
  const c1 = neonCols[Math.floor(t * 2.5) % neonCols.length];
  const c2 = neonCols[(Math.floor(t * 2.5) + 2) % neonCols.length];
  px(ctx, x + 5, y + 3, 22, 24, '#3d1f2e');
  px(ctx, x + 6, y + 2, 20, 3, c1);
  px(ctx, x + 5, y + 4, 2, 20, c1);
  px(ctx, x + 25, y + 4, 2, 20, c2);
  // Turntable window & gold speaker grille
  px(ctx, x + 9, y + 6, 14, 8, '#1b1124');
  px(ctx, x + 11, y + 7, 10, 6, '#ffdf9e');
  px(ctx, x + 14, y + 8, 4, 4, '#241a2e');
  px(ctx, x + 9, y + 16, 14, 10, '#b88332');
  for (let i = 0; i < 4; i++) {
    px(ctx, x + 10, y + 17 + i * 2, 12, 1, '#4a2b14');
  }
}

export function drawBarBarrel(ctx, x, y) {
  // 1x2 tile (16x32) oak wine barrel + crate of glowing pink bottles
  px(ctx, x + 2, y + 27, 12, 4, 'rgba(8, 4, 14, 0.42)');
  px(ctx, x + 2, y + 10, 12, 18, OUT);
  px(ctx, x + 3, y + 11, 10, 16, '#75462b');
  px(ctx, x + 4, y + 11, 8, 16, '#8f5838');
  px(ctx, x + 3, y + 14, 10, 2, '#c79b42'); // brass barrel hoops
  px(ctx, x + 3, y + 22, 10, 2, '#c79b42');
  // Two pink Reflux bottles perched on top of the barrel
  px(ctx, x + 4, y + 4, 3, 6, '#ff48b0');
  px(ctx, x + 5, y + 3, 1, 1, '#fff0fa');
  px(ctx, x + 9, y + 5, 3, 5, '#ff85d4');
  px(ctx, x + 10, y + 4, 1, 1, '#fff0fa');
}

// ============================================================================
// WING 1: STEINS;GATE FUTURE GADGET LABORATORY (ROOM #001, AKIHABARA)
// Powered by open-source 2D pixel art sprites (SkyOffice MIT / LimeZu 32px ->
// 1:1 sharp rendering on 2x offscreen pixel canvas) + subtle animated glows!
// ============================================================================

export function drawLabWhiteboard(ctx, x, y, t, worldline = 'sg') {
  const isZero = worldline === 'sg0';
  const wb = getAsset(isZero ? 'lab_whiteboard_sg0' : 'lab_whiteboard_sg');
  // Faithful livingroom.png wall above green sofa: round wall clock + space calendar + whiteboard
  // 1. Round vintage wall clock (top-left above sofa)
  px(ctx, x + 3, y + 1, 9, 9, '#2b2220');
  px(ctx, x + 4, y + 2, 7, 7, '#d9d3c3');
  px(ctx, x + 7, y + 3, 1, 3, '#2b2220');
  px(ctx, x + 7, y + 5, 3, 1, '#b84238');
  // 2. Small planet wall calendar right below the clock
  px(ctx, x + 2, y + 12, 11, 13, '#2b2220');
  px(ctx, x + 3, y + 13, 9, 5, '#2b4a6e');
  px(ctx, x + 6, y + 14, 3, 3, '#e3b25a');
  px(ctx, x + 3, y + 18, 9, 6, '#e7e2d4');
  px(ctx, x + 4, y + 20, 7, 1, '#999284');
  px(ctx, x + 4, y + 22, 5, 1, '#999284');
  // 3. Worldline divergence whiteboard (right side over green sofa)
  if (wb) {
    ctx.drawImage(wb, Math.round(x + 15), Math.round(y + 1), 31, 26);
  }
}

export function drawLabSofa(ctx, x, y) {
  // Real open-source tufted Future Gadget Lab sofa - iconic olive lab green + Upa plushie + round blue cushion
  const sofaImg = getTintedAsset('lab_sofa', '#3f7d4a', 0.46) || getAsset('lab_sofa');
  if (sofaImg) {
    px(ctx, x + 2, y + 26, 44, 5, 'rgba(10,8,16,0.34)');
    ctx.drawImage(sofaImg, Math.round(x + 2), Math.round(y), 44, 32);
  } else {
    const fallback = getTintedAsset('sofa_front', '#3f7d4a', 0.5);
    if (fallback) ctx.drawImage(fallback, Math.round(x), Math.round(y));
  }
  // Tiny Upa cushion on left seat + round sky-blue pillow on right (livingroom.png detail)
  px(ctx, x + 9, y + 12, 7, 6, '#231a1c');
  px(ctx, x + 10, y + 13, 5, 4, '#e7ece8');
  px(ctx, x + 11, y + 14, 1, 1, '#231a1c');
  px(ctx, x + 13, y + 14, 1, 1, '#231a1c');
  px(ctx, x + 28, y + 13, 8, 5, '#231a1c');
  px(ctx, x + 29, y + 14, 6, 3, '#6da8ba');
  px(ctx, x + 30, y + 14, 4, 1, '#93ccd9');
}

export function drawLabCoffeeTable(ctx, x, y, t, worldline = 'sg', hovered = false) {
  const isZero = worldline === 'sg0';
  if (hovered) {
    px(ctx, x + 1, y - 1, 46, 17, isZero ? 'rgba(255,82,82,0.38)' : 'rgba(255,156,66,0.38)');
  }
  const tbl = getAsset('lab_coffee_table');
  const drinks = getAsset('lab_drinks');
  if (tbl) {
    ctx.drawImage(tbl, Math.round(x), Math.round(y + 3), 48, 22);
  }
  // Tiny crisp animated Nixie Tube Divergence Meter resting on the wooden coffee table!
  px(ctx, x + 7, y + 6, 16, 5, OUT);
  px(ctx, x + 8, y + 7, 14, 3, '#1a1514');
  const flicker = Math.sin(t * 7.5) > -0.85;
  for (let i = 0; i < 6; i++) {
    px(ctx, x + 9 + i * 2, y + 7, 1, 3, isZero
      ? (flicker ? '#ff4f42' : '#a82222')
      : (flicker ? '#ff9436' : '#c95c16'));
  }
  if (drinks) {
    ctx.drawImage(drinks, Math.round(x + 29), Math.round(y + 2), 14, 14);
  }
}

export function drawLabCrtFridge(ctx, x, y, t, worldline = 'sg', crtChannel = 0, hovered = false) {
  const isZero = worldline === 'sg0';
  if (hovered) {
    px(ctx, x, y, 16, 32, 'rgba(92, 225, 230, 0.35)');
  }
  const fridge = getAsset('lab_fridge');
  const crt = getAsset('lab_crt_tv');
  if (fridge) {
    ctx.drawImage(fridge, Math.round(x), Math.round(y + 1), 16, 31);
  }
  if (crt) {
    // Draw Mr. Braun's retro CRT TV perched right atop the mini-fridge!
    ctx.drawImage(crt, 0, 0, 32, 34, Math.round(x), Math.round(y - 9), 16, 17);
    // Subtle live broadcast screen tint on CRT glass
    const chCols = isZero
      ? ['rgba(70,105,165,0.45)', 'rgba(185,55,75,0.45)', 'rgba(90,105,130,0.42)']
      : ['rgba(92,225,230,0.38)', 'rgba(100,227,140,0.38)', 'rgba(255,190,85,0.38)'];
    ctx.fillStyle = chCols[crtChannel % chCols.length];
    ctx.fillRect(Math.round(x + 3), Math.round(y - 6), 8, 6);
  }
}

export function drawKurisuDesk(ctx, x, y, screenMode, t, worldline = 'sg') {
  const isZero = worldline === 'sg0';
  const desk = getAsset('lab_wood_desk');
  const setup = getAsset('lab_kurisu_setup');
  if (desk) {
    ctx.drawImage(desk, Math.round(x), Math.round(y + 1), 48, 31);
  }
  if (setup) {
    ctx.drawImage(setup, Math.round(x), Math.round(y - 6), 48, 32);
    if (isZero) {
      // Crimson-gold Amadeus [Kurisu] glow pulsing on her laptop screen in S;G 0!
      const pulse = 0.55 + Math.sin(t * 4.5) * 0.22;
      ctx.fillStyle = `rgba(255, 68, 82, ${pulse.toFixed(2)})`;
      ctx.fillRect(Math.round(x + 17), Math.round(y + 4), 10, 6);
    }
  }
}

export function drawPhoneWaveBench(ctx, x, y, t, worldline = 'sg', burst = 0, hovered = false) {
  const isZero = worldline === 'sg0';
  if (hovered) {
    px(ctx, x, y + 1, 48, 30, isZero ? 'rgba(255,107,107,0.32)' : 'rgba(100,227,140,0.38)');
  }
  const desk = getAsset('lab_wood_desk');
  const rig = getAsset('lab_phonewave_rig');
  const ibn = getAsset('lab_ibn5100');
  if (desk) {
    ctx.drawImage(desk, Math.round(x), Math.round(y + 1), 48, 31);
  }
  if (rig) {
    ctx.drawImage(rig, 0, 0, 62, 64, Math.round(x + 1), Math.round(y - 7), 31, 32);
  }
  if (ibn) {
    ctx.drawImage(ibn, Math.round(x + 31), Math.round(y - 9), 16, 32);
  }
  // Subtle animated PhoneWave emerald energy shimmer in Steins;Gate (powered down in S;G 0!)
  if (!isZero) {
    const a = burst > 0 ? 0.72 : (0.28 + Math.sin(t * 4.2) * 0.14);
    ctx.fillStyle = `rgba(88, 255, 165, ${a.toFixed(2)})`;
    ctx.fillRect(Math.round(x + 5), Math.round(y + 3), 10, 6);
    if (burst > 0) {
      px(ctx, x + 7 + (Math.floor(t * 20) % 8), y + 1, 2, 1, '#ffffff');
      px(ctx, x + 22, y + 5 + (Math.floor(t * 16) % 4), 2, 1, '#5ce1e6');
    }
  }
}

export function drawDaruDesk(ctx, x, y, screenMode, t) {
  const desk = getAsset('lab_dark_desk');
  const setup = getAsset('lab_daru_setup');
  if (desk) {
    ctx.drawImage(desk, Math.round(x), Math.round(y + 1), 48, 31);
  }
  if (setup) {
    ctx.drawImage(setup, Math.round(x), Math.round(y - 6), 48, 32);
    // Subtle green terminal activity flicker on Daru's center monitor
    if (Math.floor(t * 5) % 2 === 0) {
      ctx.fillStyle = 'rgba(100, 227, 140, 0.25)';
      ctx.fillRect(Math.round(x + 17), Math.round(y - 1), 11, 7);
    }
  }
}

export function drawLabShelf(ctx, x, y, t) {
  const shelf = getAsset('lab_shelf');
  if (shelf) {
    // Two metal industrial shelving units in the Development Room packed with Future Gadgets (#1-#8)
    ctx.drawImage(shelf, Math.round(x), Math.round(y), 32, 32);
    ctx.drawImage(shelf, Math.round(x + 32), Math.round(y), 32, 32);
  }
  // Iconic large dark spiky orb gadget (Future Gadget #5/#6 prop visible on upper-right rack in lab.jpg)
  px(ctx, x + 46, y + 2, 11, 10, '#18181f');
  px(ctx, x + 47, y + 3, 9, 8, '#2d313b');
  px(ctx, x + 48, y + 4, 3, 3, '#4c5261');
  px(ctx, x + 52, y + 6, 3, 2, '#414755');
  // Small glowing oscilloscope / meter indicator on lower-right rack
  const led = Math.sin(t * 3.5) > 0 ? '#64e38c' : '#ffbd59';
  px(ctx, x + 36, y + 18, 7, 5, '#1d2228');
  px(ctx, x + 37, y + 19, 3, 3, '#2d4b4a');
  px(ctx, x + 41, y + 20, 1, 1, led);
}

export function drawLabBoxes(ctx, x, y) {
  const boxes = getAsset('lab_boxes');
  if (boxes) {
    // Crop the cardboard stack out of the box sheet so it stands tall instead of flattening
    ctx.drawImage(boxes, 0, 0, 32, 48, Math.round(x), Math.round(y - 8), 16, 24);
    return;
  }
  // Fallback: stacked cardboard boxes
  px(ctx, x + 1, y + 8, 14, 7, '#a9814f');
  px(ctx, x + 1, y + 8, 14, 2, '#c09a63');
  px(ctx, x + 3, y + 2, 10, 7, '#97724a');
  px(ctx, x + 3, y + 2, 10, 2, '#b38b5c');
  px(ctx, x + 7, y + 2, 2, 13, '#7a5a38');
}

export function drawLabWallFan(ctx, x, y, t) {
  // Wall-mounted ventilation fan (LimeZu interior sheet), blades shimmering softly
  const fan = getAsset('lab_wall_fan');
  if (fan) {
    ctx.drawImage(fan, Math.round(x), Math.round(y - 12), 16, 16);
    const a = 0.10 + Math.sin(t * 3.4) * 0.06;
    ctx.fillStyle = `rgba(180, 220, 255, ${a.toFixed(2)})`;
    ctx.fillRect(Math.round(x + 4), Math.round(y - 9), 8, 8);
  }
}

export function drawLabCupboard(ctx, x, y) {
  // Tall 2-door glass-front supply locker in Development Room far-left corner (lab.jpg)
  const cab = getTintedAsset('lab_cupboard', '#56645f', 0.55) || getAsset('lab_cupboard');
  if (cab) {
    px(ctx, x + 1, y + 15, 14, 2, 'rgba(12,10,18,0.34)');
    ctx.drawImage(cab, Math.round(x + 1), Math.round(y - 10), 14, 25);
    // Dark metal frame + glass upper panes + pinned lab memo note (lab.jpg detail)
    px(ctx, x + 1, y - 10, 14, 1, '#20242b');
    px(ctx, x + 1, y + 14, 14, 1, '#20242b');
    px(ctx, x + 7, y - 9, 1, 23, '#262d2c');
    px(ctx, x + 3, y - 7, 3, 9, '#758a8c');
    px(ctx, x + 9, y - 7, 4, 9, '#697e80');
    px(ctx, x + 3, y - 4, 3, 4, '#e6e0cc');
    px(ctx, x + 5, y + 5, 1, 3, '#171b21');
    px(ctx, x + 9, y + 5, 1, 3, '#171b21');
  }
}

export function drawLabSteelDoor(ctx, x, y) {
  // Heavy steel entry door "001" with breaker/intercom box above it (livingroom.png right)
  const door = getTintedAsset('lab_steel_door', '#5b6672', 0.45) || getAsset('lab_steel_door');
  // Electrical breaker box & intercom mounted above the door lintel
  px(ctx, x + 6, y - 6, 18, 6, '#2a2e33');
  px(ctx, x + 7, y - 5, 16, 4, '#c7ccd1');
  px(ctx, x + 9, y - 4, 4, 2, '#5a636e');
  px(ctx, x + 15, y - 4, 6, 2, '#8b959e');
  if (door) {
    ctx.drawImage(door, Math.round(x + 2), Math.round(y + 1), 14, 31);
    ctx.drawImage(door, Math.round(x + 16), Math.round(y + 1), 14, 31);
    // Riveted steel frame + Room 001 nameplate + door latch
    px(ctx, x + 2, y + 1, 28, 2, '#3a4148');
    px(ctx, x + 12, y + 8, 8, 5, '#20242c');
    px(ctx, x + 13, y + 9, 6, 3, '#0d0f12');
    px(ctx, x + 5, y + 17, 2, 3, '#cfd7e1');
  }
}

export function drawLabKitchenette(ctx, x, y, t) {
  // Compact 2-tile (32px) kitchenette alcove: white upper cabinet, sink, tap, kettle & trash bin (livingroom.png far right)
  const counter = getAsset('lab_counter');
  if (counter) {
    ctx.drawImage(counter, Math.round(x), Math.round(y + 16), 32, 16);
  } else {
    px(ctx, x, y + 16, 32, 16, '#cfd5d4');
  }
  // White hanging upper cupboards over the sink
  const cab = getAsset('lab_cupboard');
  if (cab) {
    ctx.drawImage(cab, Math.round(x + 2), Math.round(y - 2), 13, 18);
    ctx.drawImage(cab, Math.round(x + 17), Math.round(y - 2), 13, 18);
  }
  // Stainless sink basin recessed into the counter + tap
  px(ctx, x + 9, y + 17, 14, 8, '#aeb7c2');
  px(ctx, x + 10, y + 18, 12, 6, '#5b6570');
  px(ctx, x + 11, y + 19, 10, 4, '#39424c');
  px(ctx, x + 15, y + 12, 2, 7, '#cfd7e1');
  px(ctx, x + 16, y + 12, 3, 2, '#cfd7e1');
  // Small kettle on right & grey pedal bin on left edge (livingroom.png detail)
  px(ctx, x + 24, y + 13, 6, 5, '#d5dae2');
  px(ctx, x + 25, y + 12, 4, 1, '#eef1f5');
  px(ctx, x + 1, y + 20, 6, 11, '#2a2e33');
  px(ctx, x + 2, y + 21, 4, 9, '#8b969e');
  px(ctx, x + 2, y + 20, 4, 2, '#b3bdc4');
}

export function drawLabBathCurtain(ctx, x, y, t) {
  // Pink-purple bathroom curtain hanging on the right wall, gently swaying
  const cur = getTintedAsset('lab_bath_curtain', '#d489b8', 0.42) || getAsset('lab_bath_curtain');
  const sway = Math.sin(t * 1.4) > 0 ? 1 : 0;
  // Curtain rail bolted to the right-hand partition wall
  px(ctx, x + 1, y - 3, 15, 1, '#6e5a68');
  px(ctx, x + 15, y - 4, 2, 2, '#4a3d46');
  if (cur) {
    ctx.drawImage(cur, Math.round(x + 1 + sway), Math.round(y), 18, 42);
  }
}

export function drawLabVacuum(ctx, x, y, t) {
  // Strange vacuum bot idling in the corner (cleaning trolley sprite)
  const vac = getAsset('lab_cleaning_trolley');
  px(ctx, x + 2, y + 8, 13, 4, 'rgba(10,8,16,0.34)');
  if (vac) {
    ctx.drawImage(vac, Math.round(x + 1), Math.round(y - 6), 15, 34);
  }
  const blink = Math.floor(t * 2) % 7 === 0;
  px(ctx, x + 5, y + 5, 2, blink ? 1 : 2, '#1a1514');
  px(ctx, x + 10, y + 5, 2, blink ? 1 : 2, '#1a1514');
}

// ============================================================================
// WING 1: ARCHITECT / LEAD SUITE FURNITURE (legacy helpers)
// ============================================================================

function drawWarmDeskLamp(ctx, x, y, t) {
  // Tiny cozy brass indie desk lamp with warm glowing shade
  px(ctx, x + 1, y + 6, 4, 2, '#5c3c24');
  px(ctx, x + 2, y + 3, 2, 3, '#d9a441');
  px(ctx, x, y + 1, 6, 3, OUT);
  px(ctx, x + 1, y + 2, 4, 2, '#ffbd59');
  px(ctx, x + 2, y + 2, 2, 1, Math.sin(t * 2.5 + x) > -0.5 ? '#fff3cc' : '#ffdf80');
}

export function drawExecutiveDesk(ctx, x, y, screenMode, t) {
  const deskImg = getTintedAsset('desk_front', '#4a2010', 0.34);
  if (deskImg) {
    px(ctx, x + 2, y + 27, 44, 5, 'rgba(18,10,10,0.38)');
    ctx.drawImage(deskImg, Math.round(x), Math.round(y));
    drawPcSprite(ctx, x + 6, y - 5, screenMode || 'planning', t, 0);
    drawPcSprite(ctx, x + 24, y - 5, screenMode, t, 1);
    const coffeeImg = getAsset('coffee');
    if (coffeeImg) ctx.drawImage(coffeeImg, Math.round(x + 34), Math.round(y + 7));
    drawWarmDeskLamp(ctx, x + 39, y + 7, t);
    return;
  }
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
  const deskImg = getTintedAsset('desk_front', '#e8cfa6', 0.22);
  if (deskImg) {
    px(ctx, x + 2, y + 27, 44, 5, 'rgba(8,6,16,0.35)');
    ctx.drawImage(deskImg, Math.round(x), Math.round(y));
    // Crisp architectural blueprint sheet resting on top of the wooden drafting desk
    px(ctx, x + 5, y + 12, 26, 11, '#1d56a8');
    px(ctx, x + 6, y + 13, 24, 9, '#286fd1');
    px(ctx, x + 8, y + 14, 10, 1, '#d9edff');
    px(ctx, x + 8, y + 14, 1, 6, '#d9edff');
    px(ctx, x + 18, y + 14, 1, 6, '#d9edff');
    px(ctx, x + 8, y + 19, 11, 1, '#d9edff');
    px(ctx, x + 21, y + 15, 7, 5, '#d9edff');
    px(ctx, x + 22, y + 16, 5, 3, '#286fd1');
    px(ctx, x + 34, y + 13, 8, 3, '#e3f1ff');
    px(ctx, x + 34, y + 18, 9, 2, '#ffbe55');
    return;
  }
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
  const wb = getAsset('whiteboard');
  const paint = getAsset('painting_small_1');
  if (wb) {
    ctx.drawImage(wb, Math.round(x + 4), Math.round(y + 1));
    if (paint) ctx.drawImage(paint, Math.round(x + 38), Math.round(y + 1));
    ctx.drawImage(wb, Math.round(x + 52), Math.round(y + 1));
    return;
  }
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
// ============================================================================
// WING 2: EXPLORE / RESEARCH LAB FURNITURE (Open-source SkyOffice / LimeZu)
// ============================================================================

export function drawCorkboard(ctx, x, y) {
  const cork = getAsset('off_corkboard');
  const pin = getAsset('lab_pinboard');
  const wb = getAsset('lab_whiteboard_sg');
  if (cork) ctx.drawImage(cork, Math.round(x + 2), Math.round(y + 5), 32, 18);
  if (pin) ctx.drawImage(pin, Math.round(x + 36), Math.round(y + 2), 16, 22);
  if (wb) ctx.drawImage(wb, Math.round(x + 52), Math.round(y), 28, 28);
}

export function drawResearchDesk(ctx, x, y, screenMode, t) {
  const desk = getAsset('lab_wood_desk');
  const setup = getAsset('off_coding_setup');
  const globe = getAsset('off_globe');
  if (desk) ctx.drawImage(desk, Math.round(x), Math.round(y + 1), 48, 31);
  if (setup) ctx.drawImage(setup, 0, 0, 66, 64, Math.round(x + 2), Math.round(y - 6), 33, 32);
  if (globe) ctx.drawImage(globe, Math.round(x + 33), Math.round(y - 10), 15, 30);
}

export function drawBookshelf(ctx, x, y) {
  const shelf = getAsset('off_bookshelf') || getAsset('double_bookshelf');
  if (shelf) {
    ctx.drawImage(shelf, Math.round(x), Math.round(y - 12), 32, 44);
  }
}

export function drawFilingCabinet(ctx, x, y) {
  const cab = getAsset('off_filing_cabinet');
  if (cab) {
    ctx.drawImage(cab, Math.round(x + 2), Math.round(y - 2), 16, 32);
    ctx.drawImage(cab, Math.round(x + 16), Math.round(y - 2), 16, 32);
  }
}

// ============================================================================
// WING 3: DEVOPS / SERVER BUNKER FURNITURE (Open-source SkyOffice / LimeZu)
// ============================================================================

export function drawTelemetryWall(ctx, x, y, active, t) {
  const mon = getAsset('off_telemetry_wall');
  if (mon) {
    ctx.drawImage(mon, Math.round(x + 4), Math.round(y - 2), 34, 34);
    ctx.drawImage(mon, Math.round(x + 42), Math.round(y - 2), 34, 34);
    // Subtle live telemetry LED bars inside the dark LimeZu widescreen glass
    const speed = active ? 6 : 2;
    const cols = ['#64e38c', '#5ce1e6', '#ffbe55', '#64e38c', '#ff9248'];
    for (let i = 0; i < 5; i++) {
      const h = 3 + Math.floor((Math.sin(t * speed + i * 1.2) + 1) * 4);
      px(ctx, x + 9 + i * 5, y + 20 - h, 3, h, cols[i]);
    }
    const barW = 6 + (Math.floor(t * (active ? 8 : 3)) % 14);
    px(ctx, x + 48, y + 12, barW, 2, '#64e38c');
    px(ctx, x + 48, y + 16, 18, 2, '#5ce1e6');
    px(ctx, x + 48, y + 20, 12, 2, '#ffbe55');
  }
}

export function drawOpsConsole(ctx, x, y, screenMode, t) {
  const desk = getAsset('lab_dark_desk');
  const setup = getAsset('off_ops_setup');
  if (desk) ctx.drawImage(desk, Math.round(x), Math.round(y + 1), 48, 31);
  if (setup) ctx.drawImage(setup, Math.round(x), Math.round(y - 6), 48, 32);
}

export function drawServerRack(ctx, x, y, active, t, idx = 0) {
  const rack = getAsset('off_server_rack');
  if (rack) {
    ctx.drawImage(rack, Math.round(x + 3), Math.round(y - 10), 26, 42);
    const speed = active ? 9 : 2.5;
    for (let i = 0; i < 3; i++) {
      const on1 = Math.floor(t * speed + i * 2 + idx * 3) % 3 !== 0;
      const on2 = Math.floor(t * (speed * 1.3) + i * 5 + idx) % 2 === 0;
      px(ctx, x + 22, y + 4 + i * 5, 1, 1, on1 ? '#64e38c' : '#1f422b');
      px(ctx, x + 24, y + 4 + i * 5, 1, 1, on2 ? (active ? '#ffbe55' : '#5ce1e6') : '#243547');
    }
  }
}

export function drawUpsRack(ctx, x, y, t) {
  const ups = getAsset('off_ups_rack');
  if (ups) {
    ctx.drawImage(ups, Math.round(x + 2), Math.round(y - 4), 16, 32);
    ctx.drawImage(ups, Math.round(x + 15), Math.round(y - 4), 16, 32);
    px(ctx, x + 9, y + 6, 2, 1, Math.floor(t * 3) % 2 ? '#64e38c' : '#245233');
    px(ctx, x + 22, y + 6, 2, 1, '#5ce1e6');
  }
}

// ============================================================================
// WING 4: CODING STUDIO FURNITURE (Open-source SkyOffice / LimeZu)
// ============================================================================

export function drawCodingDesk(ctx, x, y, screenMode, t) {
  const desk = getAsset('off_coding_desk');
  const setup = getAsset('off_coding_setup');
  if (desk) ctx.drawImage(desk, Math.round(x), Math.round(y + 1), 48, 31);
  if (setup) ctx.drawImage(setup, Math.round(x), Math.round(y - 6), 48, 32);
}

export function drawMiniFridge(ctx, x, y, t) {
  const fridge = getAsset('off_mini_fridge');
  if (fridge) {
    ctx.drawImage(fridge, Math.round(x - 4), Math.round(y), 24, 32);
  }
}

export function drawNeonSign(ctx, x, y, t) {
  const sign = getAsset('lab_pinboard');
  if (sign) {
    ctx.drawImage(sign, Math.round(x + 8), Math.round(y - 2), 16, 16);
  }
}

// ============================================================================
// WING 5: QA & REVIEW LAB FURNITURE (Open-source SkyOffice / LimeZu)
// ============================================================================

export function drawQaBench(ctx, x, y, screenMode, t) {
  const desk = getAsset('off_qa_desk');
  const setup = getAsset('off_ops_setup');
  if (desk) ctx.drawImage(desk, Math.round(x), Math.round(y + 1), 48, 31);
  if (setup) ctx.drawImage(setup, Math.round(x), Math.round(y - 6), 48, 32);
}

export function drawDeviceRack(ctx, x, y, t) {
  const rack = getAsset('off_device_rack');
  if (rack) {
    ctx.drawImage(rack, Math.round(x), Math.round(y), 32, 32);
  }
}

export function drawBugBoard(ctx, x, y) {
  const board = getAsset('off_bug_board');
  if (board) {
    ctx.drawImage(board, Math.round(x), Math.round(y + 4), 16, 24);
  }
}

// ============================================================================
// WING 6: CAFE & COZY LOUNGE FURNITURE (Open-source SkyOffice / LimeZu)
// ============================================================================

export function drawCoffeeBar(ctx, x, y, t) {
  const counter = getAsset('off_coffee_counter');
  const espresso = getAsset('off_espresso');
  const coffeeImg = getAsset('coffee');
  const potImg = getAsset('pot');
  if (counter) {
    ctx.drawImage(counter, Math.round(x), Math.round(y), 48, 32);
    ctx.drawImage(counter, 48, 0, 48, 64, Math.round(x + 40), Math.round(y), 24, 32);
  }
  if (espresso) ctx.drawImage(espresso, Math.round(x + 5), Math.round(y - 12), 16, 32);
  if (coffeeImg) ctx.drawImage(coffeeImg, Math.round(x + 26), Math.round(y + 2));
  if (potImg) ctx.drawImage(potImg, Math.round(x + 44), Math.round(y + 2));
}

export function drawSofa(ctx, x, y) {
  const sofa = getAsset('off_lounge_sofa');
  if (sofa) {
    ctx.drawImage(sofa, Math.round(x + 2), Math.round(y), 44, 32);
  }
}

export function drawArcade(ctx, x, y, t, style = 'blaster', hovered = false) {
  const tintMap = {
    pokemon: { hover: '#ff6b6b', tint: '#d93848', alpha: 0.28 },
    blaster: { hover: '#5ce1e6', tint: '#5c42b8', alpha: 0.24 },
    snake:   { hover: '#64e38c', tint: '#289c64', alpha: 0.26 },
  };
  const cfg = tintMap[style] || tintMap.blaster;
  if (hovered) {
    px(ctx, x + 5, y - 2, 22, 34, cfg.hover);
  }
  const key = style === 'snake' ? 'off_arcade_2' : 'off_arcade_1';
  const cab = getTintedAsset(key, cfg.tint, cfg.alpha) || getAsset(key);
  if (cab) {
    ctx.drawImage(cab, Math.round(x + 6), Math.round(y - 2), 20, 34);
    // Subtle live screen glow on the real LimeZu arcade CRT!
    const pulse = 0.25 + Math.sin(t * 5 + x) * 0.14;
    ctx.fillStyle = style === 'snake'
      ? `rgba(100, 227, 140, ${pulse.toFixed(2)})`
      : style === 'pokemon'
        ? `rgba(255, 107, 107, ${pulse.toFixed(2)})`
        : `rgba(92, 225, 230, ${pulse.toFixed(2)})`;
    ctx.fillRect(Math.round(x + 9), Math.round(y + 9), 14, 7);
  }
}

export function drawArcadeNeonSign(ctx, x, y, t) {
  // Glowing 64x14 retro "ARCADE" neon marquee above the Cafe Lounge arcade bank
  const glow = Math.sin(t * 3.6) > -0.65;
  const cMain = glow ? '#ff6b9d' : '#a83e64';
  const cAlt = glow ? '#5ce1e6' : '#317b80';
  const cGold = glow ? '#ffcf56' : '#9c782c';

  px(ctx, x + 2, y + 1, 60, 12, OUT);
  px(ctx, x + 3, y + 2, 58, 10, '#161126');
  px(ctx, x + 3, y + 2, 58, 1, cAlt);
  px(ctx, x + 3, y + 11, 58, 1, cMain);

  const letters = {
    A: ['0110', '1001', '1111', '1001', '1001'],
    R: ['1110', '1001', '1110', '1010', '1001'],
    C: ['0111', '1000', '1000', '1000', '0111'],
    D: ['1110', '1001', '1001', '1001', '1110'],
    E: ['1111', '1000', '1110', '1000', '1111'],
  };
  const word = 'ARCADE';
  const colors = [cGold, cMain, cAlt, cGold, cMain, cAlt];
  const startX = x + 13;
  const startY = y + 4;
  for (let i = 0; i < word.length; i++) {
    const glyph = letters[word[i]];
    const col = colors[i];
    const lx = startX + i * 6;
    for (let gy = 0; gy < glyph.length; gy++) {
      for (let gx = 0; gx < glyph[gy].length; gx++) {
        if (glyph[gy][gx] === '1') {
          px(ctx, lx + gx, startY + gy, 1, 1, col);
        }
      }
    }
  }
  px(ctx, x + 7, y + 6, 2, 2, cGold);
  px(ctx, x + 55, y + 6, 2, 2, cGold);
}

export function drawPlant(ctx, x, y, t) {
  const variants = ['off_plant_1', 'off_plant_2'];
  const key = variants[Math.abs(Math.round(x / 16) + Math.round(y / 16)) % variants.length];
  const plantImg = getAsset(key) || getAsset('plant_1');
  if (plantImg) {
    ctx.drawImage(plantImg, Math.round(x), Math.round(y), 16, 32);
  }
}

// ============================================================================
// CLAUDE CRAB (CLAWD) HQ LOGO EMBLEM & MINI PLUSHIE
// ============================================================================

export function drawClawdLogoPlaque(ctx, x, y, t) {
  // 22x20 brass-framed pixel-art Clawd HQ wall emblem
  px(ctx, x, y, 22, 20, OUT);
  px(ctx, x + 1, y + 1, 20, 18, '#d9a441'); // gold/brass pixel frame
  px(ctx, x + 2, y + 2, 18, 16, '#1f1b30'); // dark slate backdrop
  px(ctx, x + 2, y + 2, 18, 1, '#362f52');

  const bob = Math.sin(t * 2.4) > 0.75 ? -1 : 0;
  const cx = x + 4;
  const cy = y + 5 + bob;

  // Outline & body
  px(ctx, cx + 1, cy, 12, 7, OUT);
  px(ctx, cx + 2, cy + 1, 10, 5, '#d97757');
  px(ctx, cx + 2, cy + 1, 10, 1, '#f09373'); // top highlight
  px(ctx, cx + 2, cy + 5, 10, 1, '#b5583a'); // bottom shade
  // Side claw arms
  px(ctx, cx, cy + 2, 2, 3, OUT);
  px(ctx, cx, cy + 3, 2, 1, '#d97757');
  px(ctx, cx + 12, cy + 2, 2, 3, OUT);
  px(ctx, cx + 12, cy + 3, 2, 1, '#d97757');

  // Blinking pixel eyes!
  const blink = Math.floor(t * 2) % 9 === 0 && (t % 0.5) < 0.14;
  if (!blink) {
    px(ctx, cx + 4, cy + 2, 1, 2, '#171324');
    px(ctx, cx + 9, cy + 2, 1, 2, '#171324');
  } else {
    px(ctx, cx + 4, cy + 3, 1, 1, '#171324');
    px(ctx, cx + 9, cy + 3, 1, 1, '#171324');
  }

  // 4 stubby crab legs
  px(ctx, cx + 2, cy + 6, 1, 2, '#d97757');
  px(ctx, cx + 4, cy + 6, 1, 2, '#d97757');
  px(ctx, cx + 9, cy + 6, 1, 2, '#d97757');
  px(ctx, cx + 11, cy + 6, 1, 2, '#d97757');
}

export function drawClawdMatEmblem(ctx, cx, cy) {
  // Subtle coral Clawd crab icon woven onto the Entrance Foyer welcome mat
  const x = Math.round(cx - 5);
  const y = Math.round(cy - 3);
  px(ctx, x + 1, y, 8, 4, '#d97757');
  px(ctx, x, y + 1, 1, 2, '#d97757');
  px(ctx, x + 9, y + 1, 1, 2, '#d97757');
  px(ctx, x + 3, y + 1, 1, 2, '#3b2b20');
  px(ctx, x + 6, y + 1, 1, 2, '#3b2b20');
  px(ctx, x + 1, y + 4, 1, 1, '#d97757');
  px(ctx, x + 3, y + 4, 1, 1, '#d97757');
  px(ctx, x + 6, y + 4, 1, 1, '#d97757');
  px(ctx, x + 8, y + 4, 1, 1, '#d97757');
}

// ============================================================================
// ANTIGRAVITY (AGY) HQ LOGO EMBLEM & WELCOME MAT ICON
// ============================================================================

export function drawAgyLogoPlaque(ctx, x, y, t) {
  // 22x20 sleek titanium-cyan framed pixel-art AGY HQ wall emblem
  px(ctx, x, y, 22, 20, OUT);
  px(ctx, x + 1, y + 1, 20, 18, '#5ce1e6'); // cyan pixel frame
  px(ctx, x + 1, y + 1, 20, 2, '#a8f9ff');
  px(ctx, x + 2, y + 2, 18, 16, '#12192e'); // deep space slate backdrop
  px(ctx, x + 2, y + 2, 18, 1, '#253663');

  const hover = Math.sin(t * 2.6) > 0.4 ? -1 : 0;
  const cx = x + 11;
  const cy = y + 10 + hover;

  // Orbiting micro-stars
  if (Math.floor(t * 2.5) % 2 === 0) {
    px(ctx, x + 4, y + 5, 1, 1, '#b388ff');
    px(ctx, x + 17, y + 14, 1, 1, '#6ea8ff');
  } else {
    px(ctx, x + 17, y + 5, 1, 1, '#6ea8ff');
    px(ctx, x + 4, y + 14, 1, 1, '#b388ff');
  }

  // 4-point Antigravity star crystal
  px(ctx, cx - 1, cy - 5, 2, 10, '#4f8cff');
  px(ctx, cx - 5, cy - 1, 10, 2, '#4f8cff');
  px(ctx, cx - 2, cy - 3, 4, 6, '#5ce1e6');
  px(ctx, cx - 3, cy - 2, 6, 4, '#5ce1e6');
  px(ctx, cx - 1, cy - 2, 2, 4, '#a8f9ff');
  px(ctx, cx - 2, cy - 1, 4, 2, '#a8f9ff');
  px(ctx, cx - 1, cy - 1, 2, 2, '#ffffff');
}

export function drawAgyMatEmblem(ctx, cx, cy) {
  // Woven electric-cyan Antigravity 4-point star emblem on the Entrance Foyer welcome mat
  const x = Math.round(cx);
  const y = Math.round(cy);
  px(ctx, x - 1, y - 3, 2, 7, '#4f8cff');
  px(ctx, x - 4, y, 8, 1, '#4f8cff');
  px(ctx, x - 2, y - 1, 4, 3, '#5ce1e6');
  px(ctx, x - 1, y, 2, 1, '#d9faff');
}

// ============================================================================
// OPENCODE HQ LOGO EMBLEM & WELCOME MAT ICON
// ============================================================================

export function drawOpencodeLogoPlaque(ctx, x, y, t) {
  // 22x20 violet-framed pixel-art OpenCode terminal emblem
  px(ctx, x, y, 22, 20, OUT);
  px(ctx, x + 1, y + 1, 20, 18, '#a78bfa');
  px(ctx, x + 1, y + 1, 20, 2, '#e9ddff');
  px(ctx, x + 2, y + 2, 18, 16, '#171226');
  px(ctx, x + 2, y + 2, 18, 1, '#332a52');

  const blink = Math.floor(t * 1.8) % 2 === 0;
  if (blink) {
    px(ctx, x + 4, y + 5, 1, 1, '#cdb8ff');
    px(ctx, x + 17, y + 4, 1, 1, '#8f74ff');
  }

  // Terminal window with violet title bar
  px(ctx, x + 5, y + 5, 12, 10, '#0a0714');
  px(ctx, x + 5, y + 5, 12, 2, '#a78bfa');
  px(ctx, x + 6, y + 5, 1, 2, '#e9ddff');
  px(ctx, x + 8, y + 5, 1, 2, '#e9ddff');

  // Prompt chevron + underscore
  px(ctx, x + 7, y + 9, 1, 1, '#d8c7ff');
  px(ctx, x + 8, y + 10, 1, 1, '#d8c7ff');
  px(ctx, x + 7, y + 11, 1, 1, '#d8c7ff');
  px(ctx, x + 10, y + 11, 4, 1, '#b79bff');
  if (blink) px(ctx, x + 10, y + 12, 2, 1, '#7c5cf0');
}

export function drawOpencodeMatEmblem(ctx, cx, cy) {
  // Woven violet terminal prompt emblem on the Entrance Foyer welcome mat
  const x = Math.round(cx);
  const y = Math.round(cy);
  px(ctx, x - 3, y - 1, 1, 1, '#cdb8ff');
  px(ctx, x - 2, y, 1, 1, '#cdb8ff');
  px(ctx, x - 3, y + 1, 1, 1, '#cdb8ff');
  px(ctx, x, y + 1, 4, 1, '#a78bfa');
}

// ============================================================================
// CAFE LOUNGE INTERACTIVE PIXEL FISH TANK (48x32 = 3x2 tiles)
// ============================================================================

export function drawFishTank(ctx, x, y, t, hovered = false, fishList = []) {
  // Drop shadow on lounge carpet
  px(ctx, x + 2, y + 29, 44, 4, 'rgba(8, 6, 16, 0.45)');

  // Hover glow highlight frame
  if (hovered) {
    px(ctx, x, y - 2, 48, 33, '#5ce1e6');
  }

  // Wooden aquarium stand cabinet (lower half)
  px(ctx, x + 2, y + 20, 44, 11, OUT);
  px(ctx, x + 3, y + 21, 42, 9, '#5c3a24');
  px(ctx, x + 3, y + 21, 42, 2, '#7d5034');
  px(ctx, x + 5, y + 24, 17, 5, '#472b19');
  px(ctx, x + 26, y + 24, 17, 5, '#472b19');
  px(ctx, x + 19, y + 26, 2, 1, '#ffbe55');
  px(ctx, x + 27, y + 26, 2, 1, '#ffbe55');

  // Glass tank frame & hood (upper half, slightly taller for depth)
  px(ctx, x + 1, y - 1, 46, 22, OUT);
  px(ctx, x + 2, y, 44, 3, '#252136'); // hood
  px(ctx, x + 6, y + 2, 36, 1, hovered ? '#a8f9ff' : '#5ce1e6'); // overhead tank LED

  // Glowing ocean water interior (42x16)
  const wx = x + 3;
  const wy = y + 3;
  px(ctx, wx, wy, 42, 16, '#0e3c5c');
  px(ctx, wx, wy, 42, 5, '#195f85');
  px(ctx, wx, wy + 13, 42, 3, '#c9a46d'); // sandy bottom
  px(ctx, wx, wy + 13, 42, 1, '#e0bf89');

  // Mini swaying green kelp + coral inside tank
  const kSway = Math.sin(t * 2.4) > 0 ? 1 : 0;
  px(ctx, wx + 3 + kSway, wy + 7, 2, 6, '#39a86b');
  px(ctx, wx + 37 - kSway, wy + 8, 2, 5, '#2b8a57');
  px(ctx, wx + 13, wy + 10, 4, 3, '#ff7a59');
  px(ctx, wx + 29, wy + 10, 5, 3, '#b388ff');

  // Tiny animated pixel fish swimming inside the lounge tank!
  const colors = fishList.length > 0
    ? fishList.slice(0, 5).map((f) => {
        if (f.species === 'clownfish') return '#ff7a2f';
        if (f.species === 'neon_tetra') return '#45f0ff';
        if (f.species === 'goldfish') return '#ffbe3b';
        if (f.species === 'pufferfish') return '#f0c954';
        if (f.species === 'betta') return '#b388ff';
        if (f.species === 'turtle') return '#64e38c';
        if (f.species === 'jellyfish') return '#ff99d6';
        if (f.species === 'crayfish') return '#2e8bff';
        if (f.species === 'shrimp') return '#ff4757';
        if (f.species === 'angelfish') return '#dce8f2';
        if (f.species === 'koi') return '#ff6348';
        if (f.species === 'seahorse') return '#f5b041';
        if (f.species === 'axolotl') return '#ffb59e';
        return '#5ce1e6';
      })
    : ['#ff7a2f', '#45f0ff', '#ffbe3b'];

  colors.forEach((col, i) => {
    const speed = 0.55 + (i % 3) * 0.22;
    const raw = (Math.sin(t * speed + i * 1.9) + 1) * 0.5;
    const fx = wx + 4 + Math.round(raw * 31);
    const fy = wy + 3 + (i % 3) * 3 + Math.round(Math.sin(t * 3 + i) * 0.8);
    px(ctx, fx, fy, 3, 2, col);
    px(ctx, fx + (Math.cos(t * speed + i * 1.9) >= 0 ? -1 : 3), fy, 1, 2, col);
  });

  // Mini rising bubbles
  const b1 = Math.floor(t * 6) % 10;
  const b2 = Math.floor(t * 6 + 5) % 10;
  px(ctx, wx + 7, wy + 11 - b1, 1, 1, '#a8f9ff');
  px(ctx, wx + 33, wy + 11 - b2, 1, 1, '#ffffff');

  // Glass reflection shimmer lines
  px(ctx, wx + 1, wy + 1, 1, 11, 'rgba(255,255,255,0.22)');
  px(ctx, wx + 3, wy + 2, 1, 5, 'rgba(255,255,255,0.14)');
}
