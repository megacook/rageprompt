/* Manga focus lines. Barely there when calm, closing in with anger and while the AIs build. */
const c = document.getElementById('lines'), x = c.getContext('2d'), INK = ['247,160,188', '180,160,245', '145,196,245', '240,232,238'];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
let flow = true, rest = 0, shown = 0, clock = 0, then = 0, wiped = false, tone = null, burst = 0, rage = 0, kick = 0, build = 0, goalB = 0, seed = 1, seen = -1, area = null, at = 0, key = '';
export const Lines = { rage: r => { rage = r; }, hit: n => { kick = Math.min(1, kick + n); }, build: b => { goalB = b ? 1 : 0; }, over: (el, smooth = false, calm = 0) => { area = el; flow = smooth; rest = calm; }, burst: () => { burst = 1; kick = 1; },
  tone: hex => { tone = hex ? [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join() : null; } };
// Everywhere but the building screen: each line keeps its place and drifts inward, so nothing ever jumps.
const DRIFT = Array.from({ length: 84 }, (_, i) => { const r = k => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); }; return { a: (i + r(1) * .8) / 84 * Math.PI * 2, ph: r(2), sp: .65 + r(3) * .7, len: .2 + r(4) * .34, w: .5 + r(5) ** 3 * 2.6, c: Math.floor(r(6) * 4) }; });
function glide(ms) {
  const dt = Math.min(50, ms - then || 16) / 1000; then = ms; const goal = Math.min(1, rest + rage * .75 + kick * .22 + build * .3); shown += (goal - shown) * (1 - Math.exp(-dt * 3.2)); clock += dt * (.07 + shown * .3);
  if (shown < .012) { if (!wiped) { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height); wiped = true; } return; }
  wiped = false; const b = area?.getBoundingClientRect(); if (!b?.width) return; const r = Math.min(devicePixelRatio || 1, 2), W = Math.round(innerWidth * r), H = Math.round(innerHeight * r); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  x.setTransform(r, 0, 0, r, 0, 0); x.clearRect(0, 0, innerWidth, innerHeight); x.save(); x.beginPath(); x.rect(b.x, b.y, b.width, b.height); x.clip();
  const cx = b.x + b.width / 2, cy = b.y + b.height * .47;
  for (const l of DRIFT) {
    const t = still ? l.ph : (l.ph + clock * l.sp) % 1, fade = Math.sin(t * Math.PI) ** 2, al = fade * (.05 + shown * .42); if (al < .006) continue;
    const ex = Math.cos(l.a), ey = Math.sin(l.a), edge = Math.min(b.width * .5 / Math.abs(ex || 1e-6), b.height * .5 / Math.abs(ey || 1e-6)), o = edge * (1.2 - t * .42), n = o - edge * l.len * (.6 + shown * .5), w = l.w * (.6 + shown * .7), col = tone && l.c < 2 ? tone : INK[l.c];
    const x0 = cx + ex * n, y0 = cy + ey * n, x1 = cx + ex * o, y1 = cy + ey * o, g = x.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, `rgba(${col},0)`); g.addColorStop(.75, `rgba(${col},${al.toFixed(3)})`); g.addColorStop(1, `rgba(${col},0)`); x.fillStyle = g;
    x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1 - ey * w, y1 + ex * w); x.lineTo(x1 + ey * w, y1 - ex * w); x.fill();
  }
  x.restore();
}
(function draw(ms) {
  requestAnimationFrame(draw); kick *= .94; burst = burst < .01 ? 0 : burst * .9; build += (goalB - build) * .04;
  if (flow) { key = ''; return glide(ms); }
  const power = Math.min(1, rage * .85 + kick * .35 + build * .42), b = area?.getBoundingClientRect(); if (!b) return;
  const k = [b.x, b.y, b.width, b.height, devicePixelRatio].join(); const moving = !still && power > .04;
  if (k === key && Math.abs(power - seen) < .004 && !moving) return; if (k === key && ms - at < (burst ? 32 : 95)) return; // drawn on threes, like animation
  at = ms; key = k; seen = power; if (moving) seed = (seed + 7919) % 99991;
  const r = Math.min(devicePixelRatio || 1, 2), W = innerWidth, H = innerHeight; if (c.width !== Math.round(W * r) || c.height !== Math.round(H * r)) { c.width = W * r; c.height = H * r; }
  x.setTransform(r, 0, 0, r, 0, 0); x.clearRect(0, 0, W, H); x.save(); x.beginPath(); x.rect(b.x, b.y, b.width, b.height); x.clip();
  let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, cx = b.x + b.width / 2, cy = b.y + b.height * .47, far = Math.hypot(b.width, b.height) * .56, n = Math.round(64 + power * 90);
  for (let i = 0; i < n; i++) {
    const a = (i + rnd() * .9) / n * Math.PI * 2, ex = Math.cos(a), ey = Math.sin(a), oval = 1 / Math.hypot(ex / (b.width * .5), ey / (b.height * .5)), inner = oval * (1.12 - power * .30 - rnd() * .28 + (burst ? (1 - burst) * .5 - .25 : 0)), w = (.5 + rnd() * rnd() * 5) * (.5 + power), pick = Math.floor(rnd() * 4), col = tone && pick < 2 ? tone : INK[pick];
    const g = x.createLinearGradient(cx + ex * inner, cy + ey * inner, cx + ex * far, cy + ey * far); g.addColorStop(0, `rgba(${col},0)`); g.addColorStop(1, `rgba(${col},${(.07 + power * .36).toFixed(3)})`); x.fillStyle = g;
    x.beginPath(); x.moveTo(cx + ex * inner, cy + ey * inner); x.lineTo(cx + ex * far - ey * w, cy + ey * far + ex * w); x.lineTo(cx + ex * far + ey * w, cy + ey * far - ex * w); x.fill();
  }
  x.restore();
})(0);
