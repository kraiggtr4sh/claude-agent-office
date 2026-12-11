// Retro 8-bit WebAudio chiptune sound effects (muted by default)
class SoundEngine {
  constructor() {
    this.enabled = false;
    this.ctx = null;
    this.activeVoices = new Set();
  }

  playVoice(url, { volume = 0.9, startAt = 0, force = false } = {}) {
    if (!force && !this.enabled) return null;
    try {
      const audio = new Audio(url);
      audio.volume = Math.max(0, Math.min(1, volume));
      if (startAt > 0) {
        audio.addEventListener('loadedmetadata', () => {
          try { audio.currentTime = startAt; } catch {}
        }, { once: true });
      }
      this.activeVoices.add(audio);
      const cleanup = () => this.activeVoices.delete(audio);
      audio.addEventListener('ended', cleanup, { once: true });
      audio.addEventListener('error', cleanup, { once: true });
      audio.play().catch(() => cleanup());
      return audio;
    } catch {
      return null;
    }
  }

  stopVoice(audio) {
    if (!audio) return;
    try {
      audio.pause();
      audio.currentTime = 0;
    } catch {}
    this.activeVoices.delete(audio);
  }

  stopAllVoices() {
    for (const a of [...this.activeVoices]) {
      this.stopVoice(a);
    }
  }

  fadeVoice(audio, targetVol, durationMs = 450, stopWhenZero = false) {
    if (!audio) return;
    const startVol = audio.volume;
    const steps = 12;
    const stepMs = Math.max(16, Math.round(durationMs / steps));
    let i = 0;
    const timer = setInterval(() => {
      i++;
      const frac = Math.min(1, i / steps);
      try {
        audio.volume = Math.max(0, Math.min(1, startVol + (targetVol - startVol) * frac));
      } catch {}
      if (frac >= 1) {
        clearInterval(timer);
        if (stopWhenZero && targetVol <= 0.01) this.stopVoice(audio);
      }
    }, stepMs);
  }

  toggle() {
    this.enabled = !this.enabled;
    if (this.enabled) {
      this.ensureCtx();
      this.playNote(523.25, 0.06, 'square', 0.05);
      setTimeout(() => this.playNote(659.25, 0.08, 'square', 0.05), 65);
    }
    return this.enabled;
  }

  ensureCtx() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  playNote(freq, dur = 0.08, type = 'square', vol = 0.04, delay = 0) {
    if (!this.enabled) return;
    this.ensureCtx();
    if (!this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.01);
  }

  chimeJoin() {
    this.playNote(440, 0.07, 'triangle', 0.06, 0);
    this.playNote(554.37, 0.07, 'triangle', 0.06, 0.07);
    this.playNote(659.25, 0.11, 'triangle', 0.06, 0.14);
  }

  chimeDone() {
    this.playNote(523.25, 0.07, 'square', 0.035, 0);
    this.playNote(659.25, 0.07, 'square', 0.035, 0.07);
    this.playNote(783.99, 0.07, 'square', 0.035, 0.14);
    this.playNote(1046.5, 0.14, 'square', 0.035, 0.21);
  }

  chimePermission() {
    this.playNote(880, 0.08, 'square', 0.05, 0);
    this.playNote(880, 0.1, 'square', 0.05, 0.12);
  }

  chimeError() {
    this.playNote(240, 0.1, 'sawtooth', 0.045, 0);
    this.playNote(180, 0.14, 'sawtooth', 0.045, 0.1);
  }

  softClick() {
    this.playNote(320 + Math.random() * 140, 0.025, 'square', 0.018, 0);
  }

  bloop() {
    this.playNote(380, 0.05, 'sine', 0.05, 0);
    this.playNote(560, 0.07, 'sine', 0.05, 0.045);
  }

  coin() {
    this.playNote(987.77, 0.05, 'square', 0.035, 0);
    this.playNote(1318.5, 0.11, 'square', 0.035, 0.055);
  }

