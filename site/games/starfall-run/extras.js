//> Power-ups and the mothership live in this file. The main game calls into it every frame.
const FX = { triple: 0, rapid: 0, shield: 0 };
const HUE = { triple: 50, rapid: 330, shield: 210, bomb: 110 };
const LET = { triple: 'T', rapid: 'R', shield: 'S', bomb: 'B' };
const FONT = '"Trebuchet MS","Verdana",sans-serif';
const pickups = [];
let boss = null, warn = 0, clearT = 0;

function bossBusy() { return warn > 0 || !!boss; }
function resetExtras() {
  FX.triple = FX.rapid = FX.shield = 0; pickups.length = 0; boss = null; warn = 0; clearT = 0;
  G.lvAt = 1000; G.bossDone = 0;
}

//> What your ship fires. Normally one bullet; with triple shot, two extra bullets angle out to the sides.
function fireShots(px, py, u) {
  const y = py - 24 * u;
  bullets.push({ x: px, y, vy: -950 * u });
  if (FX.triple > 0) {
    bullets.push({ x: px - 12 * u, y: y + 6 * u, vy: -930 * u, vx: -190 * u });
    bullets.push({ x: px + 12 * u, y: y + 6 * u, vy: -930 * u, vx: 190 * u });
  }
}

//> When something dies it sometimes leaves a pickup. Aliens drop them more often than rocks.
function dropPickup(x, y, type) {
  if (pickups.length >= 8) return;
  const r = Math.random(), list = ['triple', 'rapid', 'shield', 'bomb'];
  pickups.push({ x, y, type: type || (r < 0.3 ? list[0] : r < 0.55 ? list[1] : r < 0.8 ? list[2] : list[3]), ph: Math.random() * 6 });
}
function maybeDrop(f) {
  if (!G.started || G.over || boss) return;
  if (Math.random() < (f.type === 'alien' ? 0.3 : 0.1)) dropPickup(f.x, f.y);
}

//> A hit while the shield is up is soaked up: a ring flashes and no life is lost.
function shieldBlock() {
  if (FX.shield <= 0) return false;
  G.inv = 0.4; G.shake = 7; beep(700, 0.15, 'triangle', 0.05);
  rings.push({ x: player.x * W, y: player.y * H, t: 0, big: 12, hue: 210 });
  return true;
}

//> The bomb: every rock, alien and enemy bullet on screen blows up at once, and the boss takes a big chunk of damage.
function bomb() {
  for (const f of foes) { G.score += f.type === 'alien' ? 50 : 10; boom(f.x, f.y, 14, f.type === 'alien' ? 290 : 30); }
  foes.length = 0; shots.length = 0;
  if (boss) boss.hp -= boss.max * 0.12;
  rings.push({ x: W / 2, y: H * 0.6, t: 0, big: 220, hue: 110 });
  flash = 0.5; flashHue = 110; G.shake = 26; thud(0.3, 0.9); beep(120, 0.6, 'sawtooth', 0.08);
}
function collect(p) {
  beep(900, 0.14, 'triangle', 0.06);
  rings.push({ x: p.x, y: p.y, t: 0, big: 10, hue: HUE[p.type] });
  if (p.type === 'bomb') bomb(); else FX[p.type] = 8;
}

function bshot(x, y, ang, sp, u) {
  if (shots.length < 110) shots.push({ x, y, vx: Math.cos(ang) * sp * u, vy: Math.sin(ang) * sp * u });
}
function spread(n, step, sp, u) {
  for (let i = 0; i < n; i++) bshot(boss.x, boss.y + 36 * u, Math.PI / 2 + (i - (n - 1) / 2) * step, sp, u);
}

