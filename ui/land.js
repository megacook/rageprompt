/* The living landscape behind the first questions. Everything is painted here in code, in greys,
   on small canvases, then slid at full screen resolution so the pixels stay chunky and the motion stays smooth.
   Anger brings the storm. The walker and his lantern are the only colour, and the walker is our logo. */
import { walker } from './walker.js';
const cv = document.getElementById('land'), out = cv.getContext('2d'), still = matchMedia('(prefers-reduced-motion: reduce)').matches, root = document.documentElement, host = document.querySelector('main');
const PAL = ['#08090a', '#0e0f11', '#141518', '#1b1c20', '#24262b', '#2f3138', '#3e4149', '#555963', '#787d89', '#a9aeba', '#e4e6ec'], TW = 720;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16), dith = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];
const rnd = (a, b = 0) => { let n = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const ease = t => t * t * (3 - 2 * t), mod = (a, n) => ((a % n) + n) % n, lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
// noise that repeats every TW, so the world never ends and never shows a seam
const n1 = (x, cells, seed) => { const f = x / TW * cells, i = Math.floor(f), t = ease(f - i); return lerp(rnd(mod(i, cells), seed), rnd(mod(i + 1, cells), seed), t); };
const n2 = (x, y, cells, seed) => { const s = TW / cells, f = x / s, g = y / s, i = Math.floor(f), j = Math.floor(g), t = ease(f - i), u = ease(g - j), p = (a, b) => rnd(mod(a, cells), b * 131 + seed); return lerp(lerp(p(i, j), p(i + 1, j), t), lerp(p(i, j + 1), p(i + 1, j + 1), t), u); };
const hills = (x, cells, seed, oct = 5) => { let v = 0, a = .5, s = 0; for (let o = 0; o < oct; o++) { v += a * n1(x, cells * 2 ** o, seed + o); s += a; a *= .5; } return v / s; };
const peaks = (x, cells, seed) => { let v = 0, a = .55, s = 0; for (let o = 0; o < 5; o++) { const n = n1(x, cells * 2 ** o, seed + o); v += a * (o < 3 ? 1 - Math.abs(2 * n - 1) : n); s += a; a *= .46; } return v / s; };
const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const pause = () => new Promise(r => setTimeout(r));
async function paint(w, h, f) { // f(x, y) gives a brightness 0 to 10, or null for nothing
  const c = sheet(w, h), x = c.getContext('2d'), im = x.createImageData(w, h), rgb = PAL.map(p => [1, 3, 5].map(i => parseInt(p.slice(i, i + 2), 16)));
  let t0 = performance.now(); for (let j = 0; j < h; j++) { if (performance.now() - t0 > 7) { await pause(); t0 = performance.now(); } for (let i = 0; i < w; i++) { const v = f(i, j); if (v == null) continue; const k = rgb[clamp(Math.floor(v + .2 + dith(i, j) * .6), 0, 10)], o = (j * w + i) * 4; im.data[o] = k[0]; im.data[o + 1] = k[1]; im.data[o + 2] = k[2]; im.data[o + 3] = 255; } }
  x.putImageData(im, 0, 0); return c;
}
function pine(x, cx, base, h, dark, rim, seed) {
  const w = h * .3; x.fillStyle = PAL[dark]; x.fillRect(cx, base - h * .12, Math.max(1, h * .045), h * .12 + 3);
  for (let y = 0; y < h * .92; y++) { const t = y / (h * .92), tier = (t * (3 + h / 14)) % 1, half = Math.max(0, w * (t * .72 + tier * .3) * (.82 + rnd(y, seed) * .3)); const X = Math.round(cx - half), W = Math.max(1, Math.round(half * 2)); x.fillStyle = PAL[dark]; x.fillRect(X, Math.round(base - h + y), W, 1);
    if (half > 1 && rnd(y, seed + 7) > .38) { x.fillStyle = PAL[rim]; x.fillRect(X + W - 1 - Math.floor(rnd(y, seed + 3) * 2), Math.round(base - h + y), 1 + (rnd(y, seed + 5) > .7), 1); } }
}

let offL = 0, W = 0, H = 0, P = 2, hz = 0, sky, cloudA, cloudB, far, ridge, mid, wood, mist, fog, near, front, turn = 0, ready = false, ground = [], blades = [], stars = [], moon, scene = sheet(1, 1), g = scene.getContext('2d'), madeH = 0;
async function build() {
  const r = { width: innerWidth, height: innerHeight }, dpr = Math.min(devicePixelRatio || 1, 2); if (!r.width || !r.height) return;
  const css = Math.max(2, Math.round(Math.min(r.height / 200, r.width / 125))); P = Math.round(css * dpr); const w = Math.ceil(r.width * dpr / P), h = Math.ceil(r.height * dpr / P);
  cv.style.left = '0px'; if (w === W && h === H) return; const me = ++turn; ready = false; W = w; H = h; cv.width = scene.width = W * P; cv.height = scene.height = H * P; cv.style.width = W * P / dpr + 'px'; cv.style.height = H * P / dpr + 'px';
  hz = Math.round(H * .735); moon = { x: Math.round(W * .83), y: Math.round(H * .17), r: Math.round(Math.min(H * .078, W * .115)) };
  sky = await paint(W, hz, (x, y) => {
    const d = Math.hypot(x - moon.x, y - moon.y); if (d < moon.r) { const a = (x - moon.x) / moon.r, b = (y - moon.y) / moon.r, dark = n2(x * 5 + 40, y * 5, 60, 5) > .56 ? 1.3 : 0; return clamp(9.2 + a * .7 - b * .6 - dark - (a * a + b * b > .82 ? .7 : 0), 6, 10); }
    return .6 + ease(y / hz) * 4.6 + 2.4 * Math.exp(-(d - moon.r) / (H * .1)) + (n2(x, y, 14, 3) - .5) * .7;
  });
  if (me !== turn) return;
  stars = Array.from({ length: Math.round(W * .32) }, (_, i) => ({ x: Math.floor(rnd(i, 1) * W), y: Math.floor(rnd(i, 2) ** 1.5 * hz * .7), p: rnd(i, 3) * 6.3, s: .5 + rnd(i, 4) * 1.8, b: rnd(i, 5) })).filter(s => Math.hypot(s.x - moon.x, s.y - moon.y) > moon.r * 1.7);
  if (H === madeH) { ready = true; return; } madeH = 0;
  const puff = async (seed, top, tall, cut) => paint(TW, H, (x, y) => { const v = (y - top) / tall; if (v < 0 || v > 1) return null; const at = k => n2(x, (y + k) * 2.6, 9, seed) * .52 + n2(x, (y + k) * 2.2, 22, seed + 1) * .3 + n2(x, (y + k) * 2, 52, seed + 2) * .18, d = at(0) - cut - Math.abs(v - .5) * .3; return d > dith(x, y) * .09 ? clamp(3 + d * 13 + (at(-3) < at(0) ? 1.1 : 0), 2, 6.6) : null; });
  cloudA = await puff(11, H * .0, H * .3, .53); cloudB = await puff(31, H * .27, H * .24, .52); if (me !== turn) return;
  const range = (cells, seed, lo, hi, dark, light, snow, haze) => { const top = Array.from({ length: TW }, (_, x) => hz - H * (lo + (hi - lo) * peaks(x, cells, seed))); return paint(TW, hz, (x, y) => { const t = top[x]; if (y < t) return null; const deep = y - t, lean = (n2(x, y, 40, seed + 9) - .5) * 14, s = mod(Math.round(x - deep * .5 + lean), TW), slope = top[mod(s + 5, TW)] - top[mod(s - 5, TW)], lit = ease(clamp(.5 + slope * .13)), cap = snow && t < hz - H * .26 && deep < H * .02 + n1(x, 120, seed + 4) * H * .085 ? snow * (.25 + lit * .75) : 0; return lerp(dark + lit * light + cap + (n2(x, y, 110, seed + 2) - .5) * 1.1, haze, ease(clamp((y - hz + H * .17) / (H * .17))) * .85); }); };
  far = await range(6, 53, .12, .5, 3.7, 1.5, 1.7, 5.4); ridge = await range(8, 137, .06, .36, 2, 1.5, 0, 4.6); mid = await range(7, 87, .02, .22, 1, 1.2, 0, 3.4); if (me !== turn) return;
  wood = sheet(TW, hz); { const x = wood.getContext('2d'); for (let i = 0; i < 230; i++) { const X = Math.floor(rnd(i, 61) * TW), h = H * (.028 + rnd(i, 62) ** 2 * .075) * (.5 + n1(X, 7, 63)); for (const o of [0, TW, -TW]) pine(x, X + o, hz, h, 1 + (i % 3 === 0), 4, i); } x.fillStyle = PAL[1]; x.fillRect(0, hz - 2, TW, 2); }
  mist = await paint(TW, H, (x, y) => { const v = Math.abs(y - hz + H * .035) / (H * .06); if (v > 1) return null; return n2(x, y * 5, 12, 71) * .7 + n2(x, y * 4, 34, 72) * .3 - .34 - v * .28 > dith(x, y) * .34 ? 5 : null; });
  fog = await paint(TW, H, (x, y) => { const v = Math.abs(y - H * .86) / (H * .1); if (v > 1) return null; return n2(x, y * 4, 8, 171) * .65 + n2(x, y * 4, 26, 172) * .35 - .36 - v * .3 > dith(x, y) * .4 ? 3.4 : null; });
  ground = Array.from({ length: TW }, (_, x) => Math.round(H * (.965 - hills(x, 5, 91, 4) * .115)));
  near = sheet(TW, H); { const x = near.getContext('2d'); for (let i = 0; i < 26; i++) { const X = Math.floor((i + rnd(i, 93) * .9) / 26 * TW), big = rnd(i, 94); if (big < .42) continue; const h = H * (.07 + big ** 4 * .36); for (const o of [0, TW, -TW]) pine(x, X + o, ground[X] + 2, h, 0, big > .8 ? 5 : 4, i + 500); }
    const soil = await paint(TW, H, (px, y) => { const d = y - ground[px]; return d < 0 ? null : d === 0 ? 4.4 : d < 3 ? 2.2 - d * .3 + n2(px, y, 180, 96) : .5 + (n2(px, y * 2, 90, 95) > .66 ? 1.1 : 0); }); x.drawImage(soil, 0, 0); }
  // what passes right in front of the camera: trunks, branches, tall grass, all but black
  front = sheet(TW, H); { const x = front.getContext('2d'), put = (a, b, w, h, c) => { x.fillStyle = PAL[c]; for (const o of [0, TW, -TW]) x.fillRect(Math.round(a + o), Math.round(b), w, h); };
    for (const [i, X] of [[1, 120], [2, 168], [3, 520]]) { const w = Math.min(H, 190) * (.045 + rnd(i, 201) * .035), lean = (rnd(i, 202) - .5) * .12; for (let y = 0; y < H; y++) { const k = y / H, half = w * (.36 + k * .22 + Math.max(0, k - .86) * 1.8) + (rnd(y >> 2, i) > .6 ? 1 : 0), a = X + (y - H) * lean + Math.sin(y * .03 + i) * 2; put(a - half, y, Math.round(half * 2), 1, 0); if (rnd(y >> 1, i + 9) > .35) put(a + half - 1, y, 1, 1, 4); if (rnd(y >> 3, i + 19) > .62) put(a - half * .3 + rnd(y >> 3, i) * half, y, 1, 1, 1); }
      for (let b = 0; b < 6; b++) { const y0 = H * (.04 + b * .1 + rnd(b, i + 30) * .05), d = b % 2 ? 1 : -1, L = H * (.1 + rnd(b, i + 31) * .14), a0 = X + (y0 - H) * lean; for (let k = 0; k < L; k++) { const a = a0 + d * k, y = y0 - k * .28 + (k / L) ** 2 * L * .5; put(a, y, 1, Math.max(1, Math.round((1 - k / L) * 3)), 0); if (k > L * .25 && k % 2 === 0) { const n = 2 + Math.floor(rnd(k, b + i * 7) * H * .035); put(a, y, 1, n, 0); if (rnd(k, b) > .75) put(a, y - 1, 1, 1, 3); } } } }
    for (let i = 0; i < 520; i++) { const X = rnd(i, 211) * TW, thick = hills(X, 6, 212, 3), h = H * Math.max(0, thick - .4) * .5 * (.5 + rnd(i, 213)), bend = (rnd(i, 214) - .5) * 7; for (let k = 0; k < h; k++) put(X + bend * (k / h) ** 2, H - k, 1 + (k < h * .4), 1, 0); } }
  blades = Array.from({ length: 300 }, (_, i) => ({ x: rnd(i, 101) * TW, h: 2 + Math.floor(rnd(i, 102) * 4), p: rnd(i, 103) * 6, c: 1 + Math.floor(rnd(i, 104) * 4) }));
  if (me === turn) { madeH = H; ready = true; }
}
// lantern light, fading out in dithered steps
const halo = (() => { const c = sheet(80, 80), x = c.getContext('2d'); for (let j = 0; j < 80; j++) for (let i = 0; i < 80; i++) { const d = Math.hypot(i - 39.5, j - 39.5) / 38; if (d >= 1) continue; const v = Math.floor((1 - d) ** 2.3 * 9 + dith(i, j)) / 9; if (v > 0) { x.fillStyle = `rgba(240,172,116,${(v * .46).toFixed(3)})`; x.fillRect(i, j, 1, 1); } } return c; })();
const dot = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x * P), Math.round(y * P), Math.round(w * P), Math.round(h * P)); };
const slide = (c, by, y = 0) => { const o = Math.round(mod(by, TW) * P); for (let k = -o; k < W * P; k += TW * P) g.drawImage(c, k, Math.round(y * P), TW * P, c.height * P); };

