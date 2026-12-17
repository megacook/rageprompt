'use strict';
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const rgb = a => 'rgb(' + (a[0] | 0) + ',' + (a[1] | 0) + ',' + (a[2] | 0) + ')';
const rgba = (a, al) => 'rgba(' + (a[0] | 0) + ',' + (a[1] | 0) + ',' + (a[2] | 0) + ',' + al + ')';
function hslRgb(h, s, l) {
  h = (h % 360) / 360; const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = t => { t = (t + 1) % 1; return 255 * (t < 1 / 6 ? p + (q - p) * 6 * t : t < 0.5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p); };
  return [f(h + 1 / 3), f(h), f(h - 1 / 3)];
}
const RD0 = [10, 12, 28], RD1 = [60, 68, 116], GR0 = [6, 5, 16], GR1 = [34, 30, 66];
const CYAN = [40, 230, 255], MAG = [255, 50, 200];

// a new colour world every checkpoint: edge A, edge B, sky top, haze
const PALS = [
  { a: [40, 230, 255], b: [255, 50, 200], top: [21, 10, 58], haze: [255, 70, 200] },
  { a: [255, 160, 40], b: [40, 220, 200], top: [38, 12, 30], haze: [255, 110, 50] },
  { a: [120, 255, 120], b: [200, 70, 255], top: [10, 24, 50], haze: [90, 220, 160] },
  { a: [80, 140, 255], b: [255, 60, 80], top: [12, 14, 62], haze: [110, 120, 255] }
];

