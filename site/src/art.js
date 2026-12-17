/* Pixel art for the guides. Same rules as the app's landscape: everything painted in code, in dithered greys,
   at a small size and scaled up so the pixels stay chunky. Colour is only for the thing that matters in each scene. */
import { walker } from '/a/walker.js';
const PAL = ['#08090a', '#0e0f11', '#141518', '#1b1c20', '#24262b', '#2f3138', '#3e4149', '#555963', '#787d89', '#a9aeba', '#e4e6ec'];
const PINK = '#f2b5c7', LILAC = '#bda6ee', SKY = '#93c5f0', MINT = '#aee0cf', GOLD = '#ffc98a', CREAM = '#fff0cf', PEACH = '#f3a883';
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16), dith = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];
const rnd = (a, b = 0) => { let n = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const ease = t => t * t * (3 - 2 * t), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const n1 = (x, s, seed) => { const f = x / s, i = Math.floor(f); return lerp(rnd(i, seed), rnd(i + 1, seed), ease(f - i)); };
const hill = (x, seed) => n1(x, 40, seed) * .6 + n1(x, 17, seed + 1) * .3 + n1(x, 7, seed + 2) * .1;
const rgb = PAL.map(p => [1, 3, 5].map(i => parseInt(p.slice(i, i + 2), 16)));
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

// paints the greys once: f(x, y) gives a brightness 0 to 10, or null for nothing
function paint(c, W, H, f) { const im = c.getImageData(0, 0, W, H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = f(x, y); if (v == null) continue; const k = rgb[clamp(Math.floor(v + .2 + dith(x, y) * .6), 0, 10)], o = (y * W + x) * 4; im.data[o] = k[0]; im.data[o + 1] = k[1]; im.data[o + 2] = k[2]; im.data[o + 3] = 255; } c.putImageData(im, 0, 0); }

// every scene: a night sky, a moon, far hills, then its own ground and its own small story
const SCENES = {
  moon: { moon: [.7, .3, .2], ground: .8, walker: .3 },
  roofs: { moon: [.82, .22, .1], ground: .82, roofs: true, walker: .4 },
  storm: { moon: null, ground: .8, storm: true, walker: .46, rage: 1 },
  blocks: { moon: [.84, .22, .09], ground: .9, blocks: true },
  shop: { moon: [.16, .2, .08], ground: .8, shop: true, walker: .3 },
  phone: { moon: [.84, .2, .08], ground: .8, phone: true, walker: .26 },
  coins: { moon: [.18, .22, .09], ground: .8, coins: true, walker: .44 },
  lighthouse: { moon: [.2, .2, .08], ground: .68, sea: true },
  lanterns: { moon: [.86, .2, .07], ground: .82, lanterns: true, walker: .3 },
  camp: { moon: [.8, .2, .08], ground: .8, camp: true },
  aurora: { moon: null, ground: .82, aurora: true, walker: .36 },
  path: { moon: [.84, .22, .08], ground: .78, path: true, walker: .18 },
};

function draw(cv, kind) {
  const S = SCENES[kind] || SCENES.moon, box = cv.parentElement.getBoundingClientRect(), P = innerWidth < 700 ? 3 : 4;
  const W = Math.max(60, Math.round(box.width / P)), H = Math.max(30, Math.round(box.height / P)); cv.width = W; cv.height = H;
  const bg = Object.assign(document.createElement('canvas'), { width: W, height: H }), b = bg.getContext('2d', { willReadFrequently: true }), x = cv.getContext('2d');
  const seed = [...kind].reduce((a, c) => a + c.charCodeAt(0), 0), gy = Math.round(H * S.ground), m = S.moon && { x: Math.round(W * S.moon[0]), y: Math.round(H * S.moon[1]), r: Math.max(4, Math.round(H * S.moon[2])) };
  const far = Array.from({ length: W }, (_, i) => gy - H * (.12 + hill(i, seed) * .34)), near = Array.from({ length: W }, (_, i) => gy - H * (.02 + hill(i + 300, seed + 7) * .12));
  paint(b, W, H, (i, j) => {
    if (j >= gy) return S.sea ? (j === gy ? 4 : 1.2 + (rnd(i >> 3, j) > .82 ? 2.2 : 0) + (m && Math.abs(i - m.x) < 3 + (j - gy) * .35 && (j - gy) % 2 === 0 && rnd(i, j) > .5 ? 3 : 0)) : .5 + (j === gy ? 1.6 : 0) + (rnd(i >> 2, j) > .9 ? .8 : 0);
    if (!S.sea && j > near[i]) return 1.2 + (j < near[i] + 1.5 ? 1.4 : 0);
    if (j > far[i]) return 2.4 + (j < far[i] + 1.5 ? 1.6 : 0) - (j - far[i]) / H * 3;
    if (m) { const d = Math.hypot(i - m.x, j - m.y); if (d < m.r) { const a = (i - m.x) / m.r, c = (j - m.y) / m.r; return clamp(9.3 + a * .6 - c * .6 - (rnd(i >> 1, j >> 1) > .8 ? 1.2 : 0) - (a * a + c * c > .8 ? .7 : 0), 6, 10); }
      return .5 + ease(j / gy) * (S.storm ? 3 : 4.2) + 2.6 * Math.exp(-(d - m.r) / (H * .14)); }
    const cloud = S.storm ? n1(i + j * .8, 14, 9) * .6 + n1(i, 5, 10) * .4 : 0;
    return .4 + ease(j / gy) * 3.6 + (S.storm && j < H * .5 ? (cloud > .48 ? 2.6 + cloud * 2 - j / H * 3 : 0) : 0);
  });
  const dot = (X, Y, w, h, c) => { b.fillStyle = c; b.fillRect(Math.round(X), Math.round(Y), w, h); };
  // things that stand still
  if (S.roofs) { let X = -2; for (let k = 0; X < W; k++) { const w = 10 + Math.floor(rnd(k, 1) * 16), h = H * (.2 + rnd(k, 2) * .34); dot(X, gy - h, w, h, PAL[1]); dot(X, gy - h, w, 1, PAL[3]); if (rnd(k, 5) > .4) dot(X + w - 4, gy - h - 4, 2, 4, PAL[1]); for (let q = 0; q < 4; q++) if (rnd(k, 9 + q) > .74) dot(X + 2 + Math.floor(rnd(k, 20 + q) * (w - 4)), gy - h + 3 + Math.floor(rnd(k, 30 + q) * (h - 6)), 1, 1, rnd(k, 40 + q) > .5 ? GOLD : PAL[6]); X += w + 1 + Math.floor(rnd(k, 3) * 3); } dot(0, gy - 1, W, H - gy + 1, PAL[0]); dot(0, gy - 1, W, 1, PAL[4]); }
  if (S.blocks) { const C = [PINK, SKY, MINT, LILAC, GOLD]; for (let k = 0; k < 9; k++) { const X = Math.round(W * (.05 + k * .108)), Y = Math.round(gy - H * (.12 + Math.sin(k * 1.3) * .1 + k * .045)), s = 7; dot(X, Y, s * 2, s, PAL[4]); dot(X, Y, s * 2, 2, C[k % 5]); dot(X + s * 2 - 2, Y + 2, 2, s - 2, PAL[2]); dot(X + 1, Y + s, s * 2 - 2, 2, PAL[1]); }
    const k = 4, X = Math.round(W * (.05 + k * .108)) + 5, Y = Math.round(gy - H * (.12 + Math.sin(k * 1.3) * .1 + k * .045)); dot(X, Y - 9, 4, 4, PINK); dot(X + 2, Y - 8, 1, 1, PAL[0]); dot(X, Y - 5, 4, 3, PAL[7]); dot(X, Y - 2, 1, 2, PAL[5]); dot(X + 3, Y - 2, 1, 2, PAL[5]); }
  if (S.shop) { const X = Math.round(W * .58), w = 34, h = 22; dot(X, gy - h, w, h, PAL[2]); dot(X - 3, gy - h - 4, w + 6, 4, PAL[4]); for (let i = 0; i < w + 6; i += 4) dot(X - 3 + i, gy - h - 4, 2, 4, PINK); dot(X + 4, gy - h + 5, 12, 9, GOLD); dot(X + 5, gy - h + 6, 10, 7, CREAM); for (const [i, c] of [[0, SKY], [4, MINT], [8, LILAC]]) dot(X + 6 + i, gy - h + 9, 2, 4, c); dot(X + 22, gy - 14, 7, 14, PAL[4]); dot(X + 27, gy - 8, 1, 1, GOLD); for (let i = 0; i < 6; i++) dot(X - 14 + i * 4, gy - h - 6 + (i % 2), 1, 1, i % 2 ? GOLD : PINK); }
  if (S.phone) { const X = Math.round(W * .62), w = 20, h = Math.min(38, Math.round(H * .62)); dot(X - 1, gy - h - 1, w + 2, h + 2, PAL[5]); dot(X, gy - h, w, h, PAL[1]); dot(X + 2, gy - h + 3, w - 4, h - 7, '#1d2a3a'); dot(X + w / 2 - 2, gy - 3, 4, 1, PAL[6]); }
  if (S.coins) { const X = Math.round(W * .58); dot(X, gy - 9, 16, 9, '#6b4a3a'); dot(X, gy - 9, 16, 1, '#8c6450'); dot(X + 7, gy - 7, 2, 3, GOLD); dot(X - 1, gy - 15, 18, 5, '#5a3c30'); dot(X + 1, gy - 12, 14, 3, GOLD); dot(X + 3, gy - 13, 10, 1, CREAM);
    for (const [cx, n] of [[X + 22, 5], [X + 27, 3], [X - 8, 4]]) for (let i = 0; i < n; i++) { dot(cx, gy - 2 - i * 2, 4, 2, i % 2 ? GOLD : '#e0a860'); dot(cx + 1, gy - 2 - i * 2, 2, 1, CREAM); } }
  if (S.sea) { const X = Math.round(W * .7), T = Math.round(Math.min(30, H * .5)); dot(X - 9, gy - 3, 24, 5, PAL[2]); dot(X - 5, gy - 5, 16, 3, PAL[3]); for (let j = 0; j < T; j++) { const w = Math.round(7 - j * 2 / T); dot(X + 3 - w / 2, gy - 5 - j, w, 1, Math.floor(j / Math.max(3, T / 5)) % 2 ? PINK : PAL[8]); } dot(X, gy - T - 9, 7, 4, PAL[4]); dot(X + 1, gy - T - 8, 5, 3, GOLD); dot(X + 2, gy - T - 8, 1, 3, CREAM); dot(X - 1, gy - T - 11, 9, 2, PAL[6]); dot(X + 2, gy - T - 13, 3, 2, PAL[6]); }
  if (S.camp) { const X = Math.round(W * .5); dot(X - 5, gy - 1, 11, 2, '#5a3c30'); [[X - 22, PINK, 1], [X - 13, MINT, 1], [X + 9, SKY, 0], [X + 18, LILAC, 0]].forEach(([cx, c, right]) => { dot(cx, gy - 6, 6, 6, c); dot(cx + 1, gy - 7, 4, 1, c); dot(cx + (right ? 3 : 0), gy - 4, 1, 2, PAL[0]); dot(cx + (right ? 5 : 2), gy - 4, 1, 2, PAL[0]); }); }
  if (S.path) { for (let k = 0; k < 9; k++) { const t = k / 8, X = W * (.26 + t * .56) + Math.sin(t * 6) * 6, Y = gy + 1 - t * H * .2; if (Y < far[Math.round(X)] + 2) continue; dot(X, Y - 3, 1, 3, PAL[5]); dot(X, Y - 4, 1, 1, k % 2 ? GOLD : PINK); }
    const X = Math.round(W * .86), Y = Math.round(far[Math.round(W * .86)]); dot(X - 3, Y - 16, 7, 16, PAL[2]); dot(X - 4, Y - 18, 9, 2, PAL[3]); dot(X - 1, Y - 13, 3, 3, GOLD); }
  // things that move
  const stars = Array.from({ length: Math.round(W * .3) }, (_, i) => ({ x: Math.floor(rnd(i, seed) * W), y: Math.floor(rnd(i, seed + 1) ** 1.4 * gy * .7), p: rnd(i, 3) * 6.3, s: .5 + rnd(i, 4) * 1.8 })).filter(s => !m || Math.hypot(s.x - m.x, s.y - m.y) > m.r * 1.8);
  const glow = (lx, ly, c = '240,172,116', R = 14, a = .4) => { for (let r = R; r > 0; r -= 3) { x.fillStyle = `rgba(${c},${(a * (1 - r / R) ** 1.6 * .9).toFixed(3)})`; x.beginPath(); x.arc(lx + .5, ly + .5, r, 0, 7); x.fill(); } };
  const put = (X, Y, w, h, c) => { x.fillStyle = c; x.fillRect(Math.round(X), Math.round(Y), w, h); };
  let walked = 0, last = 0;
  return t => {
    x.drawImage(bg, 0, 0);
    for (const s of stars) { const v = (Math.sin(t * s.s + s.p) + 1) / 2; if (v > .25) put(s.x, s.y, 1, 1, PAL[v > .85 ? 9 : v > .55 ? 7 : 6]); }
    if (S.storm) { for (let i = 0; i < W * .5; i++) { const X = (rnd(i, 7) * W * 1.3 - t * 40 - (rnd(i, 8) * 99)) % W, Y = ((rnd(i, 9) * H + t * (70 + rnd(i, 6) * 30)) % H); put((X + W) % W - (Y * .4) % W, Y, 1, 2, PAL[6]); }
      const f = (t * .5) % 4; if (f < .12) { x.fillStyle = 'rgba(242,181,199,.12)'; x.fillRect(0, 0, W, H); let X = W * .74, Y = 0; while (Y < far[Math.round(X)] ?? gy) { const nX = X + (rnd(Y, Math.floor(t)) - .5) * 6; put(Math.min(X, nX), Y, Math.abs(nX - X) + 1, 1, PINK); X = nX; Y += 2; put(X, Y - 1, 1, 2, PINK); } } }
    if (S.aurora) for (let i = 0; i < W; i++) { for (const [k, c, o] of [[0, MINT, .2], [1, LILAC, .3]]) { const top = H * (o * .6 + .04 + Math.sin(i * .03 + t * .3 + k * 2) * .06 + Math.sin(i * .09 - t * .2) * .02), len = H * (.09 + (Math.sin(i * .17 + t * .8 + k) + 1) * .05); for (let j = 0; j < len; j++) { if (dith(i, Math.floor(top + j)) > (1 - j / len) ** 2 * .62 || dith(i + 2, j) > .85) continue; put(i, top + j, 1, 1, c); } } }
    if (S.lanterns) for (let i = 0; i < 14; i++) { const sp = 1.5 + rnd(i, 3) * 2.5, Y = gy - 10 - ((t * sp + rnd(i, 4) * H) % (gy - 4)), X = W * (.38 + rnd(i, 5) * .58) + Math.sin(t * .8 + i) * 2, c = [GOLD, PINK, PEACH, GOLD, LILAC][i % 5]; glow(X + 1, Y + 1, '255,201,138', 6, .3); put(X, Y, 3, 3, c); put(X + 1, Y + 1, 1, 1, CREAM); }
    if (S.phone) { const X = Math.round(W * .62) + 2, w = 16, h = Math.min(38, Math.round(H * .62)) - 7, top = gy - Math.min(38, Math.round(H * .62)) + 3, fl = top + h - 4; put(X, fl, w, 1, SKY); const k = (t * .6) % 1, jx = X + 3, jy = fl - 3 - Math.round(Math.sin(Math.min(1, k * 2.2) * Math.PI) * 6); put(jx, jy, 2, 3, PINK); const bx = X + w - 1 - ((t * 9) % w); put(bx, fl - 2, 2, 2, MINT); glow(X + w / 2, top + h / 2, '147,197,240', 22, .22); }
    if (S.coins) glow(Math.round(W * .58) + 8, gy - 12, '255,201,138', 18, .45);
    if (S.shop) glow(Math.round(W * .58) + 10, gy - 12, '255,201,138', 22, .38);
    if (S.blocks) glow(Math.round(W * .48), gy - H * .4, '242,181,199', 30, .1);
    if (S.camp) { const X = Math.round(W * .5); glow(X, gy - 4, '255,170,110', 26, .5); for (let i = 0; i < 5; i++) { const h = 3 + Math.round((Math.sin(t * 9 + i * 2) + 1) * 2); put(X - 3 + i * 1.5, gy - 1 - h, 1, h, i % 2 ? GOLD : PEACH); } put(X - 1, gy - 4, 2, 2, CREAM); }
    if (S.sea) { const X = Math.round(W * .7) + 3, Y = gy - Math.round(Math.min(30, H * .5)) - 7, a = Math.sin(t * .6) * 1.1; x.fillStyle = 'rgba(255,214,160,.16)'; x.beginPath(); x.moveTo(X, Y); x.lineTo(X - W, Y + Math.sin(a) * H * .25 - 6); x.lineTo(X - W, Y + Math.sin(a) * H * .25 + 6); x.fill(); glow(X, Y, '255,201,138', 10, .5); }
    if (S.path) glow(Math.round(W * .86), far[Math.round(W * .86)] - 12, '255,201,138', 12, .4);
    if (S.walker != null) { const dt = Math.min(.05, t - last || 0); last = t; const moving = !S.rage && !still; if (moving) walked += dt * 9; const X = S.roofs || S.path ? Math.round(W * S.walker + (moving ? (walked % (W * .5)) : 0)) % W : Math.round(W * S.walker);
      walker(put, PAL, (lx, ly) => glow(lx, ly + 1), X, gy - 1, t, walked, S.rage ? clamp(.6 + Math.sin(t * 2) * .4) : 0); }
  };
}

const live = [];
for (const cv of document.querySelectorAll('canvas[data-scene]')) {
  let frame = null, on = false; const make = () => { frame = draw(cv, cv.dataset.scene); frame(performance.now() / 1000); cv.classList.add('on'); };
  make(); live.push({ get on() { return on; }, tick: t => frame(t) });
  new IntersectionObserver(([e]) => { on = e.isIntersecting; }).observe(cv);
  let w = innerWidth; addEventListener('resize', () => { if (Math.abs(innerWidth - w) > 40) { w = innerWidth; make(); } });
}
if (!still && live.length) { let then = 0; (function loop(ms) { requestAnimationFrame(loop); if (ms - then < 40) return; then = ms; for (const s of live) if (s.on) s.tick(ms / 1000); })(0); }
