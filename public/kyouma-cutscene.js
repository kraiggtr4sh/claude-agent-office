// C:\Users\lamng\claude-agent-office\public\kyouma-cutscene.js
// JavaScript (ESM) / kyouma-cutscene.js / Browser / claude-agent-office
// Official Steins;Gate / Steins;Gate 0 Visual Novel (huke) animated Hououin Kyouma cutscene
// (Okabe VN white/black coat sprites + official Hououin Kyouma crossed-arm CG + Re-Awake CG),
// synced to real Mamoru Miyano Japanese voice + maniacal laugh + El Psy Kongroo!

import { getAsset } from './asset-loader.js';

const AUDIO_SPEECH  = './assets/audio/kyouma_short.mp3';
const AUDIO_LAUGH   = './assets/audio/okabe_laugh.mp3';
const AUDIO_KONGROO = './assets/audio/el_psy_kongroo.mp3';

// Cache kyouma_short.mp3 as a local memory Blob URL so HTMLAudioElement.currentTime seeking
// always jumps to the exact scene timestamp instantaneously (even without HTTP 206 Range headers).
let cachedSpeechBlobUrl = null;
let speechBlobPromise = null;
function ensureSpeechBlobUrl() {
  if (cachedSpeechBlobUrl) return Promise.resolve(cachedSpeechBlobUrl);
  if (!speechBlobPromise) {
    speechBlobPromise = fetch(AUDIO_SPEECH)
      .then((res) => (res.ok ? res.blob() : null))
      .then((blob) => {
        if (blob) cachedSpeechBlobUrl = URL.createObjectURL(blob);
        return cachedSpeechBlobUrl;
      })
      .catch(() => null);
  }
  return speechBlobPromise;
}
// Warm up the blob cache in the background on load
ensureSpeechBlobUrl();

function buildScript(isZero) {
  return [
    {
      vn: isZero ? 'vn_okabe_sg0' : 'vn_okabe_white',
      coat: isZero ? 'zero' : 'white',
      anim: 'talk',
      dur: 3.1,
      speechSeek: 0.0,
      speechEnd: 3.05,
      jp: 'Aete mou ichido iou!!',
      en: 'Let me say it one more time!!',
      tag: isZero ? '1.130205% β' : 'RE-AWAKE',
      accent: isZero ? '#7898c8' : '#5ce1e6',
      speedlines: false,
      shake: 0,
      flash: 0.25,
      zoom: 1.0,
    },
    {
      vn: 'vn_okabe_kyouma',
      coat: 'white',
      anim: 'shout',
      dur: 4.7,
      speechSeek: 3.05,
      speechEnd: 7.75,
      jp: 'Kono ore wa... kyouki no maddo saientisuto...',
      en: 'I am... the insane mad scientist...',
      tag: isZero ? 'OPERATION SKULD' : 'MAD SCIENTIST',
      accent: '#ff5e5e',
      speedlines: true,
      shake: 6,
      flash: isZero ? 1.0 : 0.55,
      zoom: 1.02,
    },
    {
      vn: 'vn_okabe_kyouma',
      coat: 'white',
      anim: 'shout',
      dur: 4.35,
      speechSeek: 7.75,
      speechEnd: 12.10,
      jp: 'HOUOUIN KYOUMA!!',
      en: 'HOUOUIN KYOUMA!!',
      tag: 'HOUOUIN KYOUMA!!',
      accent: '#ff9c42',
      speedlines: true,
      shake: 9,
      flash: 0.9,
      zoom: 1.09,
    },
    {
      vn: 'vn_okabe_kyouma',
      coat: 'white',
      anim: 'shout',
      dur: 6.1,
      speechSeek: 12.10,
      speechEnd: 18.20,
      jp: 'Sekai wa... kono ore no te no naka ni aru!!',
      en: 'This world lies right here in the palm of my hand!!',
      tag: 'PALM OF MY HAND',
      accent: '#ffdf5e',
      speedlines: true,
      shake: 7,
      flash: 0.65,
      zoom: 1.05,
    },
    {
      vn: 'vn_okabe_reawake',
      isPanel: true,
      coat: 'white',
      anim: 'laugh',
      dur: 2.9,
      playClip: 'laugh',
      jp: 'FWAHAHAHAHAHAHAHA!!',
      en: '*Maniacal Mad Scientist Laugh* — FWAHAHAHAHA!!',
      tag: 'FWAHAHAHAHA!!',
      accent: '#ffdf5e',
      speedlines: true,
      shake: 11,
      flash: 0.85,
      zoom: 1.06,
    },
    {
      vn: 'vn_okabe_white',
      coat: 'white',
      anim: 'kongroo',
      dur: 5.5,
      playClip: 'kongroo',
      jp: 'El... Psy... Kongroo.',
      en: 'El... Psy... Kongroo.',
      tag: isZero ? 'OPERATION SKULD' : '1.048596%',
      accent: '#ffbd59',
      speedlines: false,
      shake: 2,
      flash: 0.35,
      zoom: 1.0,
    },
  ];
}

