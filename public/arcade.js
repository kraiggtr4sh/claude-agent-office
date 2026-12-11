// Retro Game Arcade Engine for Cafe & Arcade Lounge
// Supports Pokémon Claude Red (full embedded Kanto RPG) + built-in 8-bit CRT classics (Star Blaster & Neon Snake)

export const ARCADE_GAMES = [
  {
    id: 'pokemon',
    title: 'POKÉMON CLAUDE RED',
    shortTitle: 'POKÉMON RED',
    badge: 'FULL RPG · 151',
    accent: '#ff6b6b',
    type: 'iframe',
    src: '/games/pokemon-claude-red/index.html',
    desc: 'Full Kanto Pokémon Red in raw pixels — FireRed + Gen 5 sprites, 224 maps & classic music.',
    controls: [
      { key: 'WASD / ↑↓←→', action: 'Walk & navigate' },
      { key: 'Z / Space / Click', action: 'A — Talk / Confirm' },
      { key: 'X / Esc / R-Click', action: 'B — Cancel / Hold Run' },
      { key: 'Enter', action: 'START Menu (SAVE here!)' },
      { key: 'Shift / C', action: 'SELECT' },
      { key: 'Shift + Esc', action: 'Return to Office' },
    ],
    sourceUrl: 'https://github.com/kraiggtr4sh/pokemon-claude-red',
  },
  {
    id: 'blaster',
    title: 'STAR BLASTER 1984',
    shortTitle: 'STAR BLASTER',
    badge: '8-BIT SHOOTER',
    accent: '#5ce1e6',
    type: 'canvas',
    desc: 'Defend the studio from pixel space bugs! Clear waves & blast bonus red UFOs.',
    controls: [
      { key: '← → / A D', action: 'Move starfighter' },
      { key: 'Space / Z / Click', action: 'Fire plasma laser' },
      { key: 'Enter / Space', action: 'Start / Next wave' },
      { key: 'Esc', action: 'Return to Office' },
    ],
  },
  {
    id: 'snake',
    title: 'NEON SNAKE DX',
    shortTitle: 'NEON SNAKE',
    badge: 'ARCADE CLASSIC',
    accent: '#64e38c',
    type: 'canvas',
    desc: 'Gobble glowing apples & golden bonus cherries on the synth grid. Beat your high score!',
    controls: [
      { key: 'WASD / ↑↓←→', action: 'Steer neon snake' },
      { key: 'Space / Enter', action: 'Start / Pause / Retry' },
      { key: 'Esc', action: 'Return to Office' },
    ],
  },
];

const SCORE_STORAGE_KEY = 'agent_office_arcade_scores_v1';
const PREF_STORAGE_KEY = 'agent_office_arcade_prefs_v1';

// Lightweight 8-bit chiptune arcade SFX synth (independent mute from office SFX)
class ArcadeSynth {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }
  ensure() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }
  beep(freq, dur = 0.06, type = 'square', vol = 0.06, slideTo = null) {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + dur);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.01);
  }
  laser() { this.beep(880, 0.07, 'square', 0.05, 220); }
  hit() { this.beep(320, 0.08, 'sawtooth', 0.06, 90); }
  eat() { this.beep(520, 0.06, 'square', 0.05, 880); }
  bonus() {
    this.beep(660, 0.06, 'square', 0.06);
    setTimeout(() => this.beep(880, 0.07, 'square', 0.06), 60);
    setTimeout(() => this.beep(1174, 0.1, 'square', 0.06), 125);
  }
  coin() {
    this.beep(988, 0.05, 'square', 0.06);
    setTimeout(() => this.beep(1318, 0.12, 'square', 0.06), 55);
  }
  gameOver() {
    this.beep(330, 0.12, 'sawtooth', 0.07, 220);
    setTimeout(() => this.beep(220, 0.15, 'sawtooth', 0.07, 130), 130);
    setTimeout(() => this.beep(140, 0.28, 'sawtooth', 0.07, 70), 290);
  }
}