const R = {
  P: [], bk: [], refl: [], layers: [], cur: JSON.parse(JSON.stringify(PALS[0])), bolt: 0,
  init() {
    for (let i = 0; i <= WORLD.D + 4; i++) { this.P.push({ z: 0, sc: 0, cx: 0, y: 0, w: 0, L: 0, seg: null }); this.bk.push([]); }
    this.layers = [this.skyline(1400, 260, 11, [34, 18, 66], [255, 90, 220]), this.skyline(1400, 200, 23, [14, 9, 36], [90, 230, 255])];
  },
  skyline(w, h, seed, col, win) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d'), r = mulberry(seed);
    let x = 0;
    while (x < w) {
      const bw = Math.min(w - x, 36 + r() * 90), bh = h * (0.25 + r() * 0.7);
      c.fillStyle = rgb(col); c.fillRect(x, h - bh, bw, bh);
      if (r() < 0.25) c.fillRect(x + bw / 2 - 1, h - bh - 24, 2, 24);
      for (let wy = h - bh + 8; wy < h - 6; wy += 11) for (let wx = x + 5; wx < x + bw - 6; wx += 9)
        if (r() < 0.22) { c.fillStyle = rgba(win, 0.25 + r() * 0.4); c.fillRect(wx, wy, 4, 6); }
      x += bw + 1;
    }
    return cv;
  },
  strip(c, a, b, l0, l1) {
    c.beginPath(); c.moveTo(a.cx + l0 * a.w, a.y); c.lineTo(a.cx + l1 * a.w, a.y);
    c.lineTo(b.cx + l1 * b.w, b.y); c.lineTo(b.cx + l0 * b.w, b.y); c.closePath(); c.fill();
  },
  pushRefl(x, y, w, len, col, al) { if (this.refl.length < 260) this.refl.push({ x, y, w, len, col, al }); },

  draw(c, W, H) {
    const G = Game, S = H / 2, hy = H * 0.4, D = WORLD.D, segL = WORLD.segL, N = Track.N, segs = Track.segs, P = this.P;
    const camD = WORLD.camD * (1 - 0.14 * G.ba - 0.07 * (G.kick || 0)), camX = G.x * WORLD.roadW;
    G.view.W = W; G.view.H = H;
    const tp = PALS[UI.playing() ? G.stage % PALS.length : 0], cu = this.cur, k = Math.min(1, Hud.dt * 1.5);
    for (const f of ['a', 'b', 'top', 'haze']) for (let i = 0; i < 3; i++) cu[f][i] += (tp[f][i] - cu[f][i]) * k;
    this.bolt = Math.max(0, this.bolt - Hud.dt * 3);
    if (Hud.dt > 0 && Math.random() < Hud.dt * 0.08) { this.bolt = 1; setTimeout(() => Snd.burst(1.4, 0.18, 260, 0.5), 400); }
    G.cs.x = W / 2; G.cs.y = hy + S * camD / WORLD.playerZ * WORLD.camH; G.cs.w = 440 * camD / WORLD.playerZ * S;
    const sh = G.shake * H * 0.012;
    c.save(); c.translate((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh);
    // sky
    let g = c.createLinearGradient(0, 0, 0, hy);
    g.addColorStop(0, '#04020f'); g.addColorStop(0.6, rgb(cu.top)); g.addColorStop(1, rgb(mix(cu.top, cu.haze, 0.45)));
    c.fillStyle = g; c.fillRect(-20, -20, W + 40, hy + 20);
    if (this.bolt > 0.02) { c.fillStyle = 'rgba(205,195,255,' + this.bolt * (0.3 + 0.2 * Math.random()) + ')'; c.fillRect(-20, -20, W + 40, hy + 20); }
    for (let k = 0; k < 2; k++) {
      const dh = H * (k ? 0.17 : 0.24), im = this.layers[k], tw = im.width * dh / im.height;
      let x = (((-G.bgX * (k ? 1 : 0.45)) % tw) + tw) % tw - tw;
      for (; x < W; x += tw) c.drawImage(im, x, hy - dh, tw + 1, dh + 1);
    }
    c.fillStyle = rgb(GR0); c.fillRect(-20, hy, W + 40, H - hy + 20);
    g = c.createLinearGradient(0, hy - H * 0.12, 0, hy + H * 0.05);
    g.addColorStop(0, rgba(cu.haze, 0)); g.addColorStop(0.7, rgba(cu.haze, 0.38)); g.addColorStop(1, 'rgba(60,20,110,0)');
    c.fillStyle = g; c.fillRect(0, hy - H * 0.12, W, H * 0.17);

    // project the road
    const frac = G.pos % segL, base = Math.floor(G.pos / segL);
    let xo = 0, dx = -segs[base % N].curve * (frac / segL);
    for (let n = 0; n <= D + 3; n++) {
      const sg = segs[(base + n) % N], p = P[n]; let z = n * segL - frac; if (z < 60) z = 60;
      p.z = z; p.sc = camD / z; p.cx = W / 2 + p.sc * (xo - camX) * S; p.y = hy + p.sc * WORLD.camH * S; p.w = p.sc * WORLD.roadW * S; p.seg = sg;
      const d = Math.max(0, 1 - n / 95), lat = Math.exp(-Math.pow((p.cx - W / 2) / (W * (0.15 + 0.2 * (1 - n / D))), 2));
      p.L = Math.min(1, Math.pow(d, 1.4) * lat * (1 + 0.3 * G.ba) + sg.pool * 0.5);
      xo += dx; dx += sg.curve;
    }
    // bucket the traffic by distance
    for (let n = 0; n <= D; n++) this.bk[n].length = 0;
    for (const car of G.cars) {
      const cz = Track.wrapD(car.z - G.pos); if (cz < 90) continue;
      const n = Math.floor((cz + frac) / segL); if (n >= D) continue;
      const t = clamp((cz - (n * segL - frac)) / segL, 0, 1), a = P[n], b = P[n + 1], sc = camD / cz;
      this.bk[n].push({ x: lerp(a.cx, b.cx, t) + car.x * WORLD.roadW * sc * S, y: hy + sc * WORLD.camH * S, w: 400 * sc * S, car, L: lerp(a.L, b.L, t) });
    }
    this.refl.length = 0;
    for (let n = D - 1; n >= 0; n--) {
      const a = P[n], b = P[n + 1], sg = a.seg, L = (a.L + b.L) / 2;
      if (a.y < hy) continue;
      c.fillStyle = rgb(mix(GR0, GR1, L * 0.6)); c.fillRect(0, b.y, W, a.y - b.y + 1);
      const rc = mix(RD0, RD1, L); c.fillStyle = rgb(rc); this.strip(c, a, b, -1, 1);
      const kk = 0.22 + 0.78 * L, band = (sg.i >> 2) & 1;
      c.fillStyle = rgb(mix(rc, band ? cu.a : cu.b, kk)); this.strip(c, a, b, -1.0, -0.9);
      c.fillStyle = rgb(mix(rc, band ? cu.b : cu.a, kk)); this.strip(c, a, b, 0.9, 1.0);
      c.fillStyle = rgb(mix(GR0, GR1, L * 0.5)); this.strip(c, a, b, -1.12, -1.0); this.strip(c, a, b, 1.0, 1.12);
      if ((sg.i & 3) < 2) { c.fillStyle = rgb(mix(rc, [200, 210, 255], 0.2 + 0.7 * L)); this.strip(c, a, b, 0.315, 0.345); this.strip(c, a, b, -0.345, -0.315); }
      for (const bd of sg.b) this.building(c, bd, n, W, S);
      if (sg.lampSide) this.lamp(c, a, sg, S);
      for (const o of this.bk[n]) { Hud.car(c, o.x, o.y, o.w, o.car.hue, o.L, false); this.pushRefl(o.x - o.w * 0.3, o.y, o.w * 0.1, o.w * 1.0, [255, 40, 70], 0.4); this.pushRefl(o.x + o.w * 0.3, o.y, o.w * 0.1, o.w * 1.0, [255, 40, 70], 0.4); }
    }
    // wet-road reflections of every light
    c.globalCompositeOperation = 'lighter';
    for (const r of this.refl) {
      const gr = c.createLinearGradient(0, r.y, 0, r.y + r.len); gr.addColorStop(0, rgba(r.col, r.al)); gr.addColorStop(1, rgba(r.col, 0));
      c.fillStyle = gr; c.fillRect(r.x - r.w / 2, r.y, r.w, r.len);
    }
    c.globalCompositeOperation = 'source-over';
    Hud.beams(c, W, H, hy); Hud.player(c);
    Hud.particles(c);
    c.restore();
    Hud.overlay(c, W, H);
  },

  lamp(c, a, sg, S) {
    const side = sg.lampSide, h = 1500 * a.sc * S; if (h < 3) return;
    const x = a.cx + side * 1.22 * a.w, lw = Math.max(1, a.w * 0.012), arm = a.w * 0.26, hx = x - side * arm, hyy = a.y - h;
    c.fillStyle = rgb(mix([20, 18, 44], [96, 90, 140], a.L)); c.fillRect(x - lw / 2, hyy, lw, h);
    c.fillRect(Math.min(x, hx), hyy, arm, lw);
    c.globalCompositeOperation = 'lighter';
    const r = Math.max(6, a.w * 0.4), g = c.createRadialGradient(hx, hyy, 0, hx, hyy, r);
    g.addColorStop(0, 'rgba(255,215,140,0.95)'); g.addColorStop(0.2, 'rgba(255,160,70,0.4)'); g.addColorStop(1, 'rgba(255,120,40,0)');
    c.fillStyle = g; c.fillRect(hx - r, hyy - r, r * 2, r * 2);
    c.globalCompositeOperation = 'source-over';
    this.pushRefl(a.cx + side * 0.8 * a.w, a.y, Math.max(2, a.w * 0.07), a.w * 0.9, [255, 170, 80], 0.32);
  },

  building(c, b, n, W, S) {
    const P = this.P, a = P[n], f = P[Math.min(n + 3, WORLD.D + 3)], sd = b.side;
    const inn = sd * b.off, out = sd * (b.off + b.w / WORLD.roadW);
    const xi = a.cx + inn * a.w, xo = a.cx + out * a.w, h = b.h * a.sc * S; if (h < 5) return;
    const x0 = Math.min(xi, xo), x1 = Math.max(xi, xo), fxi = f.cx + inn * f.w, fh = b.h * f.sc * S;
    if (x1 < -30 && fxi < -30 || x0 > W + 30 && fxi > W + 30) return;
    if (!b.rgb) b.rgb = hslRgb(b.hue, 1, 0.55);
    const L = Math.min(1, a.L * 0.7 + 0.1), y0 = a.y - h;
    c.fillStyle = rgb(mix([14, 10, 34], [72, 54, 124], L)); c.beginPath();
    c.moveTo(xi, a.y); c.lineTo(xi, y0); c.lineTo(fxi, f.y - fh); c.lineTo(fxi, f.y); c.closePath(); c.fill();
    c.fillStyle = rgb(mix([9, 7, 24], [50, 38, 92], L)); c.fillRect(x0, y0, x1 - x0, h);
    if (h > 30 && n < 95) {
      const cols = Math.max(1, b.w / 170 | 0), rows = Math.max(2, b.h / 300 | 0), cw = (x1 - x0) / cols, ch = h / rows;
      for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) {
        const hs = (Math.imul(b.id + 3, 7919) + Math.imul(r, 104729) + Math.imul(q, 1299709)) >>> 0;
        if (hs % 100 < 34) { c.fillStyle = hs % 3 ? 'rgba(255,200,120,0.55)' : rgba(b.rgb, 0.6); c.fillRect(x0 + q * cw + cw * 0.25, y0 + r * ch + ch * 0.25, cw * 0.5, ch * 0.5); }
      }
    }
    const al = 0.3 + 0.6 * L; c.strokeStyle = rgba(b.rgb, al); c.lineWidth = Math.max(1, a.w * 0.012);
    c.beginPath(); c.moveTo(xi, a.y); c.lineTo(xi, y0); c.lineTo(fxi, f.y - fh); c.stroke();
    if (b.sign && h > 20) {
      c.globalCompositeOperation = 'lighter'; c.fillStyle = rgba(b.rgb, 0.5 + 0.3 * Math.sin(Game.t * 3 + b.id));
      c.fillRect(x0 + (x1 - x0) * 0.12, y0 + h * 0.3, (x1 - x0) * 0.76, Math.max(2, h * 0.06));
      c.globalCompositeOperation = 'source-over';
      this.pushRefl(a.cx + sd * 0.92 * a.w, a.y, a.w * 0.2, a.w * 0.8, b.rgb, 0.16);
    }
  }
};
R.init();
