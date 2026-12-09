// Retro 8-bit WebAudio chiptune sound effects (muted by default)
class SoundEngine {
  constructor() {
    this.enabled = false;
    this.ctx = null;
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
}

export const sfx = new SoundEngine();