export class RetroArcade {
  constructor(opts = {}) {
    this.stageEl = opts.stageEl;
    this.iframeWrapEl = opts.iframeWrapEl;
    this.iframeEl = opts.iframeEl;
    this.canvasEl = opts.canvasEl;
    this.marqueeTitleEl = opts.marqueeTitleEl;
    this.marqueeBadgeEl = opts.marqueeBadgeEl;
    this.scanlinesEl = opts.scanlinesEl;
    this.onStateChange = opts.onStateChange || (() => {});
    this.onRequestExit = opts.onRequestExit || (() => {});
    this.onRewardCoins = opts.onRewardCoins || (() => {});

    this.active = false;
    this.currentGameId = 'pokemon';
    this.pokemonLoaded = false;
    this.synth = new ArcadeSynth();

    this.scores = { blaster: 0, snake: 0 };
    this.prefs = { scanlines: true, muted: false };
    try {
      const savedScores = JSON.parse(localStorage.getItem(SCORE_STORAGE_KEY) || '{}');
      if (savedScores && typeof savedScores === 'object') {
        this.scores.blaster = Number(savedScores.blaster) || 0;
        this.scores.snake = Number(savedScores.snake) || 0;
      }
      const savedPrefs = JSON.parse(localStorage.getItem(PREF_STORAGE_KEY) || '{}');
      if (typeof savedPrefs.scanlines === 'boolean') this.prefs.scanlines = savedPrefs.scanlines;
      if (typeof savedPrefs.muted === 'boolean') this.prefs.muted = savedPrefs.muted;
    } catch {}

    this.synth.muted = this.prefs.muted;
    this.applyScanlines();

    // Mini-game offscreen 320x200 pixel buffer + HiDPI display canvas for razor-sharp text
    this.CW = 320;
    this.CH = 200;
    this.scale = 2;
    this.dpr = window.devicePixelRatio || 1;
    this.cssW = this.CW * 2;
    this.cssH = this.CH * 2;
    this.offscreen = document.createElement('canvas');
    this.offscreen.width = this.CW;
    this.offscreen.height = this.CH;
    this.octx = this.offscreen.getContext('2d');
    this.octx.imageSmoothingEnabled = false;
    if (this.canvasEl) {
      this.cctx = this.canvasEl.getContext('2d');
      this.cctx.imageSmoothingEnabled = false;
    }

    this.keys = new Set();
    this.blaster = null;
    this.snake = null;
    this.stars = Array.from({ length: 42 }, (_, i) => ({
      x: (i * 53 + 17) % this.CW,
      y: (i * 37 + 11) % this.CH,
      spd: 8 + (i % 3) * 10,
      col: i % 4 === 0 ? '#5ce1e6' : i % 3 === 0 ? '#ffbe55' : '#9c92b8',
    }));

    this.resetBlaster();
    this.resetSnake();
    this.bindEvents();
  }

  bindEvents() {
    window.addEventListener('message', (ev) => {
      if (ev.origin !== window.location.origin) return;
      if (ev.data?.type === 'arcade:exit' && this.active) {
        this.onRequestExit();
      }
    });

    window.addEventListener('keydown', (e) => {
      if (!this.active) return;
      const game = this.getCurrentGame();
      if (game.type !== 'canvas') return;
      // Don't steal keystrokes while typing in terminal input
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.key === 'Escape') {
        e.preventDefault();
        this.onRequestExit();
        return;
      }

      const code = e.code;
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'Enter'].includes(code)) {
        e.preventDefault();
      }
      this.keys.add(code);

      if (this.currentGameId === 'snake') {
        this.handleSnakeKey(code);
      } else if (this.currentGameId === 'blaster') {
        this.handleBlasterKey(code);
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    if (this.canvasEl) {
      this.canvasEl.addEventListener('mousedown', () => {
        if (!this.active) return;
        if (this.currentGameId === 'blaster') {
          if (this.blaster.state !== 'playing') this.startBlaster();
          else this.fireBlaster();
        } else if (this.currentGameId === 'snake') {
          if (this.snake.state !== 'playing') this.startSnake();
        }
      });
    }

    if (this.iframeEl) {
      this.iframeEl.addEventListener('load', () => {
        this.syncIframeAudio();
        if (this.active && this.currentGameId === 'pokemon') {
          this.postToIframe({ type: 'arcade:focus' });
        }
      });
    }
  }

  getCurrentGame() {
    return ARCADE_GAMES.find((g) => g.id === this.currentGameId) || ARCADE_GAMES[0];
  }

  saveScores() {
    try { localStorage.setItem(SCORE_STORAGE_KEY, JSON.stringify(this.scores)); } catch {}
  }

  savePrefs() {
    try { localStorage.setItem(PREF_STORAGE_KEY, JSON.stringify(this.prefs)); } catch {}
  }

  postToIframe(msg) {
    if (!this.iframeEl || !this.pokemonLoaded) return;
    try {
      this.iframeEl.contentWindow?.postMessage(msg, window.location.origin);
    } catch {}
  }

  syncIframeAudio() {
    const pokemonActive = this.active && this.currentGameId === 'pokemon';
    this.postToIframe({ type: 'arcade:mute', muted: this.prefs.muted });
    this.postToIframe({ type: 'arcade:suspend', suspended: !pokemonActive });
  }

  applyScanlines() {
    if (this.scanlinesEl) {
      this.scanlinesEl.hidden = !this.prefs.scanlines;
    }
  }