let clock = 0, walk = 0, then = 0, storm = 0, flash = 0, nextBolt = 3, bolt = null, mx = 0, px = 0, train = -40, meteor = null, birds = null, frames = 0;
addEventListener('pointermove', e => { mx = e.clientX / innerWidth - .5; });
function glow(lx, ly) { g.globalAlpha = clamp(.86 * (1 + Math.sin(clock * 9) * .05 + Math.sin(clock * 5.3) * .05)); g.drawImage(halo, Math.round((lx - 39) * P), Math.round((ly - 39) * P), 80 * P, 80 * P); g.globalAlpha = 1; }
function frame(dt) {
  const rage = +getComputedStyle(root).getPropertyValue('--rage') || 0, want = rage > .12 ? rage : 0; storm += (want - storm) * (1 - Math.exp(-dt * (want > storm ? 1.6 : .5))); clock += dt; walk += dt * (9 + storm * 26); px += (mx - px) * (1 - Math.exp(-dt * 2.2)); const wind = clock * 2.4 + walk * .28;
  g.imageSmoothingEnabled = out.imageSmoothingEnabled = false; g.drawImage(sky, 0, 0, W * P, hz * P);
  for (const s of stars) { const v = s.b * .45 + (Math.sin(clock * s.s + s.p) + 1) * .28; if (v > .3) dot(s.x - px * 2, s.y, 1, 1, PAL[v > .86 ? 9 : v > .6 ? 7 : 6]); }
  if (meteor) { meteor.t += dt; const m = meteor.t * 130; for (let i = 0; i < 16; i++) dot(meteor.x - m + i * 1.6, meteor.y + m * .42 - i * .67, 1, 1, PAL[clamp(9 - Math.floor(i / 2.2), 2, 10)]); if (meteor.t > .9) meteor = null; } else if (storm < .1 && Math.random() < dt / 11) meteor = { x: W * (.3 + Math.random() * .6), y: H * (.03 + Math.random() * .12), t: 0 };
  g.globalAlpha = .5; slide(cloudA, wind * .8 + px * 5); g.globalAlpha = 1;
  if (bolt) { for (const [a, b, c, d] of bolt.p) { const n = Math.max(1, Math.abs(d - b)); for (let i = 0; i <= n; i++) dot(Math.round(a + (c - a) * i / n), b + i, 1, 1, PAL[bolt.t < .1 ? 10 : 8]); } bolt.t += dt; if (bolt.t > .22) bolt = null; }
  slide(far, walk * .05 + px * 6); slide(cloudB, wind * 1.5 + px * 9); slide(ridge, walk * .11 + px * 13);
  if (birds) { birds.t += dt; for (let i = 0; i < 7; i++) { const bx = birds.x + birds.t * 11 - (i + 1 >> 1) * 6, by = birds.y + (i + 1 >> 1) * 2.6 * (i % 2 ? 1 : -.8) + Math.sin(birds.t + i) * 1.5, up = Math.sin(birds.t * 8 + i) > 0; dot(bx - 2, by + (up ? -1 : 1), 2, 1, PAL[1]); dot(bx, by, 1, 1, PAL[1]); dot(bx + 1, by + (up ? -1 : 1), 2, 1, PAL[1]); } if (birds.x + birds.t * 11 > W + 40) birds = null; } else if (Math.random() < dt / 14) birds = { x: -8, y: H * (.24 + Math.random() * .16), t: 0 };
  slide(mid, walk * .2 + px * 22);
  train += dt * 21; if (train > W + 260) train = -60; { const L = 11; for (let i = 0; i < 8; i++) { const X = train - i * (L + 1), y = hz - 6; if (X > W || X < -L) continue; dot(X, y, L, 4, PAL[i ? 2 : 1]); dot(X, y, L, 1, PAL[5]); if (i) for (let k = 1; k < L - 1; k += 3) dot(X + k, y + 1, 2, 1, PAL[rnd(i, k) > .2 ? 9 : 4]); else { dot(X + L - 3, y - 2, 2, 2, PAL[1]); dot(X + L, y + 2, 1, 1, PAL[10]); for (let k = 1; k < 8; k++) dot(X + L - 2 - k * 4 - (clock * 6 % 4), y - 3 - k * .9 - Math.sin(k + clock * 2), 1 + k / 3, 1 + k / 4, PAL[5 - (k >> 2)]); } } }
  slide(wood, walk * .34 + px * 32); slide(mist, wind * 2.4 + px * 36);
  // the lake mirrors all of it, row by row, with ripples
  out.drawImage(scene, 0, 0, W * P, hz * P, 0, 0, W * P, hz * P); const deep = H - hz;
  for (let y = 0; y < deep; y++) { const t = y / deep, src = hz - 1 - Math.floor(y * (1.5 + t * .9)), sway = Math.sin(y * .9 - clock * 2.1) * (.4 + t * 2.4) + Math.sin(y * .37 + clock * 1.3) * (.3 + t * 1.8) * (1 + storm * 2); if (src >= 0) out.drawImage(scene, 0, src * P, W * P, P, Math.round(sway * P), (hz + y) * P, W * P, P); }
  g.clearRect(0, 0, W * P, H * P); g.fillStyle = 'rgba(9,10,12,.4)'; g.fillRect(0, hz * P, W * P, deep * P);
  for (let i = 0; i < 90; i++) { const y = Math.floor(rnd(i, 111) * deep), t = y / deep, v = Math.sin(clock * (.7 + rnd(i, 112)) + i * 2.4); if (v < .25) continue; const under = i % 3 === 0, X = under ? moon.x + (rnd(i, 113) - .5) * (10 + t * 34) : mod(rnd(i, 113) * W * 1.2 - walk * (.3 + t * .4), W + 20) - 10, w = (2 + rnd(i, 114) * 7) * (.5 + t) * v; dot(X - w / 2, hz + y, w, 1, PAL[under ? (v > .8 ? 9 : 7) : 4]); }
  g.globalAlpha = .55; slide(fog, wind * 3.4 + walk * .5 + px * 46); g.globalAlpha = 1;
  slide(near, walk + px * 64); const from = walk + px * 64;
  for (const b of blades) { const X = mod(b.x - from, TW); if (X > W + 4) continue; const y = ground[Math.floor(b.x)], s = Math.sin(clock * (1.6 + storm * 4) + b.p + b.x * .05) * (1 + storm * 1.6) - storm * 1.5; for (let k = 0; k < b.h; k++) dot(X + Math.round(s * (k / b.h) ** 1.5), y - 1 - k, 1, 1, PAL[k === b.h - 1 ? Math.min(6, b.c + 2) : b.c]); }
  { const X = Math.round(offL + (W - offL) * .13), at = k => ground[Math.floor(mod(X + 3 + k + from, TW))], y = (at(-3) + at(-1) + at(1) + at(3)) / 4; walker(dot, PAL, glow, X, Math.round(y) + 1, clock, walk, clamp(storm * 1.3)); }
  for (let i = 0; i < 26; i++) { const z = .5 + rnd(i, 131) * 2.2, X = mod(rnd(i, 132) * W * 1.3 - walk * z - px * 60 * z + Math.sin(clock * .5 + i) * 6, W * 1.1) - 6, Y = H * (.45 + rnd(i, 133) * .5) + Math.sin(clock * (.4 + rnd(i, 134) * .5) + i * 2) * 7, v = Math.sin(clock * (.8 + rnd(i, 135)) + i * 1.7); if (v > 0) dot(X, Y, z > 2 ? 2 : 1, z > 2 ? 2 : 1, PAL[v > .6 ? 8 : 6]); }
  slide(front, walk * 2.5 + px * 150);
  if (storm > .04) { const n = Math.round(storm * 260); for (let i = 0; i < n; i++) { const s = 150 + rnd(i, 121) * 130, y = mod(rnd(i, 122) * H * 1.3 + clock * s, H * 1.3) - H * .15, x = mod(rnd(i, 123) * (W + 90) - clock * s * .34 - walk * .4, W + 90) - 20, l = 3 + Math.floor(rnd(i, 124) * 5); for (let k = 0; k < l; k += 2) dot(x - k * .34, y + k, 1, 2, `rgba(190,197,212,${(.1 + rnd(i, 125) * .3) * Math.min(1, storm * 2)})`); } }
  if (storm > .55) { nextBolt -= dt; if (nextBolt < 0) { nextBolt = 5 + Math.random() * 5; flash = 1; let x = W * (.1 + Math.random() * .7), y = 0; const p = []; while (y < hz * .72) { const a = x + (Math.random() - .5) * 14, b = y + 5 + Math.floor(Math.random() * 8); p.push([x, y, a, b]); if (Math.random() < .25) p.push([a, b, a + (Math.random() - .5) * 26, b + 12]); x = a; y = b; } bolt = { p: p.map(q => q.map(Math.round)), t: 0 }; } }
  if (flash > .01) { flash *= Math.exp(-dt * 2.4); g.fillStyle = `rgba(206,212,228,${(flash * .13).toFixed(3)})`; g.fillRect(0, 0, W * P, H * P); }
  out.drawImage(scene, 0, 0);
}
(function loop(ms) {
  requestAnimationFrame(loop); if (root.dataset.view !== 'start' || root.dataset.step === 'home' || !W || !ready) return; if (root.dataset.side) edge(); const dt = Math.min(.05, (ms - then) / 1000 || .016); then = ms; if (still && frames++) return; frame(dt); cv.classList.add('on');
})(0);
// The open sidebar covers the left of the picture; the walker keeps to the visible part. Moving it is a number, not a rebuild.
const edge = () => { offL = host.getBoundingClientRect().left * Math.min(devicePixelRatio || 1, 2) / P; };
new ResizeObserver(async () => { edge(); await build(); edge(); frames = 0; }).observe(host);
