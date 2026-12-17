'use strict';
function txt(c, s, x, y, size, col, align, weight) {
  c.font = (weight || 800) + ' italic ' + size + 'px ' + FONT; c.textAlign = align || 'left'; c.textBaseline = 'middle';
  c.lineJoin = 'round'; c.lineWidth = Math.max(2, size * 0.14); c.strokeStyle = 'rgba(4,2,16,0.75)'; c.strokeText(s, x, y);
  c.fillStyle = col; c.fillText(s, x, y);
}
function rr(c, x, y, w, h, r) {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
function poly(c, pts) { c.beginPath(); c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.closePath(); c.fill(); }

const Hud = {
  dt: 0.016, rain: [],
  car(c, x, gy, w, hue, L, pl) {
    if (w < 3) return;
    const h = w * 0.6, body = hslRgb(hue, 0.65, 0.13 + 0.32 * L), dark = hslRgb(hue, 0.5, 0.05 + 0.13 * L);
    c.fillStyle = 'rgba(0,0,0,0.5)'; c.beginPath(); c.ellipse(x, gy, w * 0.56, w * 0.07, 0, 0, 7); c.fill();
    c.fillStyle = '#07070f'; c.fillRect(x - w * 0.46, gy - h * 0.24, w * 0.15, h * 0.24); c.fillRect(x + w * 0.31, gy - h * 0.24, w * 0.15, h * 0.24);
    let g = c.createLinearGradient(0, gy - h * 0.7, 0, gy - h * 0.1); g.addColorStop(0, rgb(body)); g.addColorStop(1, rgb(dark));
    c.fillStyle = g; rr(c, x - w / 2, gy - h * 0.68, w, h * 0.54, w * 0.09); c.fill();
    c.fillStyle = rgb(dark); poly(c, [x - w * 0.38, gy - h * 0.64, x - w * 0.28, gy - h, x + w * 0.28, gy - h, x + w * 0.38, gy - h * 0.64]);
    g = c.createLinearGradient(0, gy - h * 0.95, 0, gy - h * 0.68); g.addColorStop(0, rgb(mix([10, 12, 30], [70, 90, 150], L * 0.5))); g.addColorStop(1, 'rgb(5,6,16)');
    c.fillStyle = g; poly(c, [x - w * 0.32, gy - h * 0.68, x - w * 0.24, gy - h * 0.94, x + w * 0.24, gy - h * 0.94, x + w * 0.32, gy - h * 0.68]);
    const bright = pl ? 1 : 0.85;
    c.fillStyle = 'rgb(255,46,72)'; rr(c, x - w * 0.47, gy - h * 0.52, w * 0.25, h * 0.13, w * 0.03); c.fill(); rr(c, x + w * 0.22, gy - h * 0.52, w * 0.25, h * 0.13, w * 0.03); c.fill();
    c.fillRect(x - w * 0.22, gy - h * 0.48, w * 0.44, h * 0.035);
    c.fillStyle = rgb(mix([40, 40, 54], [210, 210, 225], L)); c.fillRect(x - w * 0.09, gy - h * 0.34, w * 0.18, h * 0.09);
    c.fillStyle = rgb(dark); c.fillRect(x - w * 0.5, gy - h * 0.2, w, h * 0.07);
    if (pl) {
      c.fillStyle = 'rgb(255,70,200)'; c.fillRect(x - w * 0.47, gy - h * 1.04, w * 0.94, h * 0.06);
      c.fillStyle = 'rgba(55,242,255,0.9)'; c.fillRect(x - w * 0.04, gy - h * 0.68, w * 0.08, h * 0.5);
    }
    c.globalCompositeOperation = 'lighter';
    const gr = w * (pl && Game.spd < 100 ? 0.5 : 0.36) * bright;
    for (const sx of [-0.35, 0.35]) {
      const rg = c.createRadialGradient(x + w * sx, gy - h * 0.45, 0, x + w * sx, gy - h * 0.45, gr);
      rg.addColorStop(0, 'rgba(255,60,80,0.75)'); rg.addColorStop(1, 'rgba(255,30,60,0)'); c.fillStyle = rg; c.fillRect(x + w * sx - gr, gy - h * 0.45 - gr, gr * 2, gr * 2);
    }
    c.globalCompositeOperation = 'source-over';
  },
  player(c) {
    const G = Game, s = G.cs, bob = Math.sin(G.t * 34) * G.spd / WORLD.maxSpd * 1.3 + (G.offroad ? Math.sin(G.t * 70) * 3 : 0);
    c.save(); c.translate(s.x, s.y - s.w * 0.1 + bob); c.rotate(G.drift * 0.22 + G.steerVis * 0.035);
    if (G.invuln > 0 && ((G.t * 18) | 0) % 2) c.globalAlpha = 0.5;
    const gl = c.createRadialGradient(0, s.w * 0.1, 0, 0, s.w * 0.1, s.w * 0.9);
    gl.addColorStop(0, 'rgba(255,50,90,0.28)'); gl.addColorStop(1, 'rgba(255,50,90,0)');
    c.globalCompositeOperation = 'lighter'; c.fillStyle = gl; c.fillRect(-s.w, -s.w * 0.8, s.w * 2, s.w * 2); c.globalCompositeOperation = 'source-over';
    this.car(c, 0, s.w * 0.1, s.w, 318, 1, true);
    c.restore();
  },
  beams(c, W, H, hy) {
    const G = Game, s = G.cs, sway = G.steerVis * W * 0.05 + G.drift * W * 0.045, boost = 1 + G.ba * 0.4;
    c.globalCompositeOperation = 'lighter';
    for (const side of [-1, 1]) {
      const x0 = s.x + side * s.w * 0.3, y0 = s.y - s.w * 0.32, tx = s.x + sway + side * W * 0.05;
      const g = c.createLinearGradient(0, y0, 0, hy);
      g.addColorStop(0, 'rgba(255,246,215,' + 0.3 * boost + ')'); g.addColorStop(0.55, 'rgba(200,225,255,' + 0.09 * boost + ')'); g.addColorStop(1, 'rgba(160,190,255,0)');
      c.fillStyle = g; poly(c, [x0 - s.w * 0.08, y0, x0 + s.w * 0.08, y0, tx + W * 0.08, hy, tx - W * 0.08, hy]);
    }
    c.save(); c.translate(s.x + sway * 0.6, s.y - s.w * 1.0); c.scale(1, 0.32);
    const pg = c.createRadialGradient(0, 0, 0, 0, 0, s.w * 2.6); pg.addColorStop(0, 'rgba(255,240,200,' + 0.3 * boost + ')'); pg.addColorStop(1, 'rgba(255,240,200,0)');
    c.fillStyle = pg; c.fillRect(-s.w * 3, -s.w * 3, s.w * 6, s.w * 6); c.restore();
    c.globalCompositeOperation = 'source-over';
  },
  particles(c) {
    for (const p of Game.parts) {
      const t = p.life / p.max;
      if (p.type === 'spark' || p.type === 'flame') {
        c.globalCompositeOperation = 'lighter'; c.fillStyle = p.color; c.globalAlpha = t;
        c.beginPath(); c.arc(p.x, p.y, p.size * (p.type === 'flame' ? t + 0.3 : 1), 0, 7); c.fill();
      } else {
        c.globalCompositeOperation = 'source-over'; c.globalAlpha = t * 0.28; c.fillStyle = p.color;
        c.beginPath(); c.arc(p.x, p.y, p.size, 0, 7); c.fill();
      }
    }
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  },
  overlay(c, W, H) {
    const G = Game, u = clamp(Math.min(W / 1280, H / 720), 0.7, 3.2), n = Math.min(260, (W / 5) | 0);
    while (this.rain.length < n) this.rain.push({ x: Math.random() * W, y: Math.random() * H, v: 900 + Math.random() * 700, l: 0.5 + Math.random() * 0.8 });
    const wind = -G.bgX * 0 + (G.steerVis * 40), spd = G.spd / WORLD.maxSpd;
    c.strokeStyle = 'rgba(170,200,255,0.3)'; c.lineWidth = Math.max(1, u * 1.2); c.beginPath();
    for (let i = 0; i < n; i++) {
      const r = this.rain[i]; r.y += r.v * this.dt * u; r.x += (wind - 60) * this.dt;
      if (r.y > H) { r.y = -30; r.x = Math.random() * W; } if (r.x < -20) r.x = W + 10;
      const len = (14 + spd * 22) * r.l * u; c.moveTo(r.x, r.y); c.lineTo(r.x + (wind - 60) * 0.02, r.y + len);
    }
    c.stroke();
    if (G.ba > 0.05) {
      c.strokeStyle = 'rgba(120,230,255,' + G.ba * 0.22 + ')'; c.lineWidth = 2 * u; c.beginPath();
      for (let i = 0; i < 26; i++) {
        const a = i * 2.399 + (G.t * 3 | 0) * 0.7, r0 = H * (0.35 + ((i * 37) % 10) / 30), r1 = r0 + H * 0.25;
        c.moveTo(W / 2 + Math.cos(a) * r0 * 1.6, H * 0.4 + Math.sin(a) * r0); c.lineTo(W / 2 + Math.cos(a) * r1 * 1.6, H * 0.4 + Math.sin(a) * r1);
      }
      c.stroke();
    }
    const vg = c.createRadialGradient(W / 2, H * 0.5, H * 0.35, W / 2, H * 0.5, Math.hypot(W, H) * 0.55);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(2,0,10,0.65)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
    if (G.flash > 0) { c.fillStyle = 'rgba(255,60,90,' + G.flash * 0.3 + ')'; c.fillRect(0, 0, W, H); }
    this.hud(c, W, H, u);
  },
  bar(c, x, y, w, h, t, c0, c1) {
    c.fillStyle = 'rgba(8,6,24,0.7)'; rr(c, x, y, w, h, h / 2); c.fill();
    if (t > 0.005) { const g = c.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, c0); g.addColorStop(1, c1); c.fillStyle = g; rr(c, x, y, Math.max(h, w * clamp(t, 0, 1)), h, h / 2); c.fill(); }
    c.strokeStyle = 'rgba(160,170,255,0.4)'; c.lineWidth = 1.5; rr(c, x, y, w, h, h / 2); c.stroke();
  },
  hud(c, W, H, u) {
    const G = Game; if (!UI.playing()) return;
    const low = G.time < 8 && !G.over, pulse = low ? 1 + 0.08 * Math.sin(G.t * 12) : 1;
    txt(c, 'TIME', 36 * u, 36 * u, 16 * u, '#9aa4ff', 'left', 700);
    txt(c, Math.max(0, G.time).toFixed(1), 36 * u, 78 * u, 58 * u * pulse, low ? '#ff4466' : '#ffffff', 'left');
    txt(c, 'SCORE', W / 2, 30 * u, 15 * u, '#9aa4ff', 'center', 700);
    txt(c, G.score.toLocaleString('en-US'), W / 2, 66 * u, 46 * u, '#ffffff', 'center');
    const prog = (G.dist - (G.nextCP - CP_DIST)) / CP_DIST;
    this.bar(c, W / 2 - 160 * u, 98 * u, 320 * u, 9 * u, prog, '#ffd24a', '#ff6a3a');
    txt(c, 'CHECKPOINT ' + (G.stage + 1), W / 2, 122 * u, 13 * u, '#ffd24a', 'center', 700);
    txt(c, String(Math.round(G.spd / 60)), W - 36 * u, 70 * u, 64 * u, G.ba > 0.3 ? '#6fe8ff' : '#ffffff', 'right');
    txt(c, 'KM/H', W - 36 * u, 112 * u, 16 * u, '#9aa4ff', 'right', 700);
    txt(c, 'BEST ' + Math.max(Save.data.best, G.score).toLocaleString('en-US'), W - 36 * u, 30 * u, 15 * u, '#9aa4ff', 'right', 700);
    const nw = 420 * u, nx = W / 2 - nw / 2, ny = H - 52 * u, full = G.nitro > 0.98;
    this.bar(c, nx, ny, nw, 16 * u, G.nitro, full ? '#ffffff' : '#37f2ff', '#ff46d2');
    txt(c, full ? 'NITRO FULL' : 'NITRO', W / 2, ny - 16 * u, 14 * u, full ? '#ffffff' : '#37f2ff', 'center', 700);
    txt(c, Input.usingPad ? 'HOLD B' : 'HOLD SHIFT', W / 2, ny + 34 * u, 12 * u, '#8088d0', 'center', 600);
    if (G.combo > 1) { txt(c, 'COMBO x' + G.combo, 36 * u, H - 70 * u, 30 * u, '#37f2ff', 'left'); this.bar(c, 36 * u, H - 44 * u, 170 * u, 8 * u, G.comboT / 5, '#37f2ff', '#ff46d2'); }
    if (G.driftPts > 15) txt(c, 'DRIFT +' + Math.floor(G.driftPts), W - 36 * u, H - 70 * u, 28 * u, '#ff7ae0', 'right');
    if (G.hint > 0 && !G.over) { c.globalAlpha = clamp(G.hint, 0, 1); txt(c, 'Steer INTO traffic on purpose for a close pass - that charges your nitro', W / 2, H - 112 * u, 18 * u, '#ffffff', 'center', 600); c.globalAlpha = 1; }
    let py = H * 0.27;
    for (const p of G.pops) {
      const a = clamp(p.life / 0.35, 0, 1), age = p.max - p.life, k = 1 + Math.max(0, 0.5 - age * 4) * 0.8;
      c.globalAlpha = a; txt(c, p.text, W / 2, py - age * 18 * u, (p.big ? 38 : 26) * u * k, p.color, 'center'); c.globalAlpha = 1; py += 46 * u;
    }
  }
};
