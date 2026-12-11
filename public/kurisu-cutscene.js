// C:\Users\lamng\claude-agent-office\public\kurisu-cutscene.js
// JavaScript (ESM) / kurisu-cutscene.js / Browser / claude-agent-office
// Official Steins;Gate Visual Novel (huke) animated Makise Kurisu cutscene (original jacket Kurisu + lip-sync!)
// synced directly to real Asami Imai Japanese Blu-ray movie voice from Steins;Gate: Load Region of Déjà Vu!

import { getAsset } from './asset-loader.js';

const AUDIO_BGM       = './assets/audio/gate_of_steiner.mp3';
const AUDIO_KYOUMA    = './assets/audio/kurisu_movie_kyouma.mp3';
const AUDIO_MANIFESTO = './assets/audio/kurisu_movie_manifesto.mp3';
const AUDIO_MADSCI    = './assets/audio/kurisu_movie_madsci.mp3';
const AUDIO_LAUGH     = './assets/audio/kurisu_main.mp3';
const AUDIO_DRPEPPER  = './assets/audio/kurisu_movie_drpepper.mp3';
const AUDIO_WARM      = './assets/audio/kurisu_movie_warm.mp3';

function buildScript(isZero) {
  return [
    {
      vnPre: 'vn_kurisu_sided_blush',
      vn: 'vn_kurisu_kyouma',
      anim: 'reveal',
      dur: 5.3,
      clip: AUDIO_KYOUMA,
      jp: isZero
        ? '[Amadeus]: Watashi wa... HOUOUIN KYOUMA DA!!'
        : 'Watashi wa... HOUOUIN KYOUMA DA!!',
      en: isZero
        ? '[Amadeus Kurisu]: I am... HOUOUIN KYOUMA!!'
        : 'I am... HOUOUIN KYOUMA!!',
      tag: isZero ? 'AMADEUS · KYOUMA!!' : 'HOUOUIN KYOUMA!!',
      accent: '#ff7a9e',
      speedlines: false,
      revealAt: 2.85,
      shake: 0,
      flash: 0.25,
      zoom: 1.0,
    },
    {
      vn: 'vn_kurisu_kyouma',
      anim: 'kyouma',
      dur: 10.8,
      clip: AUDIO_MANIFESTO,
      jp: 'Waga mokuteki wa sekai no shihai kouzou no henkaku! Kono Mirai Gadget Kenkyuujo wa kono sekai wo konton e to makikomu hatsumei wo shinakute wa naranai!!',
      en: 'My goal is to overturn the ruling structure of this world! This Future Gadget Lab must create inventions that plunge the world into chaos!!',
      tag: 'FUTURE GADGET LAB',
      accent: '#ff9ec2',
      speedlines: true,
      shake: 6,
      flash: 0.45,
      zoom: 1.03,
    },
    {
      vn: 'vn_kurisu_kyouma',
      anim: 'kyouma',
      dur: 4.3,
      clip: AUDIO_MADSCI,
      jp: 'Damare Super Hacka! Ore wa kyouki no MADDO SAIENTISUTO!!',
      en: 'Silence, Super Hacka! I am the insane MAD SCIENTIST!!',
      tag: 'MAD SCIENTIST!!',
      accent: '#ff5978',
      speedlines: true,
      shake: 9,
      flash: 0.8,
      zoom: 1.06,
    },
    {
      vn: 'vn_kurisu_kyouma',
      vnAlt: 'vn_kurisu_blush',
      anim: 'laugh',
      dur: 2.5,
      clip: AUDIO_LAUGH,
      jp: 'Fuhahaha~!!',
      en: '*Embarrassed Mad Scientist Laugh* — Fuhahaha~!!',
      tag: 'FUHAHAHA~!!',
      accent: '#ffdf5e',
      speedlines: true,
      shake: 8,
      flash: 0.7,
      zoom: 1.08,
    },
    {
      vn: 'vn_kurisu_kyouma',
      anim: 'kyouma',
      dur: 3.5,
      clip: AUDIO_DRPEPPER,
      jp: 'Mayuri yo! Erabareshi mono no chiteki inryou wo!!',
      en: 'Mayuri! Bring me the intellectual drink for the chosen ones (Dr Pepper)!!',
      tag: 'DR PEPPER!!',
      accent: '#ff8a5c',
      speedlines: true,
      shake: 6,
      flash: 0.55,
      zoom: 1.04,
    },
    {
      vn: 'vn_kurisu_sided_pleasant',
      anim: 'smile',
      dur: 7.4,
      clip: AUDIO_WARM,
      fadeBgm: true,
      jp: isZero
        ? '[Amadeus]: Hora, ikinasai. Anta wo matteru hito ga kitto iru kara...'
        : 'Hora, ikinasai. Anta wo matteru hito ga kitto iru kara.',
      en: isZero
        ? '[Amadeus Kurisu]: Come on, go. Someone is surely waiting for you... El Psy Kongroo.'
        : 'Come on, go. Someone is surely waiting for you... El Psy Kongroo.',
      tag: isZero ? '1.130205% β' : 'EL PSY KONGROO',
      accent: isZero ? '#7ef2ff' : '#ffd285',
      speedlines: false,
      shake: 0,
      flash: 0.3,
      zoom: 1.0,
    },
  ];
}