  readingSteiner(toBeta = true) {
    if (!this.enabled) return;
    this.ensureCtx();
    if (!this.ctx) return;
    // Iconic descending/ascending Reading Steiner synth shimmer + Nixie lock click
    const notes = toBeta
      ? [659.25, 587.33, 493.88, 392.0, 293.66, 220.0]
      : [293.66, 392.0, 493.88, 587.33, 659.25, 880.0];
    notes.forEach((f, i) => {
      this.playNote(f, 0.14, 'sawtooth', 0.032, i * 0.065);
      this.playNote(f * 1.5, 0.09, 'sine', 0.025, i * 0.065 + 0.02);
    });
  }

  phoneWave() {
    if (!this.enabled) return;
    this.ensureCtx();
    if (!this.ctx) return;
    this.playNote(146.83, 0.22, 'sawtooth', 0.035, 0);
    this.playNote(293.66, 0.16, 'triangle', 0.04, 0.08);
    this.playNote(587.33, 0.14, 'square', 0.03, 0.18);
    this.playNote(1174.66, 0.18, 'sine', 0.035, 0.28);
  }

  visitorChime(visitorKey = 'mayuri', forceVoice = false) {
    const voiceMap = {
      mayuri: './assets/audio/mayuri_tutturu.mp3',
      suzuha: './assets/audio/suzuha_oha.mp3',
      faris:  './assets/audio/faris_nyanya.mp3',
      luka:   './assets/audio/luka_otoko.mp3',
    };
    const clip = voiceMap[visitorKey];
    if (clip) {
      const played = this.playVoice(clip, { volume: 0.9, force: forceVoice });
      if (played) return;
    }
    if (!this.enabled) return;
    this.ensureCtx();
    if (!this.ctx) return;
    if (visitorKey === 'mayuri') {
      // Bright cheerful "Tu-ttu-ru~!" triad!
      this.playNote(783.99, 0.09, 'triangle', 0.055, 0);
      this.playNote(1046.5, 0.09, 'triangle', 0.055, 0.095);
      this.playNote(1318.5, 0.22, 'sine', 0.06, 0.19);
    } else if (visitorKey === 'faris') {
      // Playful cat-bell arpeggio
      this.playNote(880.0, 0.07, 'triangle', 0.045, 0);
      this.playNote(1108.73, 0.07, 'triangle', 0.045, 0.07);
      this.playNote(1318.5, 0.07, 'triangle', 0.045, 0.14);
      this.playNote(1760.0, 0.14, 'sine', 0.045, 0.21);
    } else if (visitorKey === 'luka') {
      // Serene shrine bell fifth
      this.playNote(587.33, 0.14, 'sine', 0.045, 0);
      this.playNote(880.0, 0.22, 'sine', 0.045, 0.13);
    } else {
      // Suzuha energetic heroic chime
      this.playNote(523.25, 0.08, 'square', 0.035, 0);
      this.playNote(659.25, 0.08, 'square', 0.035, 0.08);
      this.playNote(783.99, 0.16, 'triangle', 0.05, 0.16);
    }
  }

  barPour() {
    if (!this.enabled) return;
    this.ensureCtx();
    if (!this.ctx) return;
    // Sparkling glass clink + bubbly elixir fizz
    this.playNote(1318.5, 0.08, 'sine', 0.045, 0);
    this.playNote(1760.0, 0.14, 'sine', 0.04, 0.04);
    this.playNote(659.25, 0.07, 'triangle', 0.035, 0.12);
    this.playNote(987.77, 0.09, 'triangle', 0.035, 0.19);
    this.playNote(1567.98, 0.16, 'sine', 0.038, 0.25);
  }

