//> This file holds the rules: four plants, four bugs, eight waves, and how you win or lose.
const BAR = () => Math.max(76, Math.min(112, innerHeight * .17));
const PREP = 6, COUNTS = [6, 8, 10, 12, 14, 16, 18];
//> A plant is just a bundle of numbers: cost, sight range, seconds between shots, damage, shot speed.
const PLANTS = [
  { name: 'Spitroot', desc: 'cheap, spits pips fast', cost: 15, range: 2.6, rate: .45, dmg: 1, speed: 9, col: '#a65ad8' },
  { name: 'Longthistle', desc: 'slow, huge range, one long needle', cost: 25, range: 5.6, rate: 1.7, dmg: 5, speed: 20, col: '#8a8cff' },
  { name: 'Bramble Bomber', desc: 'lobs bursting berries, splash', cost: 30, range: 2.3, rate: 1.2, dmg: 1.5, speed: 7, splash: 1.1, col: '#e0384e' },
  { name: 'Chillcap', desc: 'puffs icy spores that slow bugs', cost: 20, range: 2.5, rate: .9, dmg: .4, speed: 8, splash: .7, slow: 2.4, col: '#bfeaff' },
];
//> Bugs are numbers too. The ant is quick, the snail is tough, the aphid flies, the beetle is the boss.
const BUGS = [
  { hp: 2, sp: 1.5, pts: 10, col: '#cc3333' },
  { hp: 8, sp: .75, pts: 25, col: '#e8a05a' },
  { hp: 3, sp: 1.25, pts: 15, col: '#8bd43a' },
  { hp: 60, sp: .42, pts: 500, sz: 2.3, col: '#a24fd8' },
];
//> G is the game's memory: seeds, lives, wave, score and which screen we are on. It's called state.
const G = { state: 'title', seeds: 35, lives: 10, wave: 0, score: 0, t: 0, sel: 0, shake: 0, hurt: 0, warn: 0, broke: 0, banner: null, endT: 0, hint: 0, bossShow: 1 };
const bugs = [], towers = [], shots = [], parts = [], texts = [], SH = { x: 0, y: 0 };
let sched = [], si = 0;

function pickKind(w) {
  const r = Math.random(), sn = w >= 3 ? Math.min(.38, (w - 2) * .08) : 0, ap = w >= 2 ? Math.min(.32, .08 + w * .03) : 0;
  return r < sn ? 1 : (r < sn + ap ? 2 : 0);
}
//> Starting a game builds the whole wave timetable up front: who spawns, and exactly when.
function resetGame() {
  Object.assign(G, { state: 'play', seeds: 35, lives: 10, wave: 0, score: 0, t: 0, sel: 0, shake: 0, hurt: 0, warn: 0, broke: 0, banner: null, endT: 0, hint: 7, bossShow: 1 });
  bugs.length = towers.length = shots.length = parts.length = texts.length = 0;
  sched = []; si = 0;
  for (let w = 1; w <= 7; w++) for (let i = 0; i < COUNTS[w - 1]; i++) sched.push({ t: PREP + (w - 1) * 15 + i * 10 / COUNTS[w - 1], k: pickKind(w) });
  const s8 = PREP + 7 * 15; sched.push({ t: s8, k: 3 });
  for (let i = 0; i < 8; i++) sched.push({ t: s8 + 1.5 + i * 1.7, k: i % 3 === 2 ? 1 : 0 });
  sched.sort((a, b) => a.t - b.t);
  tone(440, .12, 'triangle', .07, 300);
}
function spawn(k) {
  const B = BUGS[k], p = posAt(0);
  bugs.push({ d: 0, k, hp: B.hp, max: B.hp, spd: B.sp * (k === 3 ? 1 : rand(.92, 1.08)), slow: 0, flash: 0, sz: B.sz || 1, px: p[0] + .5, py: p[1] + .5 });
  if (k === 3) { G.banner = { t: 0, txt: 'BOSS BEETLE!', col: '#ff6b5a' }; G.warn = 3.5; G.shake = .8; tone(90, 1, 'sawtooth', .12, -40); tone(60, 1.2, 'square', .08, -20, .1); }
}
//> Every bug and shot has its position tracked here, so we can measure distances for range and hits.
function hurt(b, dmg, slow) {
  if (b.hp <= 0) return;
  if (b.k === 3) dmg *= .6;
  b.hp -= dmg; b.flash = .12;
  if (slow) b.slow = Math.max(b.slow, slow);
  if (b.hp <= 0) kill(b);
}
function kill(b) {
  const i = bugs.indexOf(b); if (i >= 0) bugs.splice(i, 1);
  const n = b.k === 3 ? 40 : 4 + Math.floor(Math.random() * 5);
  G.seeds += n; G.score += BUGS[b.k].pts;
  burst(b.px, b.py, BUGS[b.k].col, b.k === 3 ? 40 : 12, b.k === 3 ? 5 : 3, .7);
  note(b.px, b.py - .3, '+' + n, '#ffe066');
  if (b.k === 3) { G.shake = 1; tone(200, .6, 'sawtooth', .1, -150); } else tone(520, .09, 'square', .05, 400);
}
function chomp(b) {
  G.lives = Math.max(0, G.lives - (b.k === 3 ? 10 : 1)); G.shake = .6; G.hurt = .4;
  burst(b.px, b.py, '#ff4d3d', 14, 3, .6); note(b.px, b.py - .4, 'CHOMP!', '#ff6b5a');
  tone(150, .25, 'sawtooth', .1, -90);
  if (G.lives <= 0) endGame(false);
}
function endGame(win) {
  G.state = win ? 'win' : 'lose'; G.endT = 0; G.shake = 1;
  if (win) { G.score += G.lives * 100; [523, 659, 784, 1046].forEach((f, i) => tone(f, .25, 'triangle', .08, 0, i * .12)); }
  else [400, 330, 262, 196].forEach((f, i) => tone(f, .3, 'sawtooth', .07, -30, i * .15));
}
function burst(x, y, col, n, sp, life) {
  for (let i = 0; i < n && parts.length < 320; i++) {
    const a = Math.random() * 6.283, v = rand(.3, 1) * sp;
    parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - .6, l: 0, life: life * rand(.6, 1.2), c: col, r: rand(.04, .1) });
  }
}
function note(x, y, s, c) { if (texts.length < 24) texts.push({ x, y, s, c, l: 0 }); }