const RAYS = Array.from({ length: 32 }, (_, i) => ({
  angle: (i / 32) * Math.PI * 2 + (i % 3) * 0.04,
  width: 1 + (i % 3),
  speed: 1.7 + (i % 5) * 0.4,
  phase: i * 0.67,
}));

const PETALS = Array.from({ length: 26 }, (_, i) => ({
  x: ((i * 67 + 13) % 100) / 100,
  y: ((i * 37 + 11) % 100) / 100,
  vx: -0.05 - (i % 3) * 0.025,
  vy: 0.11 + (i % 4) * 0.03,
  size: (i % 3) === 0 ? 3 : 2,
}));

export class KurisuCutscene {
  constructor({ sfx, onFinish }) {
    this.sfx = sfx;
    this.onFinish = onFinish;
    this.active = false;
    this.worldline = 'sg';
    this.script = buildScript(false);
    this.beatIdx = 0;
    this.beatTime = 0;
    this.totalTime = 0;
    this.flashAlpha = 0;
    this.shakeAmt = 0;
    this.fadeOut = 0;
    this.voiceMuted = false;
    this.bgmAudio = null;
    this.fxAudio = null;
  }

  isPlaying() {
    return this.active;
  }

  toggleVoiceMute() {
    this.voiceMuted = !this.voiceMuted;
    if (this.bgmAudio) this.bgmAudio.muted = this.voiceMuted;
    if (this.fxAudio) this.fxAudio.muted = this.voiceMuted;
    return this.voiceMuted;
  }

  stopAudio() {
    if (this.sfx) {
      this.sfx.stopVoice(this.bgmAudio);
      this.sfx.stopVoice(this.fxAudio);
    }
    this.bgmAudio = null;
    this.fxAudio = null;
  }

  start(worldline = 'sg', playAudio = true) {
    this.stopAudio();
    this.worldline = worldline === 'sg0' ? 'sg0' : 'sg';
    this.script = buildScript(this.worldline === 'sg0');
    this.active = true;
    this.beatIdx = 0;
    this.beatTime = 0;
    this.totalTime = 0;
    this.fadeOut = 0;

    if (playAudio && this.sfx?.playVoice && !this.voiceMuted) {
      this.bgmAudio = this.sfx.playVoice(AUDIO_BGM, { volume: 0.14, force: true });
    }
    this.enterBeat(0, playAudio);
  }