//> The mothership's brain. It slides in, sweeps side to side, and fires spreads and aimed shots. Under half health it gets angrier.
function updateBoss(dt, u, px, py) {
  boss.t += dt;
  const ty = Math.max(H * 0.17, 125 * u), amp = Math.max(0, W / 2 - 95 * u);
  boss.y += (ty - boss.y) * (1 - Math.exp(-2.5 * dt));
  boss.x = W / 2 + Math.sin(boss.t * (boss.phase === 1 ? 0.8 : 1.3)) * amp;
  boss.fl = Math.max(0, boss.fl - dt); boss.disp += (boss.hp - boss.disp) * (1 - Math.exp(-8 * dt));
  if (boss.phase === 1 && boss.hp <= boss.max / 2) { boss.phase = 2; boss.rage = 1.6; G.shake = 22; flash = 0.4; flashHue = 20; thud(0.25, 0.6); }
  boss.rage = Math.max(0, boss.rage - dt);
  if (boss.t > 1.6 && !G.over) {
    boss.sT -= dt; boss.aT -= dt; boss.rT -= dt;
    if (boss.sT <= 0) { boss.sT = boss.phase === 1 ? 1.7 : 1.3; spread(boss.phase === 1 ? 5 : 7, boss.phase === 1 ? 0.28 : 0.24, 210, u); beep(260, 0.2, 'sawtooth', 0.04); }
    if (boss.aT <= 0) {
      boss.aT = boss.phase === 1 ? 1.2 : 1.0;
      const a = Math.atan2(py - boss.y, px - boss.x);
      if (boss.phase === 1) bshot(boss.x, boss.y + 30 * u, a, 290, u);
      else for (const d of [-0.14, 0, 0.14]) bshot(boss.x, boss.y + 30 * u, a + d, 300, u);
      beep(480, 0.12, 'triangle', 0.035);
    }
    if (boss.phase === 2 && boss.rT <= 0) {
      boss.rT = 3; boss.spin = (boss.spin || 0) + 0.2;
      for (let i = 0; i < 14; i++) bshot(boss.x, boss.y, boss.spin + i / 14 * 6.283, 150, u);
    }
  }
  for (let j = bullets.length - 1; j >= 0; j--) {
    const b = bullets[j];
    if (Math.abs(b.x - boss.x) < 85 * u && Math.abs(b.y - boss.y) < 42 * u) { bullets.splice(j, 1); boss.hp--; boss.fl = 0.06; boom(b.x, b.y, 3, 30); }
  }
  if (!G.over && Math.abs(px - boss.x) < 80 * u && Math.abs(py - boss.y) < 42 * u + 12 * u) hurt();
  if (boss.hp <= 0) {
    for (let i = 0; i < 7; i++) boom(boss.x + (Math.random() - 0.5) * 150 * u, boss.y + (Math.random() - 0.5) * 60 * u, 30, Math.random() * 360);
    boom(boss.x, boss.y, 90, 20); G.shake = 34; thud(0.35, 1.2);
    G.score += 1500; G.bossDone = G.level; G.level++; G.lvAt = G.score + 1000; G.banner = 2.2; clearT = 2.4;
    dropPickup(boss.x, boss.y, ['triple', 'rapid', 'shield', 'bomb'][Math.floor(Math.random() * 3)]);
    shots.length = 0; boss = null;
  }
}

function updateExtras(dt, u) {
  if (!G.started || G.over) return;
  const px = player.x * W, py = player.y * H;
  for (const k in FX) FX[k] = Math.max(0, FX[k] - dt);
  clearT = Math.max(0, clearT - dt);
  for (let i = pickups.length - 1; i >= 0; i--) {
    const p = pickups[i]; p.y += 95 * u * dt; p.x += Math.sin(t * 2 + p.ph) * 30 * u * dt;
    if (Math.hypot(px - p.x, py - p.y) < 36 * u) { collect(p); pickups.splice(i, 1); }
    else if (p.y > H + 40) pickups.splice(i, 1);
  }
  if (!boss && warn <= 0 && G.level % 3 === 0 && G.bossDone !== G.level) { warn = 2.6; beep(300, 0.25, 'sawtooth', 0.06); }
  if (warn > 0) {
    const prev = warn; warn -= dt;
    if (Math.floor(warn * 2) !== Math.floor(prev * 2)) beep(300, 0.25, 'sawtooth', 0.06);
    if (warn <= 0) { warn = 0; const hp = 60 + G.level * 8; boss = { x: W / 2, y: -130 * u, hp, max: hp, disp: hp, t: 0, phase: 1, fl: 0, rage: 0, sT: 0.5, aT: 1, rT: 1.5 }; }
  }
  if (boss) updateBoss(dt, u, px, py);
}

//> Drawing the mothership from shapes: a purple armoured hull, glowing cannons, a pulsing core and blinking lights.
function drawBoss(u) {
  const b = boss, c = b.phase === 1 ? '#ff3f6a' : '#ff9a2f';
  ctx.save(); ctx.translate(b.x, b.y + Math.sin(t * 3) * 3 * u); ctx.scale(u, u);
  ctx.shadowColor = c; ctx.shadowBlur = 28;
  const hg = ctx.createLinearGradient(0, -40, 0, 40); hg.addColorStop(0, b.fl ? '#fff' : '#6a34a0'); hg.addColorStop(1, b.fl ? '#fff' : '#26104a');
  ctx.fillStyle = hg; ctx.strokeStyle = c; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-85, -20); ctx.lineTo(-60, -38); ctx.lineTo(60, -38); ctx.lineTo(85, -20); ctx.lineTo(50, 10); ctx.lineTo(18, 42); ctx.lineTo(-18, 42); ctx.lineTo(-50, 10); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.shadowBlur = 0; ctx.fillStyle = b.fl ? '#fff' : '#1a0a36';
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 85, -20); ctx.lineTo(s * 60, -38); ctx.lineTo(s * 40, 0); ctx.lineTo(s * 70, 4); ctx.fill(); }
  ctx.fillStyle = c; for (const x of [-62, 0, 62]) { ctx.beginPath(); ctx.arc(x, x ? 12 : 40, 6, 0, 6.3); ctx.fill(); }
  const cg = ctx.createRadialGradient(0, -2, 1, 0, -2, 18 + Math.sin(t * 6) * 3);
  cg.addColorStop(0, '#fff'); cg.addColorStop(0.4, c); cg.addColorStop(1, 'rgba(255,60,100,0)');
  ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(0, -2, 22, 0, 6.3); ctx.fill();
  for (let i = -3; i <= 3; i++) { ctx.fillStyle = Math.sin(t * 7 + i) > 0 ? '#ffe14f' : '#5a2a6a'; ctx.beginPath(); ctx.arc(i * 18, -30, 2.6, 0, 6.3); ctx.fill(); }
  ctx.restore();
}