  doorOpen(style = 'wood') {
    if (!this.enabled) return;
    this.ensureCtx();
    if (!this.ctx) return;
    if (style === 'tech' || style === 'entrance') {
      // Crisp pneumatic sci-fi sliding swoosh
      this.playNote(320, 0.055, 'triangle', 0.025, 0);
      this.playNote(490, 0.065, 'sine', 0.026, 0.04);
      this.playNote(660, 0.05, 'sine', 0.018, 0.08);
    } else if (style === 'bar') {
      // Cozy speakeasy brass bell chime + gentle wood swing
      this.playNote(260, 0.06, 'triangle', 0.022, 0);
      this.playNote(1046.5, 0.11, 'sine', 0.024, 0.03);
      this.playNote(1318.5, 0.13, 'sine', 0.02, 0.08);
    } else {
      // Soft wooden sliding latch click + warm glide
      this.playNote(280, 0.045, 'triangle', 0.024, 0);
      this.playNote(420, 0.06, 'triangle', 0.02, 0.04);
    }
  }

  doorClose(style = 'wood') {
    if (!this.enabled) return;
    this.ensureCtx();
    if (!this.ctx) return;
    if (style === 'tech' || style === 'entrance') {
      this.playNote(460, 0.05, 'sine', 0.02, 0);
      this.playNote(260, 0.06, 'triangle', 0.024, 0.045);
    } else {
      this.playNote(340, 0.045, 'triangle', 0.018, 0);
      this.playNote(210, 0.055, 'triangle', 0.022, 0.04);
    }
  }

  femmeVoice(kind = 'kanpai', forceVoice = true) {
    const clipMap = {
      kanpai:  './assets/audio/femme_kanpai.mp3',
      darling: './assets/audio/femme_darling.mp3',
      intro:   './assets/audio/femme_intro.mp3',
    };
    const clip = clipMap[kind] || clipMap.kanpai;
    if (this.femmeAudio) {
      this.stopVoice(this.femmeAudio);
      this.femmeAudio = null;
    }
    this.femmeAudio = this.playVoice(clip, { volume: 0.88, force: forceVoice });
    return this.femmeAudio;
  }

  kyoumaDramatic(stage = 'impact') {
    if (!this.enabled) return;
    this.ensureCtx();
    if (!this.ctx) return;
    if (stage === 'phone') {
      // Flip-phone chirp + tense synth note
      this.playNote(987.77, 0.05, 'square', 0.03, 0);
      this.playNote(1318.5, 0.06, 'square', 0.03, 0.06);
      this.playNote(220.0, 0.28, 'sawtooth', 0.025, 0.14);
    } else if (stage === 'impact') {
      // Dramatic anime reveal chord!
      this.playNote(146.83, 0.35, 'sawtooth', 0.045, 0);
      this.playNote(293.66, 0.30, 'square', 0.04, 0.02);
      this.playNote(440.0, 0.25, 'triangle', 0.045, 0.04);
      this.playNote(587.33, 0.28, 'sawtooth', 0.035, 0.08);
    } else if (stage === 'flourish') {
      // Rising dramatic strings/synth arpeggio
      [293.66, 349.23, 440.0, 587.33].forEach((f, i) => {
        this.playNote(f, 0.14, 'sawtooth', 0.035, i * 0.06);
      });
    } else if (stage === 'heavens') {
      // Triumphant "FWAHAHAHAHA!!" fanfare!
      this.playNote(220.0, 0.4, 'sawtooth', 0.04, 0);
      this.playNote(440.0, 0.12, 'square', 0.04, 0.03);
      this.playNote(554.37, 0.12, 'square', 0.04, 0.11);
      this.playNote(659.25, 0.14, 'square', 0.045, 0.19);
      this.playNote(880.0, 0.32, 'triangle', 0.055, 0.28);
    } else {
      // Crisp flip-phone snap shut CLACK + resonant Steins;Gate fifth!
      this.playNote(1200, 0.025, 'square', 0.05, 0);
      this.playNote(293.66, 0.35, 'triangle', 0.04, 0.06);
      this.playNote(440.0, 0.42, 'sine', 0.04, 0.12);
    }
  }
}

export const sfx = new SoundEngine();