//> Placing a plant: the tile must be grass and empty, and you need enough seeds to pay for it.
function tileFree(x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS || onPath(x + .5, y + .5)) return false;
  return !towers.some(t => t.gx === x && t.gy === y);
}
function place(x, y) {
  const P = PLANTS[G.sel];
  if (!tileFree(x, y)) { tone(180, .1, 'square', .05, -60); return; }
  if (G.seeds < P.cost) { G.broke = .5; note(x + .5, y, 'Need ' + P.cost, '#ff6b5a'); tone(180, .15, 'square', .06, -60); return; }
  G.seeds -= P.cost;
  towers.push({ k: G.sel, gx: x, gy: y, x: x + .5, y: y + .5, cd: .2, aim: 0, rec: 0, pop: 0 });
  burst(x + .5, y + .7, '#8f5a30', 10, 2, .5); tone(300, .15, 'sine', .08, 500);
}
function barLayout() {
  const h = BAR(), y0 = innerHeight - h, gap = Math.max(6, innerWidth * .008), bw = Math.min(215, (innerWidth - gap * 5) / 4);
  const x0 = (innerWidth - (bw * 4 + gap * 3)) / 2;
  return { y0, h, btns: PLANTS.map((p, i) => ({ x: x0 + i * (bw + gap), y: y0 + h * .1, w: bw, h: h * .84 })) };
}
//> One tap handler for mouse, finger and pen. It decides: start, restart, pick a plant, or plant it.
function gameTap(e) {
  audio();
  if (G.state === 'title') { resetGame(); return true; }
  if (G.state !== 'play') { if (G.endT > .4) resetGame(); return true; }
  const B = barLayout();
  if (e.clientY >= B.y0) {
    B.btns.forEach((r, i) => { if (e.clientX >= r.x && e.clientX <= r.x + r.w) { G.sel = i; tone(600, .08, 'triangle', .06, 300); } });
    return true;
  }
  const [gx, gy] = toGrid(e); place(Math.floor(gx), Math.floor(gy));
  return false;
}
addEventListener('keydown', e => {
  audio(); const k = e.key;
  if (k === 'Enter' || k === ' ') {
    if (G.state === 'title') resetGame();
    else if (G.state !== 'play') { if (G.endT > .4) resetGame(); }
    else if (k === ' ') place(Math.floor(me.x), Math.floor(me.y));
  }
  if (G.state === 'play' && k >= '1' && k <= '4') G.sel = +k - 1;
});

