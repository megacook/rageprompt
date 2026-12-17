//> This file paints everything the rules create: plants, shots, sparks, the top bar, the plant bar and the menus.
function txt(s, x, y, size, fill, stroke, align) {
  g.font = `900 ${size}px "Trebuchet MS",Verdana,sans-serif`; g.textAlign = align || 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.lineWidth = Math.max(3, size * .2); g.strokeStyle = stroke || '#1d4a16'; g.strokeText(s, x, y); g.fillStyle = fill || '#fff'; g.fillText(s, x, y);
}
function eyes(u, ca, sa, yo) {
  for (const sx of [-1, 1]) {
    g.fillStyle = '#fff'; g.beginPath(); g.arc(sx * u * .28, yo, u * .2, 0, 7); g.fill();
    g.fillStyle = '#222'; g.beginPath(); g.arc(sx * u * .28 + ca * u * .07, yo + sa * u * .07, u * .1, 0, 7); g.fill();
  }
}
//> Each plant is drawn from circles and ellipses, centred on 0,0 so it can be moved or scaled anywhere.
function drawPlant(k, u, t, aim, rec, ph) {
  g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(0, u * .95, u * 1.05, u * .34, 0, 0, 7); g.fill();
  g.fillStyle = '#6e4122'; g.beginPath(); g.ellipse(0, u * .75, u * .95, u * .4, 0, 0, 7); g.fill();
  g.fillStyle = '#8f5a30'; g.beginPath(); g.ellipse(0, u * .66, u * .8, u * .3, 0, 0, 7); g.fill();
  g.save(); g.translate(0, -u * .35); g.rotate(Math.sin(t * 2.5 + ph) * .04);
  const kick = rec * u * .25, ca = Math.cos(aim), sa = Math.sin(aim);
  if (k === 0) {
    //> Spitroot: a squat purple turnip, wide open mouth turned toward the bug, leaf tufts on top. It stretches when it spits.
    g.save(); g.translate(0, u * .15); g.scale(1 + rec * .12, 1 - rec * .1);
    g.fillStyle = '#5b3a8c'; g.beginPath(); g.moveTo(-u * .15, u * .65); g.lineTo(0, u * 1.0); g.lineTo(u * .15, u * .65); g.fill();
    g.fillStyle = '#efe3f5'; g.beginPath(); g.ellipse(0, 0, u * 1.0, u * .72, 0, 0, 7); g.fill();
    g.fillStyle = '#a65ad8'; g.beginPath(); g.ellipse(0, 0, u * 1.0, u * .72, 0, Math.PI, 0); g.fill();
    g.fillStyle = '#c58af0'; g.beginPath(); g.ellipse(-u * .35, -u * .35, u * .3, u * .14, -.5, 0, 7); g.fill();
    for (const a of [-.5, 0, .5]) { g.save(); g.translate(0, -u * .65); g.rotate(a); g.fillStyle = '#4b3a9a'; g.beginPath(); g.ellipse(0, -u * .3, u * .14, u * .38, 0, 0, 7); g.fill(); g.restore(); }
    g.save(); g.translate(ca * u * .1, u * .08); g.rotate(aim); g.fillStyle = '#2a0a3a'; g.beginPath(); g.ellipse(u * .55 - kick, 0, u * .3 + rec * u * .14, u * .44, 0, 0, 7); g.fill();
    g.fillStyle = '#ff6fa8'; g.beginPath(); g.ellipse(u * .48 - kick, u * .06, u * .14, u * .2, 0, 0, 7); g.fill(); g.restore();
    g.fillStyle = '#1a0a2a'; g.beginPath(); g.arc(-u * .3 + ca * u * .05, -u * .25, u * .07, 0, 7); g.arc(u * .1 + ca * u * .05, -u * .35, u * .07, 0, 7); g.fill();
    g.restore();
  } else if (k === 1) {
    //> Longthistle: a tall blue-violet thistle with a spiky bulb on top, and one long needle that points at the target.
    g.fillStyle = '#4a5bd0'; g.fillRect(-u * .09, -u * 1.2, u * .18, u * 1.95);
    g.fillStyle = '#3340a8';
    for (const [sx, sy] of [[-1, .45], [1, .1], [-1, -.3]]) { g.beginPath(); g.moveTo(0, sy * u); g.lineTo(sx * u * .75, (sy - .35) * u); g.lineTo(sx * u * .15, (sy - .02) * u); g.lineTo(sx * u * .6, (sy + .05) * u); g.lineTo(0, (sy + .25) * u); g.fill(); }
    g.save(); g.translate(0, -u * 1.25);
    for (let i = 0; i < 9; i++) { const a = -Math.PI + i / 8 * Math.PI, r2 = u * (.85 + (i % 2) * .25); g.fillStyle = '#9a8cff'; g.beginPath(); g.moveTo(Math.cos(a - .18) * u * .45, Math.sin(a - .18) * u * .45); g.lineTo(Math.cos(a) * r2, Math.sin(a) * r2); g.lineTo(Math.cos(a + .18) * u * .45, Math.sin(a + .18) * u * .45); g.fill(); }
    g.fillStyle = '#6a7cff'; g.beginPath(); g.arc(0, 0, u * .5, 0, 7); g.fill();
    g.fillStyle = '#b8b0ff'; g.beginPath(); g.arc(-u * .15, -u * .15, u * .2, 0, 7); g.fill();
    g.rotate(aim); g.fillStyle = '#e8e4ff'; g.beginPath(); g.moveTo(u * .3 - kick, -u * .06); g.lineTo(u * 1.9 - kick, 0); g.lineTo(u * .3 - kick, u * .06); g.fill(); g.restore();
  } else if (k === 2) {
    //> Bramble Bomber: a tangle of dark red briar stems and thorns, with a big glowing berry on top that swells before it launches.
    g.strokeStyle = '#7a1424'; g.lineWidth = u * .3; g.lineCap = 'round';
    for (let i = 0; i < 6; i++) { g.strokeStyle = i % 2 ? '#7a1424' : '#a8232f'; g.beginPath(); g.arc(Math.cos(i * 1.1) * u * .3, Math.sin(i * 1.7) * u * .3 + u * .1, u * (.5 + (i % 3) * .12), i, i + 3.6); g.stroke(); }
    g.fillStyle = '#2a0a10';
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + .3, r = u * (.92 + (i % 2) * .08); g.save(); g.translate(Math.cos(a) * r, Math.sin(a) * r * .8 + u * .1); g.rotate(a); g.beginPath(); g.moveTo(0, -u * .1); g.lineTo(u * .3, 0); g.lineTo(0, u * .1); g.fill(); g.restore(); }
    for (const [bx, by] of [[-.7, .35], [.75, .3], [-.3, .65], [.35, .6]]) { g.fillStyle = '#d9304a'; g.beginPath(); g.arc(bx * u, by * u, u * .22, 0, 7); g.fill(); g.fillStyle = '#ff9aa8'; g.beginPath(); g.arc(bx * u - u * .06, by * u - u * .07, u * .06, 0, 7); g.fill(); }
    const bs = u * (.4 + rec * .12); g.fillStyle = '#ff4a64'; g.beginPath(); g.arc(0, -u * .6, bs, 0, 7); g.fill();
    g.fillStyle = '#ffc0ca'; g.beginPath(); g.arc(-bs * .3, -u * .6 - bs * .3, bs * .25, 0, 7); g.fill();
  } else {
    //> Chillcap: a pale blue frosted mushroom with ice crystals on its cap. Icy spores puff up from it when it fires.
    g.fillStyle = '#dff3ff'; rr(-u * .28, -u * .1, u * .56, u * .95, u * .2); g.fill();
    g.save(); g.rotate(ca * .06); g.translate(0, -u * .1);
    g.fillStyle = '#7fb8d8'; g.beginPath(); g.ellipse(0, 0, u * 1.2, u * .26, 0, 0, 7); g.fill();
    g.fillStyle = '#a9dcf5'; g.beginPath(); g.ellipse(0, 0, u * 1.2, u * .95, 0, Math.PI, 0); g.fill();
    g.fillStyle = '#e8f8ff'; g.beginPath(); g.ellipse(-u * .3, -u * .4, u * .45, u * .2, -.4, 0, 7); g.fill();
    g.fillStyle = '#fff'; for (const [sx, sy, sr] of [[.55, -.35, .13], [-.7, -.2, .1], [.15, -.65, .1], [.8, -.1, .07]]) { g.beginPath(); g.arc(sx * u, sy * u, sr * u, 0, 7); g.fill(); }
    g.fillStyle = '#d6f4ff'; for (const sx of [-.55, .05, .6]) { g.beginPath(); g.moveTo(sx * u - u * .12, -u * .8); g.lineTo(sx * u, -u * (1.2 + (sx > 0 ? .1 : 0))); g.lineTo(sx * u + u * .12, -u * .8); g.fill(); }
    g.restore();
    const puff = Math.max(rec, .0); g.fillStyle = `rgba(220,248,255,${.25 + puff * .5})`;
    for (let i = 0; i < 4; i++) { const f = (t * .6 + i * .25 + ph) % 1; g.beginPath(); g.arc(Math.sin(i * 2 + t) * u * .6, -u * (1 + f * (.8 + puff)), u * (.1 + puff * .12) * (1 - f * .5), 0, 7); g.fill(); }
  }
  g.restore();
}
//> Inside the garden: eaten veg holes, plants, range preview, shots, bug health bars, sparks and floating numbers.
function drawGame(t, dt, cell) {
  if (G.state === 'title') return;
  for (let i = 0; i < 10 - G.lives; i++) {
    const x = 14.2 * cell + cell * (.5 + (i & 1) * .8), y = 3.6 * cell + cell * (.5 + (i >> 1) * .6);
    g.fillStyle = '#5a361d'; g.beginPath(); g.arc(x, y, cell * .27, 0, 7); g.fill();
    g.fillStyle = '#3d2412'; g.beginPath(); g.ellipse(x, y + cell * .03, cell * .16, cell * .09, 0, 0, 7); g.fill();
  }
  if (G.state === 'play' && me.hover && tileFree(me.hover[0], me.hover[1])) {
    const P = PLANTS[G.sel], cx = (me.hover[0] + .5) * cell, cy = (me.hover[1] + .5) * cell;
    g.fillStyle = 'rgba(255,255,255,.14)'; g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 2; g.setLineDash([8, 6]);
    g.beginPath(); g.arc(cx, cy, P.range * cell, 0, 7); g.fill(); g.stroke(); g.setLineDash([]);
    g.save(); g.translate(cx, cy); g.globalAlpha = .6; drawPlant(G.sel, cell * .34, t, 0, 0, 0); g.restore();
  }
  for (const o of towers.slice().sort((a, b) => a.y - b.y)) {
    const sc = o.pop < 1 ? 1 + Math.sin(o.pop * Math.PI) * .3 : 1;
    g.save(); g.translate(o.x * cell, (o.y + .05) * cell); g.scale(sc, sc); drawPlant(o.k, cell * .34, t, o.aim, o.rec, o.gx); g.restore();
  }
  //> Bugs get a white flash when hit, an icy blue glow when slowed, and a little health bar.
  for (const b of bugs) {
    const x = b.px * cell, y = b.py * cell, s = cell * .3 * b.sz;
    if (b.k === 3) { g.fillStyle = `rgba(255,60,40,${.18 + .12 * Math.sin(t * 6)})`; g.beginPath(); g.arc(x, y, s * 1.5, 0, 7); g.fill(); }
    if (b.slow > 0) { g.fillStyle = 'rgba(127,232,255,.45)'; g.beginPath(); g.arc(x, y, s * .95, 0, 7); g.fill(); }
    if (b.flash > 0) { g.fillStyle = `rgba(255,255,255,${b.flash * 6})`; g.beginPath(); g.arc(x, y, s * .85, 0, 7); g.fill(); }
    if (b.hp < b.max && b.k !== 3) {
      const w = s * 1.8, h = cell * .07, f = Math.max(0, b.hp / b.max);
      g.fillStyle = '#222'; rr(x - w / 2 - 1, y - s * 1.25 - 1, w + 2, h + 2, h / 2); g.fill();
      g.fillStyle = f > .5 ? '#6fe05a' : f > .25 ? '#ffc93d' : '#ff5a3c'; rr(x - w / 2, y - s * 1.25, w * f, h, h / 2); g.fill();
    }
  }
  for (const s of shots) {
    const x = s.x * cell, y = s.y * cell; g.save(); g.translate(x, y); g.rotate(s.a);
    //> Each plant's shot looks like its owner: a purple pip, a long violet needle, a red berry, a puff of icy spores.
    if (s.k === 0) { g.fillStyle = '#5b3a8c'; g.beginPath(); g.ellipse(0, 0, cell * .1, cell * .065, 0, 0, 7); g.fill(); g.fillStyle = '#c58af0'; g.beginPath(); g.ellipse(-cell * .02, -cell * .02, cell * .04, cell * .02, 0, 0, 7); g.fill(); }
    else if (s.k === 1) { g.fillStyle = 'rgba(154,140,255,.35)'; g.fillRect(-cell * .6, -cell * .02, cell * .5, cell * .04); g.fillStyle = '#e8e4ff'; g.beginPath(); g.moveTo(cell * .3, 0); g.lineTo(-cell * .25, -cell * .03); g.lineTo(-cell * .25, cell * .03); g.fill(); g.fillStyle = '#6a7cff'; g.fillRect(-cell * .25, -cell * .015, cell * .15, cell * .03); }
    else if (s.k === 2) { g.rotate(-s.a + s.x * 4); g.fillStyle = '#c4283c'; g.beginPath(); g.arc(0, 0, cell * .12, 0, 7); g.fill(); g.fillStyle = '#ff6a80'; g.beginPath(); g.arc(-cell * .04, -cell * .04, cell * .04, 0, 7); g.fill(); g.fillStyle = '#2a0a10'; g.fillRect(-cell * .015, -cell * .16, cell * .03, cell * .06); }
    else { g.fillStyle = 'rgba(200,240,255,.7)'; g.beginPath(); g.arc(0, 0, cell * .1, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.arc(-cell * .06, -cell * .04, cell * .05, 0, 7); g.arc(cell * .02, cell * .06, cell * .04, 0, 7); g.arc(cell * .07, -cell * .03, cell * .035, 0, 7); g.fill(); }
    g.restore();
  }
  for (const p of parts) {
    const f = 1 - p.l / p.life;
    if (p.ring) { g.strokeStyle = p.c; g.globalAlpha = f; g.lineWidth = 4; g.beginPath(); g.arc(p.x * cell, p.y * cell, p.R * cell * (1 - f), 0, 7); g.stroke(); g.globalAlpha = 1; continue; }
    g.fillStyle = p.c; g.globalAlpha = Math.max(0, f); g.beginPath(); g.arc(p.x * cell, p.y * cell, p.r * cell * (.5 + f * .5), 0, 7); g.fill(); g.globalAlpha = 1;
  }
  for (const o of texts) { g.globalAlpha = Math.min(1, (1 - o.l) * 2); txt(o.s, o.x * cell, o.y * cell, cell * .3, o.c, '#3a2410'); g.globalAlpha = 1; }
}
function pill(x, y, w, h) { g.fillStyle = 'rgba(30,50,20,.72)'; rr(x, y, w, h, h / 2); g.fill(); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2; g.stroke(); }
//> The screen layer on top of the garden: the HUD (score bar), plant bar, banners, boss bar and title or end screens.
function drawUI(t) {
  const f = Math.max(16, Math.min(28, H * .04)), ph = f * 1.9, pw = f * 5.2;
  if (G.state === 'title') { drawTitle(t, f); return; }
  if (G.hurt > 0 || G.warn > 0) {
    const gr = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .3, W / 2, H / 2, Math.max(W, H) * .7), a = Math.min(1, G.hurt * 1.4) + (G.warn > 0 ? .3 * Math.abs(Math.sin(t * 6)) : 0);
    gr.addColorStop(0, 'rgba(255,0,0,0)'); gr.addColorStop(1, `rgba(255,40,40,${Math.min(.8, a)})`); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  }
  const jig = G.broke > 0 ? Math.sin(t * 60) * 4 : 0;
  pill(10 + jig, 10, pw, ph); g.fillStyle = '#ffe066'; g.beginPath(); g.ellipse(10 + ph * .5 + jig, 10 + ph / 2, f * .5, f * .3, -.6, 0, 7); g.fill();
  g.fillStyle = '#b8860b'; g.fillRect(10 + ph * .5 - 2 + jig, 10 + ph / 2 - 1, 4, 2);
  txt(String(G.seeds), 10 + ph + jig, 10 + ph / 2, f, G.broke > 0 ? '#ff6b5a' : '#fff', '#1d3a10', 'left');
  pill(W / 2 - pw / 2, 10, pw, ph); txt(G.wave ? `WAVE ${G.wave}/8` : 'GET READY', W / 2, 10 + ph / 2, f * .85, '#fff3a0', '#1d3a10');
  pill(W - 10 - pw, 10, pw, ph); g.fillStyle = '#ff3b3b'; g.beginPath(); g.arc(W - 10 - pw + ph * .5, 10 + ph / 2, f * .42, 0, 7); g.fill();
  g.fillStyle = '#2e9e3a'; g.fillRect(W - 10 - pw + ph * .5 - 3, 10 + ph / 2 - f * .6, 6, 5);
  txt(G.lives + ' LEFT', W - 10 - pw + ph, 10 + ph / 2, f * .85, G.lives <= 3 ? '#ff8a7a' : '#fff', '#1d3a10', 'left');
  const boss = bugs.find(b => b.k === 3);
  if (boss) {
    G.bossShow += (boss.hp / boss.max - G.bossShow) * .15;
    const bw = Math.min(W * .7, 560), bx = W / 2 - bw / 2, by = 10 + ph + 12, bh = f * 1.1;
    g.fillStyle = '#1b0f24'; rr(bx - 3, by - 3, bw + 6, bh + 6, bh / 2); g.fill();
    const gr = g.createLinearGradient(0, by, 0, by + bh); gr.addColorStop(0, '#ff8a5a'); gr.addColorStop(1, '#c0202a');
    g.fillStyle = gr; rr(bx, by, Math.max(bh, bw * G.bossShow), bh, bh / 2); g.fill();
    txt('BOSS BEETLE', W / 2, by + bh / 2, f * .65, '#fff', '#3a0f1a');
  }
  const B = barLayout();
  g.fillStyle = '#3b2a18'; g.fillRect(0, B.y0, W, B.h); g.fillStyle = '#6a4a28'; g.fillRect(0, B.y0, W, 5);
  B.btns.forEach((r, i) => {
    const P = PLANTS[i], sel = G.sel === i, ok = G.seeds >= P.cost, ly = sel ? -3 - Math.abs(Math.sin(t * 5)) * 3 : 0, wide = r.w >= 170;
    g.fillStyle = sel ? '#fff3a0' : '#f3e6c6'; rr(r.x, r.y + ly, r.w, r.h, 14); g.fill();
    g.strokeStyle = sel ? '#ff9f1c' : '#7a5a34'; g.lineWidth = 4; g.stroke();
    const u = Math.min(r.w, r.h) * (wide ? .2 : .17);
    g.save(); g.translate(wide ? r.x + r.h * .52 : r.x + r.w / 2, r.y + ly + r.h * (wide ? .5 : .4)); drawPlant(i, u, t, 0, 0, i); g.restore();
    const cx = wide ? r.x + r.h * 1.05 : r.x + r.w / 2, cy = r.y + ly + r.h * (wide ? .72 : .86), fs = r.h * .2;
    if (wide) { const w2 = P.name.split(' '); g.fillStyle = '#4a3218'; g.font = `900 ${fs * .72}px "Trebuchet MS",Verdana,sans-serif`; g.textAlign = 'left'; g.textBaseline = 'middle'; w2.forEach((wd, j) => g.fillText(wd, cx, r.y + ly + r.h * (w2.length > 1 ? .22 + j * .2 : .32))); }
    g.fillStyle = '#ffd23d'; g.beginPath(); g.ellipse(cx - (wide ? 0 : fs * .8) + fs * .4, cy, fs * .4, fs * .26, -.6, 0, 7); g.fill();
    g.strokeStyle = '#8a5a00'; g.lineWidth = 2; g.stroke();
    txt(String(P.cost), cx - (wide ? 0 : fs * .8) + fs * .95, cy, fs, ok ? '#fff' : '#ff9a8a', '#4a3218', 'left');
    if (!ok) { g.fillStyle = 'rgba(70,50,30,.35)'; rr(r.x, r.y + ly, r.w, r.h, 14); g.fill(); }
  });
  const SP = PLANTS[G.sel];
  txt(`${SP.name}: ${SP.desc}`, W / 2, B.y0 - f * .8, f * .7, '#fff', '#1d3a10');
  if (G.hint > 0 && G.state === 'play') { g.globalAlpha = Math.min(1, G.hint); txt('Tap a plant below, then tap grass to plant it!', W / 2, B.y0 - f * 2.1, f * .85, '#fff3a0', '#1d3a10'); g.globalAlpha = 1; }
  if (G.banner) {
    const bt = G.banner.t, e = Math.min(1, bt / .35), sc = 1 + Math.pow(1 - e, 3) * 1.2 * (e < 1 ? 1 : 0) - (e < 1 ? 0 : 0);
    g.globalAlpha = bt > 1.7 ? Math.max(0, 1 - (bt - 1.7) * 2) : 1; g.save(); g.translate(W / 2, H * .36); g.scale(sc * e, sc * e);
    txt(G.banner.txt, 0, 0, Math.min(W * .1, H * .15), G.banner.col, '#2a1a10'); g.restore(); g.globalAlpha = 1;
  }
  if (G.state !== 'play') drawEnd(t, f);
}
//> The title screen: name, one line on what to do, the controls, and a pulsing start button.
function drawTitle(t, f) {
  g.fillStyle = 'rgba(10,40,10,.5)'; g.fillRect(0, 0, W, H);
  const ts = Math.min(W * .07, H * .13), cy = H * .3 + Math.sin(t * 2) * 6;
  txt('GARDEN', W / 2, cy - ts * .6, ts * 1.2, '#fff3a0', '#2a5c1e'); txt('GUARDIANS', W / 2, cy + ts * .6, ts * 1.2, '#8aff6a', '#1d4a16');
  const l = Math.max(14, Math.min(24, H * .035));
  txt('Bugs march down the dirt path to eat your 10 veggies. Stop them!', W / 2, H * .53, l, '#fff', '#1d3a10');
  txt('Tap a plant, then tap grass to plant it. Kills drop seeds.', W / 2, H * .53 + l * 1.6, l, '#fff', '#1d3a10');
  txt('Keys: 1-4 pick a plant, arrows or WASD walk, Space plants.', W / 2, H * .53 + l * 3.2, l * .9, '#d6f5c0', '#1d3a10');
  const p = 1 + Math.sin(t * 5) * .05, bw = Math.min(W * .8, 420), bh = f * 2.4;
  g.save(); g.translate(W / 2, H * .8); g.scale(p, p); g.fillStyle = '#ffb21e'; rr(-bw / 2, -bh / 2, bw, bh, bh / 2); g.fill(); g.strokeStyle = '#fff3a0'; g.lineWidth = 5; g.stroke();
  txt('TAP, ENTER OR SPACE TO START', 0, 0, Math.min(f, bw / 17), '#fff', '#8a4a00'); g.restore();
}
function drawEnd(t, f) {
  const win = G.state === 'win', a = Math.min(1, G.endT * 2);
  g.fillStyle = `rgba(${win ? '20,60,20' : '60,10,10'},${.62 * a})`; g.fillRect(0, 0, W, H);
  g.globalAlpha = a; const ts = Math.min(W * .09, H * .15), e = Math.min(1, G.endT * 3);
  g.save(); g.translate(W / 2, H * .32); g.scale(e, e);
  txt(win ? 'GARDEN SAVED!' : 'VEGGIES EATEN!', 0, 0, ts, win ? '#fff3a0' : '#ff8a7a', win ? '#2a5c1e' : '#4a1010'); g.restore();
  txt('Score ' + G.score, W / 2, H * .5, f * 1.5, '#fff', '#1d3a10');
  txt(win ? `${G.lives} veggies saved` : `Reached wave ${G.wave} of 8`, W / 2, H * .5 + f * 1.8, f * .9, '#d6f5c0', '#1d3a10');
  if (G.endT > .4) {
    const p = 1 + Math.sin(t * 6) * .05, bw = Math.min(W * .8, 400), bh = f * 2.4;
    g.save(); g.translate(W / 2, H * .75); g.scale(p, p); g.fillStyle = '#ffb21e'; rr(-bw / 2, -bh / 2, bw, bh, bh / 2); g.fill(); g.strokeStyle = '#fff3a0'; g.lineWidth = 5; g.stroke();
    txt('TAP, ENTER OR SPACE TO RESTART', 0, 0, Math.min(f, bw / 18), '#fff', '#8a4a00'); g.restore();
  }
  g.globalAlpha = 1;
}