  enterBeat(idx, playAudio = true) {
    const beat = this.script[idx];
    if (!beat) return;
    this.beatIdx = idx;
    this.beatTime = 0;
    this.revealedBeat = false;
    this.flashAlpha = beat.flash || 0;
    this.shakeAmt = beat.shake || 0;

    if (playAudio && this.sfx) {
      this.sfx.stopVoice(this.fxAudio);
      this.fxAudio = null;
      if (beat.fadeBgm && this.bgmAudio) {
        this.sfx.fadeVoice(this.bgmAudio, 0.0, 450, true);
        this.bgmAudio = null;
      }
      if (beat.clip && !this.voiceMuted && this.sfx.playVoice) {
        if (this.bgmAudio && !beat.fadeBgm) this.sfx.fadeVoice(this.bgmAudio, 0.12, 220, false);
        this.fxAudio = this.sfx.playVoice(beat.clip, { volume: 1.0, force: true });
      }
    }
  }

  advance(playAudio = true) {
    if (!this.active || this.fadeOut > 0) return;
    if (this.beatIdx + 1 < this.script.length) {
      this.enterBeat(this.beatIdx + 1, playAudio);
    } else {
      this.fadeOut = 0.01;
    }
  }

  skip() {
    if (!this.active) return;
    this.stopAudio();
    this.active = false;
    this.fadeOut = 0;
    if (this.onFinish) this.onFinish({ worldline: this.worldline, skipped: true });
  }

  update(dt, playAudio = true) {
    if (!this.active) return;
    this.totalTime += dt;
    this.beatTime += dt;
    this.flashAlpha = Math.max(0, this.flashAlpha - dt * 2.1);
    this.shakeAmt = Math.max(0, this.shakeAmt - dt * 18);

    if (this.fadeOut > 0) {
      this.fadeOut += dt * 2.2;
      if (this.fadeOut >= 1) {
        this.stopAudio();
        this.active = false;
        this.fadeOut = 0;
        if (this.onFinish) this.onFinish({ worldline: this.worldline, skipped: false });
      }
      return;
    }

    const beat = this.script[this.beatIdx];
    const audioTime = (this.fxAudio && !this.voiceMuted && !this.fxAudio.paused) ? this.fxAudio.currentTime : this.beatTime;
    if (beat && beat.revealAt && !this.revealedBeat && audioTime >= beat.revealAt) {
      this.revealedBeat = true;
      this.flashAlpha = 0.85;
      this.shakeAmt = 9;
    }
    const audioDone = !this.fxAudio || this.voiceMuted || this.fxAudio.ended || this.fxAudio.error || this.beatTime >= beat.dur + 1.5;
    if (beat && this.beatTime >= beat.dur && audioDone) {
      if (this.beatIdx + 1 < this.script.length) {
        this.enterBeat(this.beatIdx + 1, playAudio);
      } else {
        if (this.bgmAudio && this.sfx) this.sfx.fadeVoice(this.bgmAudio, 0, 450, true);
        this.fadeOut = 0.01;
      }
    }
  }

  render(ctx, cssW, cssH, t) {
    if (!this.active) return;
    const beat = this.script[this.beatIdx] || this.script[0];
    const isZero = this.worldline === 'sg0';

    const masterAlpha = this.fadeOut > 0
      ? Math.max(0, 1 - this.fadeOut)
      : Math.min(1, this.totalTime / 0.22);

    const shakeX = this.shakeAmt > 0.2 ? Math.round((Math.random() * 2 - 1) * this.shakeAmt) : 0;
    const shakeY = this.shakeAmt > 0.2 ? Math.round((Math.random() * 2 - 1) * this.shakeAmt) : 0;

    ctx.save();
    ctx.globalAlpha = masterAlpha;

    ctx.fillStyle = 'rgba(8, 6, 16, 0.76)';
    ctx.fillRect(0, 0, cssW, cssH);

    const bandH = Math.min(Math.round(cssH * 0.84), 470);
    const bandY = Math.round((cssH - bandH) / 2);
    const letterH = Math.max(22, Math.round(bandH * 0.10));
    const stageY = bandY + letterH;
    const stageH = bandH - letterH * 2;

    const showSpeedlines = beat.speedlines || (beat.revealAt && this.beatTime >= beat.revealAt);
    const bgGrad = ctx.createLinearGradient(0, stageY, 0, stageY + stageH);
    if (isZero) {
      bgGrad.addColorStop(0, '#091b2e');
      bgGrad.addColorStop(0.55, '#13324d');
      bgGrad.addColorStop(1, '#071424');
    } else if (showSpeedlines) {
      bgGrad.addColorStop(0, '#360f24');
      bgGrad.addColorStop(0.5, '#591b34');
      bgGrad.addColorStop(1, '#210c1c');
    } else {
      bgGrad.addColorStop(0, '#201329');
      bgGrad.addColorStop(0.55, '#381e36');
      bgGrad.addColorStop(1, '#180f21');
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, stageY, cssW, stageH);
    ctx.clip();

    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, stageY, cssW, stageH);