const RAYS = Array.from({ length: 34 }, (_, i) => ({
  angle: (i / 34) * Math.PI * 2 + (i % 3) * 0.04,
  width: 1 + (i % 3),
  speed: 1.8 + (i % 5) * 0.45,
  phase: i * 0.71,
}));

const EMBERS = Array.from({ length: 28 }, (_, i) => ({
  x: ((i * 73 + 17) % 100) / 100,
  y: ((i * 41 + 9) % 100) / 100,
  vx: 0.08 + (i % 4) * 0.03,
  vy: -0.14 - (i % 5) * 0.04,
  size: (i % 3) === 0 ? 3 : 2,
}));

export class KyoumaCutscene {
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
    this.speechAudio = null;
    this.fxAudio = null;
  }

  isPlaying() {
    return this.active;
  }

  toggleVoiceMute() {
    this.voiceMuted = !this.voiceMuted;
    if (this.speechAudio) this.speechAudio.muted = this.voiceMuted;
    if (this.fxAudio) this.fxAudio.muted = this.voiceMuted;
    return this.voiceMuted;
  }

  stopAudio() {
    if (this.sfx) {
      this.sfx.stopVoice(this.speechAudio);
      this.sfx.stopVoice(this.fxAudio);
    }
    this.speechAudio = null;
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
    this.pendingSeek = null;

    if (playAudio && this.sfx?.playVoice && !this.voiceMuted) {
      const src = cachedSpeechBlobUrl || AUDIO_SPEECH;
      this.speechAudio = this.sfx.playVoice(src, { volume: 0.88, force: true });
      if (!cachedSpeechBlobUrl) ensureSpeechBlobUrl();
    }
    this.enterBeat(0, playAudio, false);
  }

  seekSpeech(sec) {
    if (!this.speechAudio) return;
    const target = Math.max(0, Number(sec) || 0);
    const apply = () => {
      if (!this.speechAudio) return;
      try {
        this.speechAudio.currentTime = target;
        if (this.speechAudio.paused && !this.voiceMuted) {
          this.speechAudio.play().catch(() => {});
        }
      } catch {}
    };
    if (this.speechAudio.readyState >= 1) {
      apply();
    } else {
      this.speechAudio.addEventListener('loadedmetadata', apply, { once: true });
    }
  }

  enterBeat(idx, playAudio = true, manualSeek = false) {
    const beat = this.script[idx];
    if (!beat) return;
    this.beatIdx = idx;
    this.beatTime = 0;
    this.flashAlpha = beat.flash || 0;
    this.shakeAmt = beat.shake || 0;

    if (playAudio && this.sfx) {
      if (manualSeek && typeof beat.speechSeek === 'number') {
        if (!this.speechAudio && !this.voiceMuted) {
          const src = cachedSpeechBlobUrl || AUDIO_SPEECH;
          this.speechAudio = this.sfx.playVoice(src, { volume: 0.88, startAt: beat.speechSeek, force: true });
        } else {
          this.seekSpeech(beat.speechSeek);
        }
      }
      if (beat.playClip === 'laugh' && !this.voiceMuted) {
        if (this.speechAudio) this.sfx.fadeVoice(this.speechAudio, 0.25, 300, false);
        this.sfx.stopVoice(this.fxAudio);
        this.fxAudio = this.sfx.playVoice(AUDIO_LAUGH, { volume: 1.0, force: true });
      } else if (beat.playClip === 'kongroo' && !this.voiceMuted) {
        if (this.speechAudio) {
          this.sfx.fadeVoice(this.speechAudio, 0.0, 500, true);
          this.speechAudio = null;
        }
        this.sfx.stopVoice(this.fxAudio);
        this.fxAudio = this.sfx.playVoice(AUDIO_KONGROO, { volume: 0.95, force: true });
      }
    }
  }

  advance(playAudio = true) {
    if (!this.active || this.fadeOut > 0) return;
    if (this.beatIdx + 1 < this.script.length) {
      this.enterBeat(this.beatIdx + 1, playAudio, true);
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
    if (beat) {
      let shouldAdvance = false;
      if (typeof beat.speechEnd === 'number' && this.speechAudio && !this.voiceMuted && !this.speechAudio.error) {
        // Lock beat advancement to actual voice timestamp while guarding against transient seeking state
        if (!this.speechAudio.seeking && this.beatTime >= 0.15) {
          if (this.speechAudio.ended || this.speechAudio.currentTime >= beat.speechEnd) {
            shouldAdvance = true;
          } else if (this.speechAudio.paused && this.beatTime >= beat.dur + 1.5) {
            shouldAdvance = true;
          }
        }
      } else if (beat.playClip && this.fxAudio && !this.voiceMuted && !this.fxAudio.error) {
        // Wait for the full laugh / El Psy Kongroo clip to finish speaking before advancing
        if ((this.fxAudio.ended && this.beatTime >= beat.dur * 0.85) || this.beatTime >= beat.dur + 1.2) {
          shouldAdvance = true;
        }
      } else if (this.beatTime >= beat.dur) {
        shouldAdvance = true;
      }

      if (shouldAdvance) {
        if (this.beatIdx + 1 < this.script.length) {
          this.enterBeat(this.beatIdx + 1, playAudio, false);
        } else {
          this.fadeOut = 0.01;
        }
      }
    }
  }

  render(ctx, cssW, cssH, t) {
    if (!this.active) return;
    const beat = this.script[this.beatIdx] || this.script[0];
    const isColdBeat = beat.coat === 'zero';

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

    const bgGrad = ctx.createLinearGradient(0, stageY, 0, stageY + stageH);
    if (isColdBeat) {
      bgGrad.addColorStop(0, '#0e1529');
      bgGrad.addColorStop(0.55, '#192440');
      bgGrad.addColorStop(1, '#0b1020');
    } else if (beat.speedlines) {
      bgGrad.addColorStop(0, '#290d16');
      bgGrad.addColorStop(0.5, '#47181d');
      bgGrad.addColorStop(1, '#1c0b17');
    } else {
      bgGrad.addColorStop(0, '#171124');
      bgGrad.addColorStop(0.55, '#2b1b2b');
      bgGrad.addColorStop(1, '#120d1c');
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, stageY, cssW, stageH);
    ctx.clip();

    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, stageY, cssW, stageH);

    // Dramatic Radial Anime Speedlines + Lightning
    const focusX = Math.round(cssW * 0.24) + shakeX;
    const focusY = Math.round(stageY + stageH * 0.46) + shakeY;
    if (beat.speedlines) {
      const maxR = Math.hypot(cssW, stageH);
      for (const ray of RAYS) {
        const ang = ray.angle + Math.sin(t * 9 + ray.phase) * 0.015;
        const innerR = 44 + ((t * 140 * ray.speed + ray.phase * 40) % 90);
        ctx.strokeStyle = ray.width > 2
          ? 'rgba(255, 224, 128, 0.48)'
          : 'rgba(255, 148, 77, 0.32)';
        ctx.lineWidth = ray.width;
        ctx.beginPath();
        ctx.moveTo(focusX + Math.cos(ang) * innerR, focusY + Math.sin(ang) * innerR);
        ctx.lineTo(focusX + Math.cos(ang) * maxR, focusY + Math.sin(ang) * maxR);
        ctx.stroke();
      }
      if (beat.playClip === 'laugh' || this.beatIdx === 2) {
        ctx.strokeStyle = '#fff3b8';
        ctx.lineWidth = 2;
        const lx0 = focusX + Math.round(Math.sin(t * 23) * 32);
        ctx.beginPath();
        ctx.moveTo(lx0, stageY);
        ctx.lineTo(lx0 - 16, stageY + stageH * 0.28);
        ctx.lineTo(lx0 + 14, stageY + stageH * 0.55);
        ctx.lineTo(lx0 - 12, stageY + stageH);
        ctx.stroke();
      }
    }

    // Floating embers / winter snow
    for (const em of EMBERS) {
      const px = Math.round(((em.x + t * (isColdBeat ? 0.04 : em.vx)) % 1) * cssW);
      const py = Math.round(
        stageY + (((em.y + t * (isColdBeat ? 0.18 : em.vy)) % 1 + 1) % 1) * stageH,
      );
      ctx.fillStyle = isColdBeat
        ? 'rgba(220, 238, 255, 0.72)'
        : (em.size > 2 ? '#ffdf5e' : '#ff8c42');
      ctx.fillRect(px, py, em.size, em.size);
    }

    // OFFICIAL STEINS;GATE / STEINS;GATE 0 VISUAL NOVEL (HUKE) SPRITE & CG RENDERING
    const slideIn = Math.min(1, this.beatTime / 0.22);
    const easeOut = 1 - Math.pow(1 - slideIn, 3);
    const laughBounce = beat.anim === 'laugh'
      ? Math.round(Math.sin(t * 24) * 3)
      : Math.round(Math.sin(t * 2.4) * 2);
    const zoom = (beat.zoom || 1) + Math.min(0.045, this.beatTime * 0.011);

    const img = getAsset(beat.vn || 'vn_okabe_white');
    if (img) {
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      if (beat.isPanel) {
        // Framed official S;G 0 Visual Novel "Re-Awake" CG cut-in panel
        const panelH = Math.round(stageH * 0.88);
        const panelW = Math.min(Math.round(cssW * 0.38), Math.round(panelH * (img.width / img.height)));
        const px = Math.round(cssW * 0.22 - panelW / 2 - (1 - easeOut) * 38) + shakeX;
        const py = Math.round(stageY + (stageH - panelH) / 2 + laughBounce) + shakeY;

        ctx.fillStyle = '#090710';
        ctx.fillRect(px - 5, py - 5, panelW + 10, panelH + 10);
        ctx.fillStyle = beat.accent;
        ctx.fillRect(px - 3, py - 3, panelW + 6, panelH + 6);

        ctx.beginPath();
        ctx.rect(px, py, panelW, panelH);
        ctx.clip();
        const drawW = Math.round(panelW * zoom);
        const drawH = Math.round(panelH * zoom);
        ctx.drawImage(img, px - Math.round((drawW - panelW) / 2), py - Math.round((drawH - panelH) / 2), drawW, drawH);
      } else {
        // Transparent official huke VN standing sprite / Hououin Kyouma crossed-arm CG!
        const isKyoumaCg = beat.vn === 'vn_okabe_kyouma';
        const drawH = Math.round(stageH * (isKyoumaCg ? 0.98 : 1.02) * zoom);
        const drawW = Math.round(drawH * (img.width / img.height));
        const cxDraw = Math.round(cssW * 0.22 - (1 - easeOut) * 44) + shakeX;
        const drawY = Math.round(stageY + stageH - drawH + (isKyoumaCg ? 6 : 18) + laughBounce) + shakeY;

        if (beat.speedlines) {
          ctx.save();
          ctx.fillStyle = beat.accent;
          ctx.globalAlpha = 0.24 + Math.sin(t * 12) * 0.06;
          ctx.beginPath();
          ctx.ellipse(cxDraw, drawY + drawH * 0.45, drawW * 0.42, drawH * 0.42, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        ctx.shadowColor = beat.speedlines ? 'rgba(255, 168, 72, 0.45)' : 'rgba(0, 0, 0, 0.65)';
        ctx.shadowBlur = 18;
        ctx.drawImage(img, Math.round(cxDraw - drawW / 2), drawY, drawW, drawH);
      }
      ctx.restore();
    }

    // Right-Side Anime/VN Dialogue Box
    const boxX = Math.round(cssW * 0.44);
    const boxW = Math.max(220, cssW - boxX - 28);
    const boxH = Math.min(stageH - 28, 186);
    const boxY = Math.round(stageY + (stageH - boxH) / 2) + Math.round(shakeY * 0.35);

    ctx.fillStyle = '#0b0914';
    ctx.fillRect(boxX - 3, boxY - 3, boxW + 6, boxH + 6);
    ctx.fillStyle = beat.accent;
    ctx.fillRect(boxX - 2, boxY - 2, boxW + 4, boxH + 4);
    ctx.fillStyle = 'rgba(16, 13, 28, 0.94)';
    ctx.fillRect(boxX, boxY, boxW, boxH);
    ctx.fillStyle = beat.accent;
    ctx.fillRect(boxX, boxY, 5, boxH);

    const headFont = Math.max(11, Math.min(15, Math.round(cssW * 0.015)));
    ctx.font = `700 ${headFont}px Consolas, "Courier New", monospace`;
    ctx.textBaseline = 'top';
    ctx.fillStyle = beat.accent;
    const speakerTitle = isColdBeat ? 'OKABE RINTARO · CV: MAMORU MIYANO' : 'HOUOUIN KYOUMA · CV: MAMORU MIYANO';
    ctx.fillText(speakerTitle, boxX + 14, boxY + 12);

    const tagLabel = `[${beat.tag}]`;
    const tagW = Math.ceil(ctx.measureText(tagLabel).width);
    ctx.fillStyle = '#ffe8a8';
    ctx.fillText(tagLabel, boxX + boxW - tagW - 14, boxY + 12);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect(boxX + 14, boxY + 12 + headFont + 6, boxW - 28, 1);

    const charsVisible = Math.floor(this.beatTime * 60);
    const jpShown = beat.jp.slice(0, Math.min(beat.jp.length, charsVisible));
    const enChars = Math.max(0, charsVisible - Math.floor(beat.jp.length * 0.25));
    const enShown = beat.en.slice(0, Math.min(beat.en.length, enChars));

    const jpFont = Math.max(13, Math.min(18, Math.round(cssW * 0.0185)));
    ctx.font = `700 ${jpFont}px Consolas, "Courier New", monospace`;
    ctx.fillStyle = '#fff5d6';
    const nextY = this.drawWrappedText(ctx, `"${jpShown}"`, boxX + 14, boxY + 24 + headFont, boxW - 28, jpFont + 5);

    const enFont = Math.max(11, Math.min(15, Math.round(cssW * 0.0145)));
    ctx.font = `700 ${enFont}px Consolas, "Courier New", monospace`;
    ctx.fillStyle = '#b9d6ff';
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
      ctx.fillStyle = `rgba(255, 248, 224, ${Math.min(0.85, this.flashAlpha)})`;
      ctx.fillRect(0, stageY, cssW, stageH);
    }

    ctx.restore();

    // Widescreen Letterbox Bars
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
    const ticker = this.worldline === 'sg0'
      ? '  ///  STEINS;GATE 0 · 1.130205 β  ///  OPERATION SKULD  ///  HOUOUIN KYOUMA RE-AWAKE  ///  EL PSY KONGROO  '
      : '  ///  FUTURE GADGET LAB #001  ///  WAGA NA WA HOUOUIN KYOUMA!!  ///  DIVERGENCE 1.048596%  ///  EL PSY KONGROO  ';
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
