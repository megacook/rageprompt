(function () {
  const H = World.hash, TAU = Math.PI * 2, Art = window.Art = {};
  const mod = function (a, n) { return ((a % n) + n) % n; };

  function glowRGB(c, x, y, r, rgb, a) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(' + rgb + ',' + a + ')');
    g.addColorStop(1, 'rgba(' + rgb + ',0)');
    c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function glowH(c, x, y, r, h, a) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'hsla(' + h + ',95%,62%,' + a + ')');
    g.addColorStop(1, 'hsla(' + h + ',95%,62%,0)');
    c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  Art.glowRGB = glowRGB;

  Art.starPath = function (c, x, y, r, rot) {
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5 + (rot || 0), rr = i % 2 ? r * 0.45 : r;
      const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
      if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
    }
    c.closePath();
  };

  const LAYERS = [
    { p: 0.12, sp: 150, h: 300, col: '#16155a', base: 520, seed: 1, dots: false },
    { p: 0.28, sp: 125, h: 380, col: '#0f1244', base: 590, seed: 2, dots: true },
    { p: 0.50, sp: 175, h: 470, col: '#0a0c33', base: 660, seed: 3, dots: true }
  ];

  Art.backdrop = function (c, cam, vw, top, bot, t) {
    let g = c.createLinearGradient(0, top, 0, bot);
    g.addColorStop(0, '#04061f'); g.addColorStop(0.4, '#14135a');
    g.addColorStop(0.75, '#2a2275'); g.addColorStop(1, '#1b4a70');
    c.fillStyle = g; c.fillRect(0, top, vw, bot - top);

    c.globalCompositeOperation = 'lighter';
    for (let b = 0; b < 3; b++) {
      const by = 90 + b * 45;
      c.beginPath();
      for (let x = 0; x <= vw + 40; x += 40) {
        const y = by + Math.sin(x * 0.004 + t * 0.15 + b * 2 - cam * 0.0005) * 35;
        if (x === 0) c.moveTo(x, y); else c.lineTo(x, y);
      }
      for (let x = vw + 40; x >= 0; x -= 40) c.lineTo(x, by + 90 + Math.sin(x * 0.005 + t * 0.2 + b) * 25);
      c.closePath();
      const rgb = b === 1 ? '200,90,255' : '60,255,200';
      const ag = c.createLinearGradient(0, by - 40, 0, by + 120);
      ag.addColorStop(0, 'rgba(' + rgb + ',0)'); ag.addColorStop(0.4, 'rgba(' + rgb + ',0.09)');
      ag.addColorStop(1, 'rgba(' + rgb + ',0)');
      c.fillStyle = ag; c.fill();
    }
    for (let i = 0; i < 120; i++) {
      const sx = mod(H(i) * vw * 1.4 - cam * 0.015 * (0.4 + H(i + 5)), vw);
      const sy = top + H(i + 2) * (bot - top) * 0.6;
      const tw = 0.45 + 0.55 * Math.sin(t * (1 + H(i + 8) * 2) + i * 3);
      c.fillStyle = 'rgba(220,230,255,' + (0.25 + 0.6 * tw * H(i + 4)) + ')';
      c.beginPath(); c.arc(sx, sy, 0.5 + H(i + 9) * 1.3, 0, TAU); c.fill();
    }
    const mx = vw * 0.8 - cam * 0.02, my = 130;
    glowRGB(c, mx, my, 320, '170,190,255', 0.32);
    c.globalCompositeOperation = 'source-over';
    g = c.createRadialGradient(mx - 14, my - 14, 4, mx, my, 56);
    g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#c9d4ff');
    c.fillStyle = g; c.beginPath(); c.arc(mx, my, 54, 0, TAU); c.fill();
    c.fillStyle = 'rgba(120,140,200,0.22)';
    [[-18, -10, 11], [14, 12, 15], [10, -22, 7], [-22, 20, 8]].forEach(function (q) {
      c.beginPath(); c.arc(mx + q[0], my + q[1], q[2], 0, TAU); c.fill();
    });

    LAYERS.forEach(function (L, li) {
      c.fillStyle = L.col;
      const i0 = Math.floor((cam * L.p) / L.sp) - 1, n = Math.ceil(vw / L.sp) + 4;
      for (let k = 0; k < n; k++) {
        const i = i0 + k;
        const x = i * L.sp + H(i + L.seed * 57) * L.sp * 0.6 - cam * L.p;
        const hh = L.h * (0.7 + H(i * 3 + L.seed) * 0.5), hw = hh * 0.27, tiers = 5;
        c.fillStyle = L.col;
        c.beginPath();
        for (let j = 0; j < tiers; j++) {
          const yt = L.base - hh + hh * 0.88 * (j / tiers) * 0.9;
          const yb = L.base - hh + hh * 0.88 * ((j + 1) / tiers) + hh * 0.06;
          const w = hw * (0.35 + 0.65 * (j + 1) / tiers);
          c.moveTo(x, yt); c.lineTo(x - w, yb); c.lineTo(x + w, yb); c.closePath();
        }
        c.fillRect(x - 5, L.base - hh * 0.15, 10, hh * 0.2);
        c.fill();
        if (L.dots) {
          c.globalCompositeOperation = 'lighter';
          for (let d = 0; d < 2; d++) {
            const hue = 160 + H(i * 5 + d + li) * 160;
            const dx = x + (H(i * 7 + d) - 0.5) * hw * 1.2, dy = L.base - hh * (0.2 + H(i * 11 + d) * 0.5);
            const pulse = 0.6 + 0.4 * Math.sin(t * 1.3 + i + d * 2);
            glowH(c, dx, dy, 14, hue, 0.5 * pulse);
          }
          c.globalCompositeOperation = 'source-over';
        }
      }
      c.fillStyle = L.col; c.fillRect(0, L.base - 2, vw, bot - L.base + 4);
      const fg = c.createLinearGradient(0, L.base - 220, 0, L.base + 10);
      fg.addColorStop(0, 'rgba(70,130,190,0)'); fg.addColorStop(1, 'rgba(70,130,190,0.2)');
      c.fillStyle = fg; c.fillRect(0, L.base - 220, vw, 230);
    });
  };

  Art.ground = function (c, segs, x0, x1, bot, t) {
    for (const g of segs) {
      if (g.x + g.w < x0 - 20 || g.x > x1 + 20) continue;
      const gr = c.createLinearGradient(0, g.y, 0, bot);
      gr.addColorStop(0, '#2c1f62'); gr.addColorStop(0.2, '#1a1448'); gr.addColorStop(1, '#080a24');
      c.fillStyle = gr; c.beginPath();
      c.moveTo(g.x, g.y + 10); c.quadraticCurveTo(g.x, g.y, g.x + 12, g.y);
      c.lineTo(g.x + g.w - 12, g.y); c.quadraticCurveTo(g.x + g.w, g.y, g.x + g.w, g.y + 10);
      c.lineTo(g.x + g.w, bot + 40); c.lineTo(g.x, bot + 40); c.closePath(); c.fill();

      c.fillStyle = '#2b8c80'; c.beginPath();
      c.moveTo(g.x, g.y + 10); c.quadraticCurveTo(g.x, g.y, g.x + 12, g.y);
      c.lineTo(g.x + g.w - 12, g.y); c.quadraticCurveTo(g.x + g.w, g.y, g.x + g.w, g.y + 10);
      for (let x = g.x + g.w; x >= g.x; x -= 18) c.lineTo(x, g.y + 8 + H(x * 0.37) * 9);
      c.closePath(); c.fill();
      c.strokeStyle = 'rgba(150,255,215,0.75)'; c.lineWidth = 2; c.beginPath();
      c.moveTo(g.x + 12, g.y + 1); c.lineTo(g.x + g.w - 12, g.y + 1); c.stroke();

      const ks = Math.max(0, Math.floor((x0 - g.x) / 46)), ke = Math.min(g.w / 46, Math.ceil((x1 - g.x) / 46));
      for (let k = ks; k < ke; k++) {
        const px = g.x + k * 46 + H(k + g.x * 0.1) * 30, py = g.y + 34 + H(k * 2 + g.x) * (bot - g.y - 30);
        c.fillStyle = 'rgba(100,80,180,0.22)';
        c.beginPath(); c.ellipse(px, py, 9 + H(k) * 10, 5 + H(k + 4) * 5, 0, 0, TAU); c.fill();
      }
      const gs = Math.max(g.x + 6, Math.floor(x0 / 13) * 13), ge = Math.min(g.x + g.w - 6, x1);
      for (let x = gs; x < ge; x += 13) {
        const hh = 5 + H(x * 0.71) * 11, lean = Math.sin(t * 1.6 + x * 0.05) * 2.5;
        c.fillStyle = H(x) > 0.5 ? '#35b894' : '#1f8179';
        c.beginPath(); c.moveTo(x - 2.5, g.y + 2); c.lineTo(x + lean, g.y - hh); c.lineTo(x + 2.5, g.y + 2); c.fill();
      }
    }
  };

  Art.floats = function (c, list, x0, x1, t) {
    for (const f of list) {
      if (f.x + f.w < x0 || f.x > x1) continue;
      const gr = c.createLinearGradient(0, f.y, 0, f.y + 44);
      gr.addColorStop(0, '#3a2a86'); gr.addColorStop(1, '#120e38');
      c.fillStyle = gr; c.beginPath();
      c.moveTo(f.x, f.y + 6); c.quadraticCurveTo(f.x, f.y, f.x + 8, f.y);
      c.lineTo(f.x + f.w - 8, f.y); c.quadraticCurveTo(f.x + f.w, f.y, f.x + f.w, f.y + 6);
      c.quadraticCurveTo(f.x + f.w * 0.85, f.y + 30, f.x + f.w * 0.5, f.y + 44);
      c.quadraticCurveTo(f.x + f.w * 0.15, f.y + 30, f.x, f.y + 6); c.fill();
      c.fillStyle = '#2b8c80'; c.fillRect(f.x + 1, f.y, f.w - 2, 6);
      c.fillStyle = 'rgba(150,255,215,0.7)'; c.fillRect(f.x + 4, f.y, f.w - 8, 1.5);
      c.fillStyle = '#7fd8ff';
      c.beginPath(); c.moveTo(f.x + f.w * 0.5 - 5, f.y + 38); c.lineTo(f.x + f.w * 0.5, f.y + 58);
      c.lineTo(f.x + f.w * 0.5 + 5, f.y + 38); c.fill();
      c.globalCompositeOperation = 'lighter';
      glowRGB(c, f.x + f.w * 0.5, f.y + 50, 34, '120,220,255', 0.35 + 0.15 * Math.sin(t * 2 + f.x));
      c.globalCompositeOperation = 'source-over';
    }
  };

  Art.decor = function (c, list, x0, x1, t, lit) {
    for (const d of list) {
      if (d.x < x0 - 40) continue;
      if (d.x > x1 + 40) break;
      const L = lit(d.x), gl = L * (0.75 + 0.25 * Math.sin(t * 1.8 + d.ph)), s = d.s;
      if (d.type === 'm') {
        c.fillStyle = '#d8cdf0'; c.fillRect(d.x - 2.5 * s, d.y - 14 * s, 5 * s, 15 * s);
        c.fillStyle = 'hsl(' + d.hue + ',85%,' + (38 + Math.min(gl, 1.6) * 14) + '%)';
        c.beginPath(); c.ellipse(d.x, d.y - 14 * s, 12 * s, 9 * s, 0, Math.PI, TAU); c.closePath(); c.fill();
        c.fillStyle = 'rgba(255,255,255,0.7)';
        c.beginPath(); c.arc(d.x - 5 * s, d.y - 18 * s, 1.8 * s, 0, TAU); c.arc(d.x + 3 * s, d.y - 21 * s, 1.5 * s, 0, TAU); c.fill();
        c.globalCompositeOperation = 'lighter';
        glowH(c, d.x, d.y - 15 * s, 38 * s, d.hue, 0.38 * gl);
        c.globalCompositeOperation = 'source-over';
      } else if (d.type === 'f') {
        c.strokeStyle = '#1f8a6e'; c.lineWidth = 2; c.beginPath();
        c.moveTo(d.x, d.y); c.quadraticCurveTo(d.x + 5 * s, d.y - 14 * s, d.x + Math.sin(t + d.ph) * 2, d.y - 26 * s); c.stroke();
        const bx = d.x + Math.sin(t + d.ph) * 2, by = d.y - 26 * s;
        c.fillStyle = 'hsl(' + d.hue + ',90%,' + (55 + Math.min(gl, 1.5) * 10) + '%)';
        for (let p = 0; p < 5; p++) {
          c.beginPath(); c.arc(bx + Math.cos(p * TAU / 5) * 4 * s, by + Math.sin(p * TAU / 5) * 4 * s, 3 * s, 0, TAU); c.fill();
        }
        c.fillStyle = '#fff4c0'; c.beginPath(); c.arc(bx, by, 2.2 * s, 0, TAU); c.fill();
        c.globalCompositeOperation = 'lighter';
        glowH(c, bx, by, 26 * s, d.hue, 0.34 * gl);
        c.globalCompositeOperation = 'source-over';
      } else {
        c.fillStyle = '#0d1c3c'; c.beginPath(); c.ellipse(d.x, d.y - 5 * s, 17 * s, 11 * s, 0, Math.PI, TAU); c.fill();
        c.fillRect(d.x - 17 * s, d.y - 5 * s, 34 * s, 5 * s);
        c.globalCompositeOperation = 'lighter';
        for (let b = 0; b < 3; b++) {
          const bx = d.x + (b - 1) * 8 * s, by = d.y - (8 + (b % 2) * 4) * s;
          glowH(c, bx, by, 13 * s, d.hue, 0.7 * Math.min(gl, 1.4));
        }
        c.globalCompositeOperation = 'source-over';
      }
    }
  };

  Art.star = function (c, x, y, r, t, bright) {
    c.save();
    c.globalCompositeOperation = 'lighter';
    glowRGB(c, x, y, r * 3.4, '255,215,130', 0.5 * bright);
    c.globalCompositeOperation = 'source-over';
    c.translate(x, y); c.rotate(Math.sin(t * 1.5) * 0.25);
    const g = c.createRadialGradient(0, 0, 1, 0, 0, r);
    g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#ffc83d');
    c.fillStyle = g; Art.starPath(c, 0, 0, r, 0); c.fill();
    c.strokeStyle = '#fff7d0'; c.lineWidth = 1.5; c.stroke();
    c.restore();
  };

  function leg(c, hx, hy, ang, len, col) {
    const ex = hx + Math.sin(ang) * len, ey = hy + Math.cos(ang) * len;
    c.strokeStyle = col; c.lineWidth = 5; c.lineCap = 'round';
    c.beginPath(); c.moveTo(hx, hy); c.lineTo(ex, ey); c.stroke();
  }

  Art.fox = function (c, f, t) {
    c.save(); c.translate(f.x, f.y);
    c.scale(1 + f.squash, 1 - f.squash); c.scale(f.dir, 1);
    const sp = Math.min(Math.abs(f.vx) / 270, 1);
    const bob = f.onGround ? Math.abs(Math.sin(f.phase)) * 2.5 * sp : 0;
    const a = Math.max(-1, Math.min(1, -f.vy / 700));
    let fa, ba, fa2, ba2;
    if (!f.onGround) { fa = 0.5 + 0.5 * a; fa2 = 0.2 + 0.5 * a; ba = -0.5 - 0.4 * a; ba2 = -0.3 - 0.4 * a; }
    else { const s = Math.sin(f.phase) * 0.9 * sp; fa = s; fa2 = -s; ba = -s; ba2 = s; }

    const wave = Math.sin(t * 3 + f.phase * 0.5) * 5, lift = sp * 10 + (f.onGround ? 0 : 6);
    c.save(); c.translate(0, -bob);
    c.beginPath(); c.moveTo(-14, -24);
    c.bezierCurveTo(-34, -34 - lift + wave, -54, -24 - lift * 0.5 + wave, -48, -7 + wave * 0.3);
    c.bezierCurveTo(-40, -1, -26, -8, -12, -14); c.closePath();
    const tg = c.createLinearGradient(-50, -30, -10, -10);
    tg.addColorStop(0, '#ff8a2a'); tg.addColorStop(1, '#e8651a');
    c.fillStyle = tg; c.fill();
    c.save(); c.clip(); c.fillStyle = '#fff6e4';
    c.beginPath(); c.arc(-56, -8 + wave * 0.3, 15, 0, TAU); c.fill(); c.restore();

    leg(c, -11, -13, ba2, 13, '#3a1a0c'); leg(c, 11, -13, fa2, 13, '#3a1a0c');
    const bg = c.createLinearGradient(0, -34, 0, -10);
    bg.addColorStop(0, '#ffa244'); bg.addColorStop(1, '#e0661c');
    c.fillStyle = bg; c.beginPath(); c.ellipse(0, -21, 21, 11, 0, 0, TAU); c.fill();
    c.fillStyle = '#ffe9c4'; c.beginPath(); c.ellipse(5, -14.5, 14, 5, 0, 0, TAU); c.fill();
    leg(c, -12, -13, ba, 13, '#52250f'); leg(c, 12, -13, fa, 13, '#52250f');

    c.fillStyle = '#d9561a';
    c.beginPath(); c.moveTo(12, -38); c.lineTo(10, -55); c.lineTo(22, -40); c.closePath(); c.fill();
    c.fillStyle = '#ff9a3c'; c.beginPath(); c.arc(20, -30, 11, 0, TAU); c.fill();
    c.fillStyle = '#ff9a3c';
    c.beginPath(); c.moveTo(26, -35); c.lineTo(37, -27); c.lineTo(26, -22); c.closePath(); c.fill();
    c.fillStyle = '#fff3dd';
    c.beginPath(); c.moveTo(14, -25); c.lineTo(36, -27); c.lineTo(25, -19); c.lineTo(17, -20); c.closePath(); c.fill();
    c.fillStyle = '#2a1020'; c.beginPath(); c.arc(36, -27.5, 2.2, 0, TAU); c.fill();
    c.fillStyle = '#ff9a3c';
    c.beginPath(); c.moveTo(18, -40); c.lineTo(25, -57); c.lineTo(30, -37); c.closePath(); c.fill();
    c.fillStyle = '#7a2a3a';
    c.beginPath(); c.moveTo(22, -41); c.lineTo(25, -51); c.lineTo(27, -39); c.closePath(); c.fill();
    const eh = f.blink < 0.12 ? 0.4 : 2.8;
    c.fillStyle = '#2a1020'; c.beginPath(); c.ellipse(25, -31.5, 1.9, eh, 0, 0, TAU); c.fill();
    if (eh > 1) { c.fillStyle = '#fff'; c.beginPath(); c.arc(25.6, -32.5, 0.8, 0, TAU); c.fill(); }
    c.restore(); c.restore();
  };
})();