    if (isZero) {
      ctx.strokeStyle = 'rgba(92, 225, 230, 0.15)';
      ctx.lineWidth = 1;
      for (let gx = (Math.floor(t * 16) % 24); gx < cssW; gx += 24) {
        ctx.beginPath();
        ctx.moveTo(gx, stageY);
        ctx.lineTo(gx, stageY + stageH);
        ctx.stroke();
      }
      for (let gy = stageY; gy < stageY + stageH; gy += 18) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(cssW, gy);
        ctx.stroke();
      }
    }

    const focusX = Math.round(cssW * 0.24) + shakeX;
    const focusY = Math.round(stageY + stageH * 0.44) + shakeY;
    if (showSpeedlines) {
      const maxR = Math.hypot(cssW, stageH);
      for (const ray of RAYS) {
        const ang = ray.angle + Math.sin(t * 9 + ray.phase) * 0.015;
        const innerR = 46 + ((t * 135 * ray.speed + ray.phase * 40) % 90);
        ctx.strokeStyle = ray.width > 2
          ? 'rgba(255, 210, 230, 0.48)'
          : 'rgba(255, 118, 156, 0.34)';
        ctx.lineWidth = ray.width;
        ctx.beginPath();
        ctx.moveTo(focusX + Math.cos(ang) * innerR, focusY + Math.sin(ang) * innerR);
        ctx.lineTo(focusX + Math.cos(ang) * maxR, focusY + Math.sin(ang) * maxR);
        ctx.stroke();
      }
    }

    for (const pt of PETALS) {
      const px = Math.round((((pt.x + t * pt.vx) % 1) + 1) % 1 * cssW);
      const py = Math.round(stageY + (((pt.y + t * pt.vy) % 1) * stageH));
      ctx.fillStyle = isZero ? '#7ef2ff' : (pt.size > 2 ? '#ffb8d4' : '#ffdf85');
      ctx.fillRect(px, py, pt.size, pt.size);
    }

    // OFFICIAL STEINS;GATE VISUAL NOVEL (HUKE) ORIGINAL JACKET MAKISE KURISU WITH LIP-SYNC & EXPRESSIONS!
    const slideIn = Math.min(1, this.beatTime / 0.22);
    const easeOut = 1 - Math.pow(1 - slideIn, 3);
    const bob = beat.anim === 'laugh'
      ? Math.round(Math.sin(t * 20) * 3)
      : Math.round(Math.sin(t * 2.5) * 2);
    const zoom = (beat.zoom || 1) + Math.min(0.035, this.beatTime * 0.008);

    // Choose exact original S;G VN Kurisu expression + iconic huke Hououin Kyouma white-lab-coat pose!
    let spriteKey = 'vn_kurisu_idle';
    if (beat.anim === 'reveal') {
      if (this.beatTime < (beat.revealAt || 2.85)) {
        const seq = ['vn_kurisu_idle', 'vn_kurisu_blush', 'vn_kurisu_blush', 'vn_kurisu_idle'];
        spriteKey = this.beatTime < 1.85 ? seq[Math.floor(t * 7.0) % seq.length] : 'vn_kurisu_blush';
      } else {
        spriteKey = 'vn_kurisu_kyouma';
      }
    } else if (beat.anim === 'kyouma') {
      spriteKey = 'vn_kurisu_kyouma';
    } else if (beat.anim === 'shout') {
      const seq = ['vn_kurisu_talk', 'vn_kurisu_shout', 'vn_kurisu_shout', 'vn_kurisu_talk', 'vn_kurisu_idle'];
      spriteKey = this.beatTime < beat.dur - 0.5 ? seq[Math.floor(t * 9.5) % seq.length] : 'vn_kurisu_idle';
    } else if (beat.anim === 'laugh') {
      spriteKey = this.beatTime < 2.0 ? 'vn_kurisu_kyouma' : 'vn_kurisu_blush';
    } else if (beat.anim === 'smile') {
      const seq = ['vn_kurisu_smile', 'vn_kurisu_talk', 'vn_kurisu_blush', 'vn_kurisu_smile'];
      spriteKey = this.beatTime < 5.3 ? seq[Math.floor(t * 6.8) % seq.length] : 'vn_kurisu_smile';
    }

    const img = getAsset(spriteKey) || getAsset('vn_kurisu_idle');
    if (img) {
      const drawH = Math.round(stageH * 0.99 * zoom);
      const drawW = Math.round(drawH * (img.width / img.height));
      const cxDraw = Math.round(cssW * 0.22 - (1 - easeOut) * 40) + shakeX;
      const drawY = Math.round(stageY + stageH - drawH + 10 + bob) + shakeY;

      if (showSpeedlines || isZero || beat.anim === 'smile') {
        ctx.save();
        ctx.fillStyle = isZero ? '#5ce1e6' : beat.accent;
        ctx.globalAlpha = 0.22 + Math.sin(t * 10) * 0.06;
        ctx.beginPath();
        ctx.ellipse(cxDraw, drawY + drawH * 0.48, drawW * 0.52, drawH * 0.44, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      if (isZero) ctx.globalAlpha = 0.88 + Math.sin(t * 8) * 0.05;
      ctx.shadowColor = isZero ? 'rgba(92, 225, 230, 0.55)' : 'rgba(0, 0, 0, 0.6)';
      ctx.shadowBlur = 16;
      ctx.drawImage(img, Math.round(cxDraw - drawW / 2), drawY, drawW, drawH);
      ctx.restore();
    }

    // Right-Side VN Dialogue Box
    const boxX = Math.round(cssW * 0.44);
    const boxW = Math.max(220, cssW - boxX - 28);
    const boxH = Math.min(stageH - 28, 186);
    const boxY = Math.round(stageY + (stageH - boxH) / 2) + Math.round(shakeY * 0.35);

    ctx.fillStyle = '#0b0914';
    ctx.fillRect(boxX - 3, boxY - 3, boxW + 6, boxH + 6);
    ctx.fillStyle = beat.accent;
    ctx.fillRect(boxX - 2, boxY - 2, boxW + 4, boxH + 4);
    ctx.fillStyle = 'rgba(18, 12, 28, 0.94)';
    ctx.fillRect(boxX, boxY, boxW, boxH);
    ctx.fillStyle = beat.accent;
    ctx.fillRect(boxX, boxY, 5, boxH);

    const headFont = Math.max(11, Math.min(15, Math.round(cssW * 0.015)));
    ctx.font = `700 ${headFont}px Consolas, "Courier New", monospace`;
    ctx.textBaseline = 'top';
    ctx.fillStyle = beat.accent;
    const speakerTitle = (this.beatIdx <= 4)
      ? 'MAKISE KURISU (AS HOUOUIN KYOUMA!) · CV: ASAMI IMAI'
      : 'MAKISE KURISU · LAB MEM 004 · CV: ASAMI IMAI';
    ctx.fillText(speakerTitle.slice(0, 44), boxX + 14, boxY + 12);

    const tagLabel = `[${beat.tag}]`;
    const tagW = Math.ceil(ctx.measureText(tagLabel).width);
    ctx.fillStyle = '#ffe8f0';
    ctx.fillText(tagLabel, boxX + boxW - tagW - 14, boxY + 12);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect(boxX + 14, boxY + 12 + headFont + 6, boxW - 28, 1);

    const charsVisible = Math.floor(this.beatTime * 42);
    const jpShown = beat.jp.slice(0, Math.min(beat.jp.length, charsVisible));
    const enChars = Math.max(0, charsVisible - Math.floor(beat.jp.length * 0.3));
    const enShown = beat.en.slice(0, Math.min(beat.en.length, enChars));

    const jpFont = Math.max(13, Math.min(18, Math.round(cssW * 0.0185)));
    ctx.font = `700 ${jpFont}px Consolas, "Courier New", monospace`;
    ctx.fillStyle = '#fff3f6';
    const nextY = this.drawWrappedText(ctx, `"${jpShown}"`, boxX + 14, boxY + 24 + headFont, boxW - 28, jpFont + 5);

    const enFont = Math.max(11, Math.min(15, Math.round(cssW * 0.0145)));
    ctx.font = `700 ${enFont}px Consolas, "Courier New", monospace`;
    ctx.fillStyle = isZero ? '#a8f9ff' : '#ffd4e6';
    this.drawWrappedText(ctx, enShown, boxX + 14, nextY + 8, boxW - 28, enFont + 4);

    const pipY = boxY + boxH - 14;
    for (let i = 0; i < this.script.length; i++) {
      ctx.fillStyle = i === this.beatIdx ? beat.accent : i < this.beatIdx ? '#64e38c' : '#3a3454';
      ctx.fillRect(boxX + 14 + i * 15, pipY, 10, 4);
    }
    ctx.font = `700 10px Consolas, "Courier New", monospace`;
    ctx.fillStyle = this.voiceMuted ? '#ff7b7b' : '#8e86ad';
    const hint = `${this.voiceMuted ? 'M: UNMUTE' : 'M: MUTE'}  ·  CLICK/SPACE: NEXT  ·  ESC: SKIP`;
    const hw = Math.ceil(ctx.measureText(hint).width);
    ctx.fillText(hint, boxX + boxW - hw - 14, pipY - 3);

    if (this.flashAlpha > 0.01) {
      ctx.fillStyle = `rgba(255, 240, 248, ${Math.min(0.85, this.flashAlpha)})`;
      ctx.fillRect(0, stageY, cssW, stageH);
    }

    ctx.restore();

    ctx.fillStyle = '#090710';
    ctx.fillRect(0, bandY, cssW, letterH);
    ctx.fillRect(0, stageY + stageH, cssW, letterH);
    ctx.fillStyle = beat.accent;
    ctx.fillRect(0, stageY - 2, cssW, 2);
    ctx.fillRect(0, stageY + stageH, cssW, 2);

    const tickFont = Math.max(9, Math.round(letterH * 0.44));
    ctx.font = `700 ${tickFont}px Consolas, "Courier New", monospace`;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = beat.accent;
    const ticker = '  ///  STEINS;GATE: LOAD REGION OF DÉJÀ VU  ///  WAGA NA WA... HOUOUIN KYOUMA!!  ///  MAKISE KURISU · LAB MEM 004  ///  EL PSY KONGROO  ';
    const tw = Math.max(100, Math.ceil(ctx.measureText(ticker).width));
    const scrollX = -((t * 48) % tw);
    for (let x = scrollX; x < cssW + tw; x += tw) {
      ctx.fillText(ticker, Math.round(x), Math.round(bandY + letterH / 2));
      ctx.fillText(ticker, Math.round(x - tw * 0.35), Math.round(stageY + stageH + letterH / 2));
    }

    ctx.restore();
  }

  drawWrappedText(ctx, text, x, y, maxW, lineH) {
    if (!text) return y;
    const words = text.split(' ');
    let line = '';
    let cy = y;
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line, x, cy);
        line = word;
        cy += lineH;
      } else {
        line = test;
      }
    }
    if (line) {
      ctx.fillText(line, x, cy);
      cy += lineH;
    }
    return cy;
  }
}
