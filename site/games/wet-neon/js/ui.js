'use strict';
const canvas = document.getElementById('game'), ctx = canvas.getContext('2d');
Input.init(canvas);

function toggleFS() {
  try { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen(); } catch (e) {}
}
function fit() {
  let dpr = Math.min(window.devicePixelRatio || 1, 2); const w = innerWidth, h = innerHeight;
  if (w * h * dpr * dpr > 8.5e6) dpr = Math.sqrt(8.5e6 / (w * h));
  canvas.width = Math.max(320, Math.floor(w * dpr)); canvas.height = Math.max(200, Math.floor(h * dpr));
}
addEventListener('resize', fit); fit();

const UI = {
  state: 'title', sel: 0, lock: 0, everStarted: false, rects: [], items: [], sliderDrag: -1,
  playing() { return this.state === 'play' || this.state === 'pause' || this.state === 'over'; },
  begin() { Game.start(); this.state = 'play'; this.everStarted = true; this.sel = 0; Snd.ok(); },
  setState(s) { this.state = s; this.sel = 0; this.lock = 0.35; this.rects = []; },
  build() {
    const vol = { t: 'slider', label: 'SOUND VOLUME', get: () => Snd.vol, set: v => Snd.setVol(v) };
    const fs = { t: 'btn', label: () => 'FULL SCREEN: ' + (document.fullscreenElement ? 'ON' : 'OFF'), run: toggleFS };
    if (this.state === 'title') return [{ t: 'btn', label: 'START RACE', run: () => this.begin() }, vol, fs];
    if (this.state === 'pause') return [{ t: 'btn', label: 'RESUME', run: () => this.setState('play') }, vol, fs,
      { t: 'btn', label: 'RESTART', run: () => this.begin() }, { t: 'btn', label: 'QUIT TO TITLE', run: () => { this.setState('title'); Game.reset(); } }];
    return [{ t: 'btn', label: 'RACE AGAIN', run: () => this.begin() }, { t: 'btn', label: 'MAIN MENU', run: () => { this.setState('title'); Game.reset(); } }];
  },
  tick(dt) {
    Input.poll(); const a = Input.act, m = Input.m; this.lock -= dt;
    if (a.full) toggleFS();
    Hud.dt = 0;
    if (this.state === 'play') {
      if (a.pause) { this.setState('pause'); Snd.blip(); }
      else if (a.restart) this.begin();
      else {
        Game.update(dt, Input.ctl()); Hud.dt = dt;
        if (Game.over && Game.overT > 1.0) this.setState('over');
      }
    } else if (this.state === 'title') { Game.attract(dt); Hud.dt = dt; }
    else if (this.state === 'over') { Game.update(dt, null); Hud.dt = dt; }
    if (this.state !== 'play') this.menu(a, m);
    this.audio();
    this.draw();
  },
  menu(a, m) {
    this.items = this.build(); const n = this.items.length, it = this.items[this.sel];
    if (a.up) { this.sel = (this.sel + n - 1) % n; Snd.blip(); }
    if (a.down) { this.sel = (this.sel + 1) % n; Snd.blip(); }
    if (it && it.t === 'slider' && (a.left || a.right)) { it.set(clamp(it.get() + (a.right ? 0.1 : -0.1), 0, 1)); Snd.blip(); }
    if (m.moved) for (let i = 0; i < this.rects.length; i++) { const r = this.rects[i]; if (m.x >= r.x && m.x <= r.x + r.w && m.y >= r.y && m.y <= r.y + r.h) this.sel = i; }
    if (!m.down) this.sliderDrag = -1;
    if (m.click || m.down) {
      let hit = -1;
      for (let i = 0; i < this.rects.length; i++) { const r = this.rects[i]; if (m.x >= r.x && m.x <= r.x + r.w && m.y >= r.y && m.y <= r.y + r.h) hit = i; }
      if (m.click && hit >= 0 && this.items[hit].t === 'slider') this.sliderDrag = hit;
      if (this.sliderDrag >= 0) { const r = this.rects[this.sliderDrag]; this.items[this.sliderDrag].set(clamp((m.x - (r.x + r.w * 0.5)) / (r.w * 0.45), 0, 1)); this.sel = this.sliderDrag; }
      else if (m.click && this.lock <= 0) {
        if (hit >= 0) { this.sel = hit; this.items[hit].run && this.items[hit].run(); Snd.ok(); }
        else if (this.state === 'title' || this.state === 'over') this.begin();
      }
    }
    if (this.lock <= 0) {
      if (a.ok && it && it.t === 'btn') { it.run(); Snd.ok(); }
      if (a.back && this.state === 'pause') this.setState('play');
      if (a.pause && this.state === 'pause') this.setState('play');
      if (a.restart && this.state === 'over') this.begin();
    }
  },
  audio() {
    const G = Game, on = this.state === 'play' || this.state === 'over' || this.state === 'title';
    const c = this.state === 'play' ? Input.ctl() : { thr: 0 };
    Snd.engine(G.spd / WORLD.maxSpd, c.thr || 0, G.ba, on && !G.over || this.state === 'title');
    Snd.loops(this.state === 'play' ? Math.abs(G.drift) * (G.spd > 3000 ? 1 : 0) : 0, G.ba);
  },
  draw() {
    const W = canvas.width, H = canvas.height, u = clamp(Math.min(W / 1280, H / 720), 0.7, 3.2);
    R.draw(ctx, W, H);
    if (this.state === 'play') return;
    ctx.fillStyle = this.state === 'title' ? 'rgba(4,2,16,0.35)' : 'rgba(4,2,16,0.62)'; ctx.fillRect(0, 0, W, H);
    const cx = W / 2; let y = H * 0.16;
    if (this.state === 'title') {
      this.neon('WET NEON', cx, y + 30 * u, 120 * u);
      txt(ctx, 'NIGHT STREET RACING', cx, y + 112 * u, 26 * u, '#ff9af0', 'center', 700);
      y += 150 * u;
      if (Save.data.best > 0) txt(ctx, 'BEST ' + Save.data.best.toLocaleString('en-US') + '   RUNS ' + Save.data.runs, cx, y + 20 * u, 18 * u, '#9aa4ff', 'center', 700);
      y += 50 * u;
    } else if (this.state === 'pause') { txt(ctx, 'PAUSED', cx, y + 30 * u, 80 * u, '#ffffff', 'center'); y += 110 * u; }
    else {
      txt(ctx, "TIME'S UP", cx, y + 20 * u, 84 * u, '#ff4a7a', 'center');
      txt(ctx, 'SCORE ' + Game.score.toLocaleString('en-US'), cx, y + 100 * u, 50 * u, '#ffffff', 'center');
      txt(ctx, (Game.newBest ? 'NEW BEST!  ' : 'BEST ' + Save.data.best.toLocaleString('en-US') + '   ') + Math.floor(Game.dist / 100) + ' m   ' + Game.chosen + ' close passes', cx, y + 150 * u, 22 * u, Game.newBest ? '#ffd24a' : '#9aa4ff', 'center', 700);
      y += 200 * u;
    }
    this.rects = []; const iw = 520 * u, ih = 52 * u;
    this.items.forEach((it, i) => {
      const x = cx - iw / 2, yy = y + i * (ih + 12 * u), on = i === this.sel; this.rects.push({ x, y: yy, w: iw, h: ih });
      const g = ctx.createLinearGradient(x, 0, x + iw, 0);
      g.addColorStop(0, on ? 'rgba(255,70,200,0.55)' : 'rgba(30,20,70,0.6)'); g.addColorStop(1, on ? 'rgba(55,242,255,0.5)' : 'rgba(20,14,50,0.6)');
      ctx.fillStyle = g; rr(ctx, x, yy, iw, ih, 10 * u); ctx.fill();
      ctx.strokeStyle = on ? '#ffffff' : 'rgba(150,160,255,0.35)'; ctx.lineWidth = on ? 3 : 1.5; rr(ctx, x, yy, iw, ih, 10 * u); ctx.stroke();
      const lab = typeof it.label === 'function' ? it.label() : it.label;
      if (it.t === 'slider') {
        txt(ctx, lab, x + 22 * u, yy + ih / 2, 22 * u, '#ffffff', 'left');
        const bx = x + iw * 0.5, bw = iw * 0.45; Hud.bar(ctx, bx, yy + ih / 2 - 6 * u, bw, 12 * u, it.get(), '#37f2ff', '#ff46d2');
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(bx + bw * it.get(), yy + ih / 2, 9 * u, 0, 7); ctx.fill();
      } else txt(ctx, lab, cx, yy + ih / 2, 24 * u, '#ffffff', 'center');
    });
    let hy = y + this.items.length * (ih + 12 * u) + 20 * u;
    if (this.state === 'title') {
      const L = Input.usingPad ? ['LEFT STICK  steer', 'A / RT  gas      LT  brake', 'X / LB  drift      B / RB  nitro', 'START  pause'] :
        ['A D / ARROWS  steer      W / UP  gas      S / DOWN  brake', 'SPACE  drift (hold while steering)      SHIFT  nitro', 'ESC  pause      F  full screen      R  restart'];
      L.forEach((s, i) => txt(ctx, s, cx, hy + i * 28 * u, 17 * u, '#c8ccff', 'center', 600));
      txt(ctx, 'Your headlights light the way. Pass traffic close ON PURPOSE to charge nitro.', cx, H - 40 * u, 17 * u, '#37f2ff', 'center', 600);
    } else if (this.state === 'over') txt(ctx, 'ENTER / SPACE / CLICK to race again', cx, hy + 6 * u, 18 * u, '#c8ccff', 'center', 600);
  },
  neon(s, x, y, size) {
    const c = ctx; c.font = '900 italic ' + size + 'px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.globalCompositeOperation = 'lighter'; c.lineJoin = 'round';
    for (const [w, col] of [[size * 0.22, 'rgba(255,40,200,0.12)'], [size * 0.12, 'rgba(255,60,210,0.25)'], [size * 0.05, 'rgba(120,240,255,0.6)']]) { c.lineWidth = w; c.strokeStyle = col; c.strokeText(s, x, y); }
    c.globalCompositeOperation = 'source-over';
    const g = c.createLinearGradient(0, y - size / 2, 0, y + size / 2); g.addColorStop(0, '#ffffff'); g.addColorStop(0.55, '#ff9af0'); g.addColorStop(1, '#37f2ff');
    c.fillStyle = g; c.fillText(s, x, y);
  }
};
Game.reset();

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  try { const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now; UI.tick(dt); }
  catch (e) { console.error(e); }
  finally { Input.endFrame(); }
}
requestAnimationFrame(frame);
addEventListener('blur', () => { if (UI.state === 'play') UI.setState('pause'); });
document.addEventListener('visibilitychange', () => { if (document.hidden && UI.state === 'play') UI.setState('pause'); });

window.rage = {
  get started() { return UI.everStarted && UI.state !== 'title'; },
  get over() { return !!Game.over; },
  get score() { return Game.score; }
};