  toggleScanlines() {
    this.prefs.scanlines = !this.prefs.scanlines;
    this.applyScanlines();
    this.savePrefs();
    this.onStateChange(this.getSnapshot());
  }

  toggleMute() {
    this.prefs.muted = !this.prefs.muted;
    this.synth.muted = this.prefs.muted;
    this.savePrefs();
    this.syncIframeAudio();
    this.onStateChange(this.getSnapshot());
  }

  resize() {
    if (!this.canvasEl) return;
    const parent = this.canvasEl.parentElement;
    if (!parent) return;
    const availW = parent.clientWidth;
    const availH = parent.clientHeight;
    if (availW <= 0 || availH <= 0) return;
    this.scale = Math.max(1, Math.min(availW / this.CW, availH / this.CH));
    this.dpr = Math.min(window.devicePixelRatio || 1, 3);
    this.cssW = Math.round(this.CW * this.scale);
    this.cssH = Math.round(this.CH * this.scale);
    this.canvasEl.style.width = `${this.cssW}px`;
    this.canvasEl.style.height = `${this.cssH}px`;
    this.canvasEl.width = Math.round(this.cssW * this.dpr);
    this.canvasEl.height = Math.round(this.cssH * this.dpr);
    if (this.cctx) this.cctx.imageSmoothingEnabled = false;
  }

  open(gameId = null) {
    this.active = true;
    if (this.stageEl) this.stageEl.hidden = false;
    this.selectGame(gameId || this.currentGameId || 'pokemon');
    this.resize();
  }

  close() {
    this.active = false;
    this.keys.clear();
    if (this.stageEl) this.stageEl.hidden = true;
    this.syncIframeAudio();
    this.onStateChange(this.getSnapshot());
  }

  selectGame(gameId) {
    const game = ARCADE_GAMES.find((g) => g.id === gameId) || ARCADE_GAMES[0];
    this.currentGameId = game.id;

    if (this.marqueeTitleEl) this.marqueeTitleEl.textContent = game.title;
    if (this.marqueeBadgeEl) {
      this.marqueeBadgeEl.textContent = game.badge;
      this.marqueeBadgeEl.style.color = game.accent;
      this.marqueeBadgeEl.style.borderColor = game.accent;
    }

    const isIframe = game.type === 'iframe';
    if (this.iframeWrapEl) this.iframeWrapEl.hidden = !isIframe;
    if (this.canvasEl) this.canvasEl.hidden = isIframe;

    if (isIframe) {
      if (!this.pokemonLoaded && this.iframeEl) {
        this.pokemonLoaded = true;
        this.iframeEl.src = game.src;
      }
      this.syncIframeAudio();
      setTimeout(() => {
        if (this.active && this.currentGameId === 'pokemon') {
          this.iframeEl?.focus();
          this.postToIframe({ type: 'arcade:focus' });
        }
      }, 60);
    } else {
      this.syncIframeAudio();
      this.resize();
      this.synth.coin();
    }

    this.onStateChange(this.getSnapshot());
  }

  resetCurrentGame() {
    if (this.currentGameId === 'pokemon') {
      if (this.iframeEl) {
        this.pokemonLoaded = true;
        this.iframeEl.src = ARCADE_GAMES[0].src + '?r=' + Date.now();
      }
    } else if (this.currentGameId === 'blaster') {
      this.resetBlaster();
      this.startBlaster();
    } else if (this.currentGameId === 'snake') {
      this.resetSnake();
      this.startSnake();
    }
    this.onStateChange(this.getSnapshot());
  }

  getSnapshot() {
    return {
      active: this.active,
      currentGameId: this.currentGameId,
      currentGame: this.getCurrentGame(),
      scores: { ...this.scores },
      scanlines: this.prefs.scanlines,
      muted: this.prefs.muted,
    };
  }

  // =========================================================================
  // GAME 2: STAR BLASTER 1984 (Classic 8-Bit Space Invaders Shooter)
  // =========================================================================
  resetBlaster() {
    this.blaster = {
      state: 'title', // 'title' | 'playing' | 'gameover'
      score: 0,
      wave: 1,
      lives: 3,
      px: this.CW / 2,
      fireCd: 0,
      bullets: [],
      enemyBullets: [],
      aliens: [],
      alienDir: 1,
      alienSpeed: 22,
      alienShootTimer: 1.0,
      ufo: null,
      ufoTimer: 9,
      explosions: [],
      invuln: 0,
      rewardedAt: 0,
    };
    this.spawnWave(1);
  }

