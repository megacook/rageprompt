'use strict';
const CP_DIST = 1100 * WORLD.segL;       // distance between checkpoints
const LANES = [{ x: -0.66, v: 0.52 }, { x: 0, v: 0.41 }, { x: 0.66, v: 0.31 }];
const CAR_HUES = [0, 205, 45, 280, 150, 330, 190];

const Game = {
  view: { W: 1280, H: 720 }, cs: { x: 640, y: 640, w: 160 }, dtLast: 0.016,
  over: false, overT: 0, score0: 0,
  reset() {
    Object.assign(this, {
      pos: 0, spd: 0, x: 0, drift: 0, dir: 0, nitro: 0, boosting: false, ba: 0,
      time: 45, stage: 0, nextCP: CP_DIST, dist: 0, bonus: 0, passes: 0, chosen: 0,
      combo: 0, comboT: 0, shake: 0, flash: 0, invuln: 0, over: false, overT: 0,
      cars: [], pops: [], parts: [], bgX: 0, t: 0, spawnT: 1, cpBanner: 0, driftPts: 0,
      steerVis: 0, offroad: false, hint: 9, sparkT: 0
    });
    for (let i = 0; i < 3; i++) this.spawn(8000 + i * 9000 + Math.random() * 4000);
  },
  start() { this.reset(); },
  get score() { return Math.floor((this.dist || 0) / 100 + (this.bonus || 0)); },

  emit(type, x, y, vx, vy, life, size, color) {
    if (this.parts.length > 280) return;
    this.parts.push({ type, x, y, vx, vy, life, max: life, size, color });
  },
  pop(text, color, big) { this.pops.push({ text, color, big, life: 1.3, max: 1.3 }); if (this.pops.length > 5) this.pops.shift(); },

  spawn(ahead) {
    const lane = LANES[Math.random() * 3 | 0], pz = this.pos + WORLD.playerZ, L = Track.L;
    const z = (pz + ahead) % L;
    for (const c of this.cars) if (c.lane === lane && Math.abs(Track.wrapD(c.z - z)) < 3000) return;
    this.cars.push({ z, x: lane.x, lane, spd: WORLD.maxSpd * lane.v, hue: CAR_HUES[Math.random() * CAR_HUES.length | 0], gap0: -1, prev: null, hit: false, rel: ahead });
  },

  crash(car) {
    this.invuln = 1.1; car.hit = true; this.spd *= 0.35; this.time -= 2.5; this.shake = 1; this.flash = 1;
    this.combo = 0; this.nitro = Math.max(0, this.nitro - 0.15);
    car.x += (car.x >= this.x ? 1 : -1) * 0.5; car.spd *= 1.3;
    this.pop('CRASH  -2.5s', '#ff4466', true); Snd.crash();
    for (let i = 0; i < 26; i++) this.emit('spark', this.cs.x, this.cs.y - 40, (Math.random() - 0.5) * 900, -Math.random() * 500, 0.6, 3, '#ffd27a');
  },
  passCar(car) {
    this.passes++; const gap = Math.abs(car.x - this.x);
    if (gap < 0.58 && car.gap0 - gap > 0.12 && this.spd > 3000) {   // you steered in on purpose
      this.chosen++; this.combo++; this.comboT = 5;
      this.kick = 1; this.nitro = Math.min(1, this.nitro + 0.17 + 0.03 * Math.min(this.combo, 6));
      this.bonus += 100 * this.combo; Snd.charge(); Snd.whoosh();
      this.pop('CLOSE PASS  x' + this.combo, '#37f2ff', true); this.shake = Math.max(this.shake, 0.25);
      for (let i = 0; i < 12; i++) this.emit('spark', this.cs.x + (car.x - this.x) * 200, this.cs.y - 50, (Math.random() - 0.5) * 500, -Math.random() * 300, 0.45, 2.5, '#37f2ff');
    } else { this.bonus += 10; if (gap < 0.58) Snd.whoosh(); }
  },
  end() {
    if (this.over) return; this.over = true; this.overT = 0; this.time = Math.max(0, this.time); Snd.over();
    const d = Save.data, sc = this.score;
    this.newBest = sc > d.best; d.best = Math.max(d.best, sc); d.bestDist = Math.max(d.bestDist, Math.floor(this.dist / 100));
    d.runs++; d.passes += this.chosen; Save.write();
  },

  attract(dt) {   // slow cruise behind the title screen
    this.dtLast = dt; this.t += dt; this.spd = 5200; this.pos = (this.pos + this.spd * dt) % Track.L;
    const seg = Track.at(this.pos + WORLD.playerZ); this.bgX += seg.curve * 0.5 * dt * 220;
    this.x = lerp(this.x, clamp(-seg.curve * 0.12, -0.5, 0.5), Math.min(1, dt * 2)); this.drift = 0; this.ba = 0;
    this.steerVis = lerp(this.steerVis, -seg.curve * 0.15, Math.min(1, dt * 3));
    this.cars.length = 0; this.updateParts(dt);
  },

  update(dt, c) {
    this.dtLast = dt; this.t += dt; const WD = WORLD;
    if (this.over) { this.overT += dt; c = { steer: 0, thr: 0, brk: 0.6, drift: false, boost: false }; }
    const sp = this.spd / WD.maxSpd;
    this.boosting = c.boost && this.nitro > 0.01 && !this.over && sp > 0.15;
    if (this.boosting) { this.spd += (WD.maxSpd * 1.45 - this.spd) * dt * 1.8; this.nitro = Math.max(0, this.nitro - dt * 0.28); }
    else if (c.thr > 0.01) this.spd += (WD.maxSpd - this.spd) * dt * 0.45 * c.thr;
    else this.spd -= 1400 * dt;
    if (!this.boosting && this.spd > WD.maxSpd) this.spd -= (this.spd - WD.maxSpd) * dt * 0.9;
    this.spd = Math.max(0, this.spd - c.brk * 9500 * dt);
    this.ba = lerp(this.ba, this.boosting ? 1 : 0, Math.min(1, dt * 4));

    // drift: hold the button while steering. Wider slide, grip on hard corners
    let tgt = 0;
    if (c.drift && sp > 0.3) tgt = Math.abs(c.steer) > 0.2 ? Math.sign(c.steer) : Math.sign(this.drift);
    this.drift = lerp(this.drift, tgt, Math.min(1, dt * 5)); const ad = Math.abs(this.drift);
    this.steerVis = lerp(this.steerVis, c.steer, Math.min(1, dt * 8));
    const sr = 2.1 * (0.25 + 0.75 * Math.min(sp, 1.2));
    const seg = Track.at(this.pos + WD.playerZ);
    this.x += c.steer * sr * (1 + 0.7 * ad) * dt;
    this.x -= 0.6 * sp * sp * seg.curve * (1 - 0.6 * ad) * dt;
    if (ad > 0.5 && sp > 0.3) {
      this.spd -= this.spd * 0.05 * ad * dt;
      const pts = dt * ad * sp * 60 * (1 + this.combo * 0.2); this.bonus += pts; this.driftPts += pts;
      if (Math.random() < 0.7) this.emit('smoke', this.cs.x + (Math.random() < 0.5 ? -1 : 1) * this.cs.w * 0.36, this.cs.y - 6, -this.drift * 60 + (Math.random() - 0.5) * 60, -30 - Math.random() * 40, 0.7, 14, '#9aa0d8');
    } else this.driftPts = 0;
    this.offroad = Math.abs(this.x) > 1.08;
    if (this.offroad) {
      if (this.spd > 3200) this.spd -= (this.spd - 3200) * dt * 1.8;
      this.shake = Math.max(this.shake, 0.18);
      if (Math.random() < 0.6) this.emit('dust', this.cs.x + (Math.random() - 0.5) * this.cs.w, this.cs.y - 4, (Math.random() - 0.5) * 120, -60 - Math.random() * 80, 0.5, 10, '#6c6fa8');
    }
    if (Math.abs(this.x) > 1.55) { this.x = Math.sign(this.x) * 1.55; this.spd *= 1 - dt * 3; }

    this.pos = (this.pos + this.spd * dt) % Track.L; this.dist += this.spd * dt;
    this.bgX += seg.curve * sp * dt * 220;
    if (this.boosting) for (let i = 0; i < 2; i++) this.emit('flame', this.cs.x + (i ? 1 : -1) * this.cs.w * 0.26, this.cs.y - 12, (Math.random() - 0.5) * 40, 160 + Math.random() * 200, 0.3, 10, '#6fd8ff');

    if (!this.over) {
      this.time -= dt; this.hint -= dt;
      if (this.dist >= this.nextCP) {
        this.stage++; this.nextCP += CP_DIST; const ext = Math.max(15, 25 - this.stage * 1.5);
        this.time += ext; this.cpBanner = 2.2; this.bonus += 500; Snd.chime();
        this.pop('CHECKPOINT  +' + Math.round(ext) + 's', '#ffd24a', true);
      }
      if (this.time <= 0) this.end();
    }
    this.kick = Math.max(0, (this.kick || 0) - dt * 3.5);
    this.comboT -= dt; if (this.comboT <= 0) this.combo = 0;
    this.cpBanner = Math.max(0, this.cpBanner - dt); this.invuln -= dt;
    this.shake = Math.max(0, this.shake - dt * 2.2); this.flash = Math.max(0, this.flash - dt * 3);

    // traffic
    const pz = this.pos + WD.playerZ;
    for (let i = this.cars.length - 1; i >= 0; i--) {
      const car = this.cars[i]; car.z = (car.z + car.spd * dt) % Track.L;
      const rel = Track.wrapD(car.z - pz);
      if (rel > 0 && rel < 9000 && car.gap0 < 0) car.gap0 = Math.abs(car.x - this.x);
      if (!this.over && Math.abs(rel) < 300 && Math.abs(car.x - this.x) < 0.27 && this.invuln <= 0 && !car.hit) this.crash(car);
      if (car.prev !== null && car.prev > 0 && rel <= 0 && this.spd > car.spd && !car.hit && !this.over) this.passCar(car);
      car.rel = rel; car.prev = rel;
      if (rel < -3500 || rel > 60000) this.cars.splice(i, 1);
    }
    const target = Math.min(15, 4 + this.stage * 1.6);
    this.spawnT -= dt;
    if (this.cars.length < target && this.spawnT <= 0 && !this.over) { this.spawnT = 0.35 + Math.random() * 0.5; this.spawn(WORLD.D * WORLD.segL * (0.85 + Math.random() * 0.12)); }
    for (const p of this.pops) p.life -= dt; this.pops = this.pops.filter(p => p.life > 0);
    this.updateParts(dt);
  },

  updateParts(dt) {
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i]; p.life -= dt;
      if (p.life <= 0) { this.parts.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.type === 'spark') p.vy += 900 * dt; else if (p.type === 'smoke' || p.type === 'dust') p.size += dt * 22;
    }
  }
};
Game.reset();