//> The update step. Runs every frame: spawns bugs, moves them, aims plants, flies shots, checks win and lose.
function update(dt) {
  G.shake = Math.max(0, G.shake - dt * 1.8); G.hurt = Math.max(0, G.hurt - dt * 2.5);
  G.warn = Math.max(0, G.warn - dt); G.broke = Math.max(0, G.broke - dt);
  const m = G.shake * G.shake * 16; SH.x = (Math.random() - .5) * m; SH.y = (Math.random() - .5) * m;
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.l += dt;
    if (p.l >= p.life) { parts.splice(i, 1); continue; }
    if (!p.ring) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 5 * dt; p.vx *= .985; }
  }
  for (let i = texts.length - 1; i >= 0; i--) { const o = texts[i]; o.l += dt; o.y -= dt * .7; if (o.l > 1) texts.splice(i, 1); }
  if (G.state === 'win' || G.state === 'lose') G.endT += dt;
  if (G.state !== 'play') return;
  G.t += dt; G.hint -= dt;
  if (G.banner) { G.banner.t += dt; if (G.banner.t > 2.2) G.banner = null; }
  for (let w = 8; w >= 1; w--) if (G.t >= PREP + (w - 1) * 15) {
    if (G.wave !== w) { G.wave = w; G.banner = { t: 0, txt: w === 8 ? 'FINAL WAVE' : 'WAVE ' + w, col: '#fff3a0' }; tone(330, .15, 'triangle', .07, 0); tone(495, .2, 'triangle', .07, 0, .13); }
    break;
  }
  while (si < sched.length && sched[si].t <= G.t) spawn(sched[si++].k);
  //> Bugs walk along the path by distance travelled. Frost makes them half speed. Reaching the end costs a vegetable.
  for (let i = bugs.length - 1; i >= 0; i--) {
    const b = bugs[i]; b.flash = Math.max(0, b.flash - dt); b.slow = Math.max(0, b.slow - dt);
    b.d += b.spd * (b.slow > 0 ? .5 : 1) * dt;
    const p = posAt(b.d); b.px = p[0] + .5; b.py = p[1] + .5;
    if (b.d >= total - 1.1) { bugs.splice(i, 1); chomp(b); if (G.state !== 'play') return; }
  }
  //> Each plant picks the bug furthest along the path inside its range, turns to face it, and fires when ready.
  for (const o of towers) {
    const P = PLANTS[o.k]; o.cd -= dt; o.rec = Math.max(0, o.rec - dt * 6); o.pop = Math.min(1, o.pop + dt * 3.5);
    let best = null, bd = -1;
    for (const b of bugs) if (b.d > bd && Math.hypot(b.px - o.x, b.py - o.y) <= P.range + b.sz * .15) { best = b; bd = b.d; }
    if (!best) continue;
    o.aim = Math.atan2(best.py - o.y, best.px - o.x);
    if (o.cd <= 0) {
      o.cd = P.rate; o.rec = 1; shots.push({ x: o.x, y: o.y - .25, k: o.k, tg: best, tx: best.px, ty: best.py, a: o.aim });
      tone([700, 1200, 220, 900][o.k], .07, ['square', 'sine', 'sawtooth', 'triangle'][o.k], .035, -300);
    }
  }
  //> Shots fly toward their target and stay locked on. When they land, damage (and splash or slow) is applied.
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i], P = PLANTS[s.k];
    if (s.tg && s.tg.hp > 0) { s.tx = s.tg.px; s.ty = s.tg.py; }
    const dx = s.tx - s.x, dy = s.ty - s.y, d = Math.hypot(dx, dy), step = P.speed * dt; s.a = Math.atan2(dy, dx);
    if (d <= step + .15 * (s.tg ? s.tg.sz : 1)) { shotHit(s, P); shots.splice(i, 1); continue; }
    s.x += dx / d * step; s.y += dy / d * step;
    if (Math.random() < dt * 40 && parts.length < 320) parts.push({ x: s.x, y: s.y, vx: 0, vy: 0, l: 0, life: .25, c: P.col, r: .05 });
  }
  if (si >= sched.length && bugs.length === 0 && G.state === 'play') endGame(true);
}
function shotHit(s, P) {
  if (P.splash) {
    for (const b of bugs.slice()) if (Math.hypot(b.px - s.tx, b.py - s.ty) <= P.splash + b.sz * .15) hurt(b, P.dmg, P.slow);
    burst(s.tx, s.ty, P.col, 10, 2.5, .45);
    parts.push({ ring: true, x: s.tx, y: s.ty, R: P.splash, l: 0, life: .35, c: P.col });
  } else if (s.tg && s.tg.hp > 0) { hurt(s.tg, P.dmg, P.slow); burst(s.tx, s.ty, P.col, 4, 2, .3); }
}

//> Sound is built from scratch with WebAudio: tiny beeps that rise and fall. It starts only after your first tap.
let AC = null;
function audio() {
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} }
  if (AC && AC.state === 'suspended') AC.resume();
}
function tone(f, d, type, v, slide, delay) {
  if (!AC) return;
  const t0 = AC.currentTime + (delay || 0), o = AC.createOscillator(), a = AC.createGain();
  o.type = type || 'square'; o.frequency.setValueAtTime(f, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t0 + d);
  a.gain.setValueAtTime(v || .06, t0); a.gain.exponentialRampToValueAtTime(.001, t0 + d);
  o.connect(a); a.connect(AC.destination); o.start(t0); o.stop(t0 + d + .02);
}