  spawnWave(wave) {
    const b = this.blaster;
    b.aliens = [];
    const rows = 4;
    const cols = 8;
    const colors = ['#ff6b9d', '#ffbe55', '#5ce1e6', '#64e38c'];
    const pts = [40, 30, 20, 10];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        b.aliens.push({
          x: 42 + c * 28,
          y: 34 + r * 18,
          w: 14,
          h: 10,
          row: r,
          color: colors[r],
          pts: pts[r],
          alive: true,
        });
      }
    }
    b.alienDir = 1;
    b.alienSpeed = 20 + (wave - 1) * 7;
    b.bullets = [];
    b.enemyBullets = [];
  }

  startBlaster() {
    this.resetBlaster();
    this.blaster.state = 'playing';
    this.synth.coin();
  }

  fireBlaster() {
    const b = this.blaster;
    if (b.fireCd > 0 || b.bullets.length >= 3) return;
    b.bullets.push({ x: b.px, y: this.CH - 24, vy: -220 });
    b.fireCd = 0.2;
    this.synth.laser();
  }

  handleBlasterKey(code) {
    const b = this.blaster;
    if (b.state !== 'playing' && (code === 'Space' || code === 'Enter')) {
      this.startBlaster();
      return;
    }
    if (b.state === 'playing' && (code === 'Space' || code === 'KeyZ' || code === 'ArrowUp' || code === 'KeyW')) {
      this.fireBlaster();
    }
  }

  updateBlaster(dt, t) {
    const b = this.blaster;
    for (const s of this.stars) {
      s.y = (s.y + s.spd * dt) % this.CH;
    }
    if (b.state !== 'playing') return;

    if (b.fireCd > 0) b.fireCd -= dt;
    if (b.invuln > 0) b.invuln -= dt;

    const moveL = this.keys.has('ArrowLeft') || this.keys.has('KeyA');
    const moveR = this.keys.has('ArrowRight') || this.keys.has('KeyD');
    if (moveL) b.px = Math.max(16, b.px - 145 * dt);
    if (moveR) b.px = Math.min(this.CW - 16, b.px + 145 * dt);
    if (this.keys.has('Space') || this.keys.has('KeyZ')) this.fireBlaster();

    // Update player bullets
    for (let i = b.bullets.length - 1; i >= 0; i--) {
      const bl = b.bullets[i];
      bl.y += bl.vy * dt;
      if (bl.y < 14) {
        b.bullets.splice(i, 1);
        continue;
      }
      // Hit UFO?
      if (b.ufo && Math.abs(bl.x - b.ufo.x) < 12 && Math.abs(bl.y - b.ufo.y) < 7) {
        b.score += 150;
        b.explosions.push({ x: b.ufo.x, y: b.ufo.y, life: 0.4, color: '#ff595e', text: '+150' });
        b.ufo = null;
        b.bullets.splice(i, 1);
        this.synth.bonus();
        this.checkBlasterHighScore();
        continue;
      }
      // Hit alien?
      for (const al of b.aliens) {
        if (!al.alive) continue;
        if (bl.x >= al.x - 2 && bl.x <= al.x + al.w + 2 && bl.y >= al.y && bl.y <= al.y + al.h) {
          al.alive = false;
          b.score += al.pts;
          b.explosions.push({ x: al.x + al.w / 2, y: al.y + al.h / 2, life: 0.28, color: al.color });
          b.bullets.splice(i, 1);
          this.synth.hit();
          this.checkBlasterHighScore();
          break;
        }
      }
    }

    // Move alien formation
    const alive = b.aliens.filter((a) => a.alive);
    if (alive.length === 0) {
      b.wave += 1;
      b.score += 100;
      this.synth.bonus();
      this.checkBlasterHighScore();
      this.onRewardCoins(10, 'Star Blaster Wave Clear!');
      this.spawnWave(b.wave);
      return;
    }

    const speedBoost = 1 + (1 - alive.length / 32) * 1.65;
    let hitEdge = false;
    for (const al of alive) {
      al.x += b.alienDir * b.alienSpeed * speedBoost * dt;
      if (al.x < 10 || al.x + al.w > this.CW - 10) hitEdge = true;
    }
    if (hitEdge) {
      b.alienDir *= -1;
      for (const al of alive) {
        al.y += 9;
        if (al.y + al.h >= this.CH - 24) {
          b.lives = 0;
          b.state = 'gameover';
          this.synth.gameOver();
          this.checkBlasterHighScore();
          return;
        }
      }
    }

    // Alien firing
    b.alienShootTimer -= dt;
    if (b.alienShootTimer <= 0) {
      b.alienShootTimer = Math.max(0.35, 1.15 - b.wave * 0.1);
      const shooter = alive[Math.floor(Math.random() * alive.length)];
      b.enemyBullets.push({ x: shooter.x + shooter.w / 2, y: shooter.y + shooter.h, vy: 95 + b.wave * 10 });
    }

    // Bonus UFO
    if (!b.ufo) {
      b.ufoTimer -= dt;
      if (b.ufoTimer <= 0) {
        b.ufoTimer = 12 + Math.random() * 6;
        const fromLeft = Math.random() < 0.5;
        b.ufo = { x: fromLeft ? -14 : this.CW + 14, y: 22, vx: fromLeft ? 58 : -58 };
      }
    } else {
      b.ufo.x += b.ufo.vx * dt;
      if (b.ufo.x < -20 || b.ufo.x > this.CW + 20) b.ufo = null;
    }

    // Enemy bullets
    for (let i = b.enemyBullets.length - 1; i >= 0; i--) {
      const eb = b.enemyBullets[i];
      eb.y += eb.vy * dt;
      if (eb.y > this.CH) {
        b.enemyBullets.splice(i, 1);
        continue;
      }
      if (b.invuln <= 0 && Math.abs(eb.x - b.px) < 9 && eb.y >= this.CH - 22 && eb.y <= this.CH - 10) {
        b.enemyBullets.splice(i, 1);
        b.lives -= 1;
        b.invuln = 1.6;
        b.explosions.push({ x: b.px, y: this.CH - 16, life: 0.45, color: '#ff595e' });
        this.synth.hit();
        if (b.lives <= 0) {
          b.state = 'gameover';
          this.synth.gameOver();
          this.checkBlasterHighScore();
        }
      }
    }

    // Explosions
    for (let i = b.explosions.length - 1; i >= 0; i--) {
      b.explosions[i].life -= dt;
      if (b.explosions[i].life <= 0) b.explosions.splice(i, 1);
    }
  }

  checkBlasterHighScore() {
    if (this.blaster.score > this.scores.blaster) {
      this.scores.blaster = this.blaster.score;
      this.saveScores();
      this.onStateChange(this.getSnapshot());
    }
  }

  renderBlaster(ctx, t) {
    const b = this.blaster;
    ctx.fillStyle = '#090814';
    ctx.fillRect(0, 0, this.CW, this.CH);

    // Starfield
    for (const s of this.stars) {
      ctx.fillStyle = s.col;
      ctx.fillRect(Math.round(s.x), Math.round(s.y), 1, 1);
    }

    // Top HUD strip background (text rendered razor-sharp in HiDPI pass)
    ctx.fillStyle = '#141129';
    ctx.fillRect(0, 0, this.CW, 16);
    ctx.fillStyle = '#2f274d';
    ctx.fillRect(0, 16, this.CW, 1);
    // Lives pips
    for (let i = 0; i < b.lives; i++) {
      ctx.fillStyle = '#ff6b9d';
      ctx.fillRect(268 + i * 14, 5, 8, 5);
      ctx.fillRect(271 + i * 14, 3, 2, 2);
    }

    // Bonus UFO
    if (b.ufo) {
      const ux = Math.round(b.ufo.x);
      const uy = Math.round(b.ufo.y);
      ctx.fillStyle = '#ff595e';
      ctx.fillRect(ux - 8, uy, 16, 4);
      ctx.fillStyle = '#ffcf56';
      ctx.fillRect(ux - 5, uy - 3, 10, 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ux - 5 + (Math.floor(t * 10) % 3) * 4, uy + 1, 2, 2);
    }

    // Alien invaders (2-frame pixel wiggle)
    const flap = Math.floor(t * 3.5) % 2;
    for (const al of b.aliens) {
      if (!al.alive) continue;
      const ax = Math.round(al.x);
      const ay = Math.round(al.y);
      ctx.fillStyle = al.color;
      ctx.fillRect(ax + 3, ay, 8, 2);
      ctx.fillRect(ax + 1, ay + 2, 12, 5);
      ctx.fillStyle = '#090814';
      ctx.fillRect(ax + 4, ay + 3, 2, 2);
      ctx.fillRect(ax + 8, ay + 3, 2, 2);
      ctx.fillStyle = al.color;
      if (flap) {
        ctx.fillRect(ax, ay + 6, 2, 3);
        ctx.fillRect(ax + 12, ay + 6, 2, 3);
        ctx.fillRect(ax + 4, ay + 7, 2, 2);
        ctx.fillRect(ax + 8, ay + 7, 2, 2);
      } else {
        ctx.fillRect(ax + 2, ay + 7, 2, 3);
        ctx.fillRect(ax + 10, ay + 7, 2, 3);
      }
    }

    // Player Starfighter
    if (b.lives > 0 && (b.invuln <= 0 || Math.floor(t * 16) % 2 === 0)) {
      const px = Math.round(b.px);
      const py = this.CH - 18;
      ctx.fillStyle = '#5ce1e6';
      ctx.fillRect(px - 8, py + 4, 16, 5);
      ctx.fillRect(px - 5, py + 1, 10, 4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(px - 1, py - 3, 2, 5);
      ctx.fillStyle = '#ff6b9d';
      ctx.fillRect(px - 7, py + 3, 2, 3);
      ctx.fillRect(px + 5, py + 3, 2, 3);
    }

    // Lasers
    ctx.fillStyle = '#ffdf5e';
    for (const bl of b.bullets) {
      ctx.fillRect(Math.round(bl.x) - 1, Math.round(bl.y), 2, 6);
    }
    ctx.fillStyle = '#ff6b9d';
    for (const eb of b.enemyBullets) {
      ctx.fillRect(Math.round(eb.x) - 1, Math.round(eb.y), 2, 5);
    }

    // Explosions
    for (const ex of b.explosions) {
      const r = Math.round((1 - ex.life / 0.4) * 10);
      ctx.fillStyle = ex.color;
      ctx.fillRect(Math.round(ex.x - r), Math.round(ex.y), 2, 2);
      ctx.fillRect(Math.round(ex.x + r), Math.round(ex.y), 2, 2);
      ctx.fillRect(Math.round(ex.x), Math.round(ex.y - r), 2, 2);
      ctx.fillRect(Math.round(ex.x), Math.round(ex.y + r), 2, 2);
    }
  }

  renderBlasterHiDpi(ctx, t) {
    const b = this.blaster;
    const s = this.scale;
    const hudPx = Math.max(9, Math.round(5.4 * s));
    ctx.font = `${hudPx}px "Press Start 2P", Consolas, monospace`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';

    const hy = Math.round(8.5 * s);
    ctx.fillStyle = '#5ce1e6';
    ctx.fillText(`SCORE ${String(b.score).padStart(5, '0')}`, Math.round(8 * s), hy);
    ctx.fillStyle = '#ffbe55';
    ctx.fillText(`HI ${String(this.scores.blaster).padStart(5, '0')}`, Math.round(124 * s), hy);
    ctx.fillStyle = '#64e38c';
    ctx.fillText(`W${b.wave}`, Math.round(224 * s), hy);

    for (const ex of b.explosions) {
      if (!ex.text) continue;
      ctx.fillStyle = '#fff5c0';
      ctx.textAlign = 'center';
      ctx.fillText(ex.text, Math.round(ex.x * s), Math.round((ex.y - 6) * s));
    }
    ctx.textAlign = 'left';

    if (b.state !== 'playing') {
      this.drawOverlayBannerHiDpi(
        ctx,
        b.state === 'title' ? 'STAR BLASTER 1984' : 'GAME OVER',
        b.state === 'title' ? 'PRESS SPACE / CLICK TO START' : `FINAL SCORE: ${b.score}  ·  SPACE TO RETRY`,
        b.state === 'title' ? '#5ce1e6' : '#ff6b6b',
        t
      );
    }
  }

  // =========================================================================
  // GAME 3: NEON SNAKE DX (Classic Retro Arcade Grid Snake)
  // =========================================================================
  resetSnake() {
    this.snake = {
      state: 'title', // 'title' | 'playing' | 'paused' | 'gameover'
      cols: 28,
      rows: 16,
      cell: 10,
      ox: 20,
      oy: 24,
      body: [
        { x: 10, y: 8 },
        { x: 9, y: 8 },
        { x: 8, y: 8 },
      ],
      dir: { x: 1, y: 0 },
      nextDir: { x: 1, y: 0 },
      apple: { x: 20, y: 8 },
      bonus: null,
      score: 0,
      stepAcc: 0,
      applesEaten: 0,
    };
  }

  startSnake() {
    this.resetSnake();
    this.snake.state = 'playing';
    this.spawnSnakeApple();
    this.synth.coin();
  }

  spawnSnakeApple() {
    const s = this.snake;
    for (let tries = 0; tries < 200; tries++) {
      const ax = Math.floor(Math.random() * s.cols);
      const ay = Math.floor(Math.random() * s.rows);
      if (!s.body.some((seg) => seg.x === ax && seg.y === ay)) {
        s.apple = { x: ax, y: ay };
        return;
      }
    }
  }

  handleSnakeKey(code) {
    const s = this.snake;
    if (code === 'Space' || code === 'Enter') {
      if (s.state === 'title' || s.state === 'gameover') {
        this.startSnake();
      } else {
        s.state = s.state === 'playing' ? 'paused' : 'playing';
      }
      return;
    }
    if (s.state !== 'playing') return;
    if ((code === 'ArrowUp' || code === 'KeyW') && s.dir.y !== 1) s.nextDir = { x: 0, y: -1 };
    else if ((code === 'ArrowDown' || code === 'KeyS') && s.dir.y !== -1) s.nextDir = { x: 0, y: 1 };
    else if ((code === 'ArrowLeft' || code === 'KeyA') && s.dir.x !== 1) s.nextDir = { x: -1, y: 0 };
    else if ((code === 'ArrowRight' || code === 'KeyD') && s.dir.x !== -1) s.nextDir = { x: 1, y: 0 };
  }

  updateSnake(dt) {
    const s = this.snake;
    if (s.state !== 'playing') return;

    if (s.bonus) {
      s.bonus.ttl -= dt;
      if (s.bonus.ttl <= 0) s.bonus = null;
    }

    const stepInterval = Math.max(0.055, 0.125 - Math.min(s.applesEaten, 22) * 0.003);
    s.stepAcc += dt;
    while (s.stepAcc >= stepInterval) {
      s.stepAcc -= stepInterval;
      s.dir = s.nextDir;
      const head = { x: s.body[0].x + s.dir.x, y: s.body[0].y + s.dir.y };
      const hitWall = head.x < 0 || head.x >= s.cols || head.y < 0 || head.y >= s.rows;
      const hitSelf = s.body.some((seg) => seg.x === head.x && seg.y === head.y);
      if (hitWall || hitSelf) {
        s.state = 'gameover';
        this.synth.gameOver();
        this.checkSnakeHighScore();
        return;
      }

      s.body.unshift(head);

      if (head.x === s.apple.x && head.y === s.apple.y) {
        s.score += 10;
        s.applesEaten += 1;
        this.synth.eat();
        this.spawnSnakeApple();
        if (s.applesEaten % 5 === 0) {
          this.onRewardCoins(5, 'Neon Snake Streak!');
          s.bonus = {
            x: Math.floor(Math.random() * s.cols),
            y: Math.floor(Math.random() * s.rows),
            ttl: 7,
          };
        }
        this.checkSnakeHighScore();
      } else if (s.bonus && head.x === s.bonus.x && head.y === s.bonus.y) {
        s.score += 50;
        s.bonus = null;
        this.synth.bonus();
        this.checkSnakeHighScore();
      } else {
        s.body.pop();
      }
    }
  }

  checkSnakeHighScore() {
    if (this.snake.score > this.scores.snake) {
      this.scores.snake = this.snake.score;
      this.saveScores();
      this.onStateChange(this.getSnapshot());
    }
  }

  renderSnake(ctx, t) {
    const s = this.snake;
    ctx.fillStyle = '#090d12';
    ctx.fillRect(0, 0, this.CW, this.CH);

    // Top HUD background (text rendered razor-sharp in HiDPI pass)
    ctx.fillStyle = '#101c1c';
    ctx.fillRect(0, 0, this.CW, 16);
    ctx.fillStyle = '#254a42';
    ctx.fillRect(0, 16, this.CW, 1);

    // Grid playfield
    const gw = s.cols * s.cell;
    const gh = s.rows * s.cell;
    ctx.fillStyle = '#0e171f';
    ctx.fillRect(s.ox, s.oy, gw, gh);
    ctx.strokeStyle = '#64e38c';
    ctx.lineWidth = 2;
    ctx.strokeRect(s.ox - 1, s.oy - 1, gw + 2, gh + 2);

    ctx.fillStyle = 'rgba(100, 227, 140, 0.06)';
    for (let x = 1; x < s.cols; x++) ctx.fillRect(s.ox + x * s.cell, s.oy, 1, gh);
    for (let y = 1; y < s.rows; y++) ctx.fillRect(s.ox, s.oy + y * s.cell, gw, 1);

    // Ruby Apple
    const pulse = Math.sin(t * 7) > 0;
    const ax = s.ox + s.apple.x * s.cell;
    const ay = s.oy + s.apple.y * s.cell;
    ctx.fillStyle = pulse ? '#ff595e' : '#ff8589';
    ctx.fillRect(ax + 2, ay + 2, s.cell - 4, s.cell - 4);
    ctx.fillStyle = '#64e38c';
    ctx.fillRect(ax + 4, ay + 1, 2, 2);

    // Bonus Golden Berry
    if (s.bonus && Math.floor(t * 8) % 2 === 0) {
      const bx = s.ox + s.bonus.x * s.cell;
      const by = s.oy + s.bonus.y * s.cell;
      ctx.fillStyle = '#ffcf56';
      ctx.fillRect(bx + 1, by + 1, s.cell - 2, s.cell - 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(bx + 3, by + 3, 2, 2);
    }

    // Neon Snake Body
    s.body.forEach((seg, i) => {
      const sx = s.ox + seg.x * s.cell;
      const sy = s.oy + seg.y * s.cell;
      const isHead = i === 0;
      ctx.fillStyle = isHead ? '#b8ffcf' : (i % 2 === 0 ? '#64e38c' : '#3db86a');
      ctx.fillRect(sx + 1, sy + 1, s.cell - 2, s.cell - 2);
      if (isHead) {
        ctx.fillStyle = '#090d12';
        ctx.fillRect(sx + 3, sy + 3, 2, 2);
        ctx.fillRect(sx + 6, sy + 3, 2, 2);
      }
    });
  }

  renderSnakeHiDpi(ctx, t) {
    const sn = this.snake;
    const s = this.scale;
    const hudPx = Math.max(9, Math.round(5.4 * s));
    ctx.font = `${hudPx}px "Press Start 2P", Consolas, monospace`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';

    const hy = Math.round(8.5 * s);
    ctx.fillStyle = '#64e38c';
    ctx.fillText(`SCORE ${String(sn.score).padStart(4, '0')}`, Math.round(12 * s), hy);
    ctx.fillStyle = '#ffbe55';
    ctx.fillText(`HI ${String(this.scores.snake).padStart(4, '0')}`, Math.round(132 * s), hy);
    ctx.fillStyle = '#5ce1e6';
    ctx.fillText(`LEN ${sn.body.length}`, Math.round(244 * s), hy);

    if (sn.state !== 'playing') {
      const title = sn.state === 'title' ? 'NEON SNAKE DX' : sn.state === 'paused' ? 'PAUSED' : 'GAME OVER';
      const sub = sn.state === 'paused'
        ? 'PRESS SPACE TO RESUME'
        : sn.state === 'title'
          ? 'PRESS SPACE / CLICK TO PLAY'
          : `SCORE: ${sn.score}  ·  SPACE TO RETRY`;
      this.drawOverlayBannerHiDpi(ctx, title, sub, sn.state === 'gameover' ? '#ff6b6b' : '#64e38c', t);
    }
  }

  drawOverlayBannerHiDpi(ctx, title, subtitle, accent, t) {
    const s = this.scale;
    const bx = Math.round(28 * s);
    const by = Math.round(70 * s);
    const bw = Math.round((this.CW - 56) * s);
    const bh = Math.round(62 * s);
    const border = Math.max(2, Math.round(1.5 * s));

    ctx.fillStyle = 'rgba(8, 6, 16, 0.84)';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = accent;
    ctx.lineWidth = border;
    ctx.strokeRect(bx + border / 2, by + border / 2, bw - border, bh - border);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const titlePx = Math.max(12, Math.round(8.5 * s));
    ctx.font = `${titlePx}px "Press Start 2P", Consolas, monospace`;
    ctx.fillStyle = '#090810';
    ctx.fillText(title, Math.round((this.CW / 2) * s) + 2, Math.round(92 * s) + 2);
    ctx.fillStyle = accent;
    ctx.fillText(title, Math.round((this.CW / 2) * s), Math.round(92 * s));

    if (Math.sin(t * 5) > -0.45) {
      const subPx = Math.max(9, Math.round(5.0 * s));
      ctx.font = `${subPx}px "Press Start 2P", Consolas, monospace`;
      ctx.fillStyle = '#f7eedc';
      ctx.fillText(subtitle, Math.round((this.CW / 2) * s), Math.round(115 * s));
    }
    ctx.textAlign = 'left';
  }

  tick(t, dt) {
    if (!this.active || !this.cctx || !this.octx) return;
    if (this.currentGameId !== 'blaster' && this.currentGameId !== 'snake') return;

    if (this.canvasEl.width === 0 || this.canvasEl.height === 0) {
      this.resize();
    }

    if (this.currentGameId === 'blaster') {
      this.updateBlaster(dt, t);
      this.renderBlaster(this.octx, t);
    } else if (this.currentGameId === 'snake') {
      this.updateSnake(dt);
      this.renderSnake(this.octx, t);
    }

    // Blit crisp 320x200 pixel buffer to HiDPI display canvas
    this.cctx.setTransform(1, 0, 0, 1, 0, 0);
    this.cctx.imageSmoothingEnabled = false;
    this.cctx.clearRect(0, 0, this.canvasEl.width, this.canvasEl.height);
    this.cctx.drawImage(this.offscreen, 0, 0, this.canvasEl.width, this.canvasEl.height);

    // Draw razor-sharp HiDPI HUD & banner typography on top
    this.cctx.save();
    this.cctx.scale(this.dpr, this.dpr);
    if (this.currentGameId === 'blaster') {
      this.renderBlasterHiDpi(this.cctx, t);
    } else if (this.currentGameId === 'snake') {
      this.renderSnakeHiDpi(this.cctx, t);
    }
    this.cctx.restore();
  }
}
