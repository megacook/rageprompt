(function () {
  const World = window.World = {};
  World.STARS = 14;

  function rng(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  World.hash = function (n) {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };

  World.build = function () {
    const r = rng(86);
    const ground = [{ x: -600, y: 560, w: 1100 }];
    const floats = [], stars = [], decor = [];
    let x = 500, y = 560;
    const spawn0 = { x: 120, y: 560 };

    for (let i = 0; i < World.STARS; i++) {
      const gap = 100 + r() * 100;
      const prev = ground[ground.length - 1];
      const gapStar = (i % 3 === 2);
      if (gapStar || r() < 0.45) {
        const f = { x: x + gap / 2 - 48, y: y - 75 - r() * 35, w: 96 };
        floats.push(f);
        if (gapStar) {
          stars.push({ x: f.x + 48, y: f.y - 62, got: false,
            spawn: { x: prev.x + prev.w - 70, y: prev.y } });
        }
      }
      x += gap;
      y = Math.max(480, Math.min(610, y + (r() - 0.5) * 100));
      const w = i === World.STARS - 1 ? 1000 : 280 + r() * 260;
      ground.push({ x, y, w });
      if (!gapStar) {
        stars.push({ x: x + w * 0.5, y: y - 80 - r() * 55, got: false,
          spawn: { x: x + 50, y } });
      }
      x += w;
    }

    const hues = [170, 200, 290, 320, 45];
    ground.forEach(function (g) {
      const n = Math.floor(g.w / 55);
      for (let k = 0; k < n; k++) {
        const q = r();
        decor.push({
          x: g.x + 30 + r() * (g.w - 60), y: g.y,
          s: 0.7 + r() * 0.9, hue: hues[Math.floor(r() * hues.length)],
          type: q < 0.42 ? 'm' : q < 0.78 ? 'f' : 'b', ph: r() * 6.28
        });
      }
    });
    decor.sort(function (a, b) { return a.x - b.x; });
    return { ground, floats, stars, decor, spawn0, endX: x };
  };
})();