//> Everything this file puts in the world: glowing pickups with a letter on them, the shield bubble and the mothership.
function drawExtras(u) {
  if (!G.started) return;
  if (boss) drawBoss(u);
  for (const p of pickups) {
    const h = HUE[p.type], pulse = 1 + Math.sin(t * 6 + p.ph) * 0.12;
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 34 * u * pulse);
    g.addColorStop(0, `hsla(${h},100%,60%,0.6)`); g.addColorStop(1, `hsla(${h},100%,60%,0)`);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, 34 * u * pulse, 0, 6.3); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#0a0830'; ctx.strokeStyle = `hsl(${h},100%,65%)`; ctx.lineWidth = 3 * u;
    ctx.beginPath(); ctx.arc(p.x, p.y, 15 * u * pulse, 0, 6.3); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = `bold ${18 * u}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(LET[p.type], p.x, p.y + 1 * u); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  }
  if (FX.shield > 0 && !G.over && (FX.shield > 2 || Math.floor(t * 8) % 2)) {
    const x = player.x * W, y = player.y * H, r = 34 * u;
    const g = ctx.createRadialGradient(x, y, r * 0.5, x, y, r);
    g.addColorStop(0, 'rgba(80,160,255,0)'); g.addColorStop(1, 'rgba(120,200,255,0.5)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.3); ctx.fill();
    ctx.strokeStyle = 'rgba(180,230,255,0.9)'; ctx.lineWidth = 2 * u; ctx.stroke();
  }
}

//> The screen text for this file: shrinking timer bars for active power-ups, the boss health bar and the WARNING banner.
function drawExtrasHUD(u) {
  if (!G.started) return;
  ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
  let row = 0;
  for (const k of ['triple', 'rapid', 'shield']) {
    if (FX[k] <= 0) continue;
    const x = 32 * u, y = 62 * u + row++ * 26 * u, h = HUE[k], low = FX[k] < 2 && Math.floor(t * 8) % 2;
    ctx.fillStyle = '#0a0830'; ctx.strokeStyle = `hsl(${h},100%,65%)`; ctx.lineWidth = 2.5 * u;
    ctx.beginPath(); ctx.arc(x, y, 11 * u, 0, 6.3); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = `bold ${13 * u}px ${FONT}`; ctx.fillText(LET[k], x, y + 1);
    ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(x + 18 * u, y - 5 * u, 120 * u, 10 * u);
    ctx.fillStyle = low ? '#fff' : `hsl(${h},100%,60%)`; ctx.fillRect(x + 18 * u, y - 5 * u, 120 * u * FX[k] / 8, 10 * u);
  }
  if (boss) {
    const w = Math.min(W * 0.6, 460 * u), x = (W - w) / 2, y = 52 * u, f = Math.max(0, boss.disp / boss.max);
    ctx.fillStyle = 'rgba(10,6,40,0.8)'; ctx.fillRect(x - 3, y - 3, w + 6, 16 * u + 6);
    const g = ctx.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, '#ff3f6a'); g.addColorStop(1, '#ff9a2f');
    ctx.fillStyle = g; ctx.fillRect(x, y, w * f, 16 * u);
    ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(x + w / 2 - 1, y, 2, 16 * u);
    ctx.strokeStyle = '#ff7fc0'; ctx.lineWidth = 2; ctx.strokeRect(x - 3, y - 3, w + 6, 16 * u + 6);
    ctx.fillStyle = '#ffd0e8'; ctx.font = `bold ${13 * u}px ${FONT}`;
    ctx.fillText(boss.rage > 0 ? 'ENRAGED!' : 'MOTHERSHIP', W / 2, y + 30 * u);
  }
  if (warn > 0) {
    ctx.fillStyle = `rgba(255,20,50,${0.1 + 0.1 * Math.sin(t * 12)})`; ctx.fillRect(0, 0, W, H);
    if (Math.floor(t * 5) % 2 || warn < 0.5) {
      ctx.shadowColor = '#f23'; ctx.shadowBlur = 30; ctx.fillStyle = '#ff4a5e'; ctx.font = `900 ${Math.min(80 * u, W / 6)}px ${FONT}`;
      ctx.fillText('WARNING', W / 2, H * 0.42); ctx.shadowBlur = 0;
    }
    ctx.fillStyle = '#fff'; ctx.font = `bold ${Math.min(24 * u, W / 18)}px ${FONT}`; ctx.fillText('MOTHERSHIP APPROACHING', W / 2, H * 0.42 + 56 * u);
  }
  if (clearT > 0) { ctx.globalAlpha = Math.min(1, clearT); ctx.fillStyle = '#7dff6a'; ctx.font = `bold ${Math.min(38 * u, W / 14)}px ${FONT}`; ctx.fillText('MOTHERSHIP DESTROYED  +1500', W / 2, H * 0.27); ctx.globalAlpha = 1; }
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
}
