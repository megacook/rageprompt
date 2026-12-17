'use strict';
const WORLD = { segL: 200, roadW: 1100, camH: 1000, camD: 0.84, playerZ: 840, D: 170, maxSpd: 11000 };

const Track = {
  segs: [], N: 0, L: 0,
  build() {
    const rnd = mulberry(20261214), segs = this.segs = [];
    const ei = (a, b, p) => a + (b - a) * p * p;
    const eio = (a, b, p) => a + (b - a) * (-Math.cos(p * Math.PI) / 2 + 0.5);
    const push = c => segs.push({ i: segs.length, curve: c, b: [], lampSide: 0, pool: 0 });
    const road = (e, h, l, c) => {
      for (let i = 0; i < e; i++) push(ei(0, c, i / e));
      for (let i = 0; i < h; i++) push(c);
      for (let i = 0; i < l; i++) push(eio(c, 0, i / l));
    };
    road(0, 70, 0, 0);
    for (let s = 0; s < 40; s++) {
      const r = rnd(), d = rnd() < 0.5 ? -1 : 1;
      if (r < 0.22) road(0, 25 + (rnd() * 50 | 0), 0, 0);
      else if (r < 0.6) road(25, 30 + (rnd() * 50 | 0), 25, d * (1.5 + rnd() * 1.5));
      else if (r < 0.86) road(20, 25 + (rnd() * 35 | 0), 20, d * (3.4 + rnd() * 1.6));
      else { road(20, 20, 20, d * (2 + rnd() * 1.5)); road(20, 20, 20, -d * (2 + rnd() * 2)); }
    }
    road(0, 50, 0, 0);
    const N = this.N = segs.length; this.L = N * WORLD.segL;
    const hues = [320, 185, 275, 45, 200, 340, 160];
    for (const s of segs) {
      const i = s.i;
      if (i % 9 === 0) {
        s.lampSide = (i / 9) % 2 ? 1 : -1;
        for (let k = -3; k <= 3; k++) { const t = segs[(i + k + N) % N]; t.pool = Math.max(t.pool, 1 - Math.abs(k) / 4); }
      }
      if (i % 4 === 0) for (const side of [-1, 1]) {
        if (rnd() < 0.8) s.b.push({ side, off: 1.5 + rnd() * 1.3, w: 500 + rnd() * 600, h: 1500 + rnd() * 4300, hue: hues[rnd() * hues.length | 0], id: i * 2 + (side > 0 ? 1 : 0), sign: rnd() < 0.45 });
      }
    }
  },
  at(z) { return this.segs[Math.floor((((z % this.L) + this.L) % this.L) / WORLD.segL)]; },
  wrapD(d) { const L = this.L; d = ((d % L) + L) % L; return d > L / 2 ? d - L : d; }
};
Track.build();
