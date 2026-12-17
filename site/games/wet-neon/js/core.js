'use strict';
// ---- helpers ----
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const FONT = '"Segoe UI","Helvetica Neue",Helvetica,Arial,sans-serif';
function mulberry(seed) {
  return function () {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// ---- saved progress ----
const Save = {
  data: { best: 0, bestDist: 0, runs: 0, passes: 0, volume: 0.7 },
  load() { try { Object.assign(this.data, JSON.parse(localStorage.getItem('wetneon_save') || '{}')); } catch (e) {} },
  write() { try { localStorage.setItem('wetneon_save', JSON.stringify(this.data)); } catch (e) {} }
};
Save.load();

// ---- input: keyboard, mouse, gamepad ----
const Input = {
  keys: {}, hit: {}, act: {}, pad: null, prevB: [], pd: {}, usingPad: false,
  m: { x: -1, y: -1, click: false, moved: false, down: false },
  init(canvas) {
    this.canvas = canvas;
    addEventListener('keydown', e => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.hit[e.code] = true;
      this.keys[e.code] = true; this.usingPad = false; Snd.unlock();
    });
    addEventListener('keyup', e => { this.keys[e.code] = false; });
    addEventListener('blur', () => { this.keys = {}; this.m.down = false; });
    const pos = e => {
      const r = canvas.getBoundingClientRect();
      this.m.x = (e.clientX - r.left) * canvas.width / r.width;
      this.m.y = (e.clientY - r.top) * canvas.height / r.height;
    };
    canvas.addEventListener('mousemove', e => { pos(e); this.m.moved = true; this.usingPad = false; });
    canvas.addEventListener('mousedown', e => { pos(e); this.m.click = true; this.m.down = true; this.usingPad = false; Snd.unlock(); });
    addEventListener('mouseup', () => { this.m.down = false; });
    addEventListener('contextmenu', e => e.preventDefault());
  },
  poll() {
    const K = this.hit, a = {};
    const kh = (...c) => c.some(x => K[x]);
    a.up = kh('ArrowUp', 'KeyW'); a.down = kh('ArrowDown', 'KeyS');
    a.left = kh('ArrowLeft', 'KeyA'); a.right = kh('ArrowRight', 'KeyD');
    a.ok = kh('Enter', 'Space', 'NumpadEnter'); a.back = kh('Escape', 'Backspace');
    a.pause = kh('Escape', 'KeyP'); a.restart = kh('KeyR'); a.full = kh('KeyF');
    let p = null;
    try { const ps = navigator.getGamepads ? navigator.getGamepads() : []; for (const g of ps) if (g && g.connected) { p = g; break; } } catch (e) {}
    this.pad = p;
    if (p) {
      const b = i => !!(p.buttons[i] && p.buttons[i].pressed);
      const ax = p.axes[0] || 0, ay = p.axes[1] || 0;
      const dirs = { left: ax < -0.6 || b(14), right: ax > 0.6 || b(15), up: ay < -0.6 || b(12), down: ay > 0.6 || b(13) };
      for (const k in dirs) { if (dirs[k] && !this.pd[k]) a[k] = true; this.pd[k] = dirs[k]; }
      let any = Math.abs(ax) > 0.5 || Math.abs(ay) > 0.5;
      for (let i = 0; i < p.buttons.length; i++) if (b(i)) any = true;
      if (b(0) && !this.prevB[0]) a.ok = true;
      if (b(1) && !this.prevB[1]) a.back = true;
      if (b(9) && !this.prevB[9]) a.pause = true;
      if (b(3) && !this.prevB[3]) a.restart = true;
      this.prevB = p.buttons.map(x => x.pressed);
      if (any) { this.usingPad = true; Snd.unlock(); }
    }
    this.act = a;
  },
  ctl() {
    const k = this.keys;
    let s = ((k.ArrowRight || k.KeyD) ? 1 : 0) - ((k.ArrowLeft || k.KeyA) ? 1 : 0);
    let thr = (k.ArrowUp || k.KeyW) ? 1 : 0, brk = (k.ArrowDown || k.KeyS) ? 1 : 0;
    let dr = !!k.Space, bo = !!(k.ShiftLeft || k.ShiftRight || k.KeyE);
    const p = this.pad;
    if (p) {
      let ax = p.axes[0] || 0; if (Math.abs(ax) < 0.15) ax = 0;
      if (p.buttons[14] && p.buttons[14].pressed) ax = -1;
      if (p.buttons[15] && p.buttons[15].pressed) ax = 1;
      if (Math.abs(ax) > Math.abs(s)) s = ax;
      const v = i => p.buttons[i] ? p.buttons[i].value : 0;
      thr = Math.max(thr, v(0), v(7)); brk = Math.max(brk, v(6));
      dr = dr || v(2) > 0.5 || v(4) > 0.5; bo = bo || v(1) > 0.5 || v(5) > 0.5;
    }
    return { steer: s, thr, brk, drift: dr, boost: bo };
  },
  endFrame() { this.hit = {}; this.m.click = false; this.m.moved = false; }
};

// ---- synthesised sound ----
const Snd = {
  ctx: null, vol: clamp(Save.data.volume, 0, 1),
  unlock() {
    try {
      if (!this.ctx) {
        const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
        const c = this.ctx = new C();
        this.master = c.createGain(); this.master.gain.value = this.vol * 0.8; this.master.connect(c.destination);
        const nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = nb.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        this.nb = nb;
        const noise = (type, f, q) => {
          const s = c.createBufferSource(); s.buffer = nb; s.loop = true;
          const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q || 1;
          const g = c.createGain(); g.gain.value = 0;
          s.connect(fl); fl.connect(g); g.connect(this.master); s.start(); return { g, fl };
        };
        this.rain = noise('highpass', 2600); this.rain.g.gain.value = 0.05;
        this.scr = noise('bandpass', 1700, 4); this.nit = noise('bandpass', 700, 0.7);
        const o1 = c.createOscillator(), o2 = c.createOscillator(), lp = c.createBiquadFilter(), eg = c.createGain();
        o1.type = 'sawtooth'; o2.type = 'square'; lp.type = 'lowpass'; lp.frequency.value = 500; eg.gain.value = 0;
        o1.connect(lp); o2.connect(lp); lp.connect(eg); eg.connect(this.master); o1.start(); o2.start();
        this.eng = { o1, o2, lp, eg };
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
    } catch (e) {}
  },
  setVol(v) {
    this.vol = clamp(v, 0, 1); Save.data.volume = this.vol;
    if (this.master) this.master.gain.setTargetAtTime(this.vol * 0.8, this.ctx.currentTime, 0.03);
  },
  engine(sp, thr, boost, on) {
    if (!this.eng) return; const t = this.ctx.currentTime, e = this.eng;
    const f = 48 + sp * 140 + boost * 30;
    e.o1.frequency.setTargetAtTime(f, t, 0.05); e.o2.frequency.setTargetAtTime(f * 0.5, t, 0.05);
    e.lp.frequency.setTargetAtTime(350 + sp * 1300 + thr * 450, t, 0.08);
    e.eg.gain.setTargetAtTime(on ? 0.09 + 0.06 * thr : 0, t, 0.08);
  },
  loops(screech, nitro) {
    if (!this.eng) return; const t = this.ctx.currentTime;
    this.scr.g.gain.setTargetAtTime(screech * 0.07, t, 0.05);
    this.nit.g.gain.setTargetAtTime(nitro * 0.12, t, 0.06);
  },
  tone(f, d, type, v, slide) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t + d);
    g.gain.setValueAtTime(v || 0.15, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + d + 0.02);
  },
  burst(d, v, f, q) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime;
    const s = c.createBufferSource(); s.buffer = this.nb; const fl = c.createBiquadFilter();
    fl.type = 'bandpass'; fl.frequency.setValueAtTime(f, t); fl.frequency.exponentialRampToValueAtTime(Math.max(80, f * 0.2), t + d); fl.Q.value = q || 1;
    const g = c.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
    s.connect(fl); fl.connect(g); g.connect(this.master); s.start(t); s.stop(t + d + 0.02);
  },
  crash() { this.burst(0.5, 0.5, 900, 0.6); this.tone(90, 0.35, 'sawtooth', 0.25, 40); },
  whoosh() { this.burst(0.35, 0.18, 2400, 1.5); },
  charge() { this.tone(520, 0.12, 'triangle', 0.14, 900); setTimeout(() => this.tone(780, 0.18, 'triangle', 0.14, 1400), 70); },
  chime() { [660, 880, 1320].forEach((f, i) => setTimeout(() => this.tone(f, 0.3, 'sine', 0.13), i * 90)); },
  blip() { this.tone(440, 0.07, 'square', 0.07, 660); },
  ok() { this.tone(520, 0.1, 'square', 0.08, 1040); },
  boost() { this.burst(0.6, 0.25, 600, 0.8); this.tone(120, 0.5, 'sawtooth', 0.12, 400); },
  over() { this.tone(300, 0.7, 'sawtooth', 0.15, 60); }
};
