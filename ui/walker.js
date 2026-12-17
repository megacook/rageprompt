/* The logo, out for a walk. Seen three-quarters on and heading right: the back of his head is in shade,
   his features sit towards the way he is going, the far eye is narrower, and the lantern lights the front of his face. */
const HEAD = [ // l lit top, h face, d side of the head, s shade, w lantern light
  '....llll..',
  '.lllhhhhh.',
  'ddhhhhhhhh',
  'ddhhhhhhhh',
  'ddhhhhhhhh',
  'sdhhhhhhhw',
  'sddhhhhhww',
  '.sdhhhww..',
  '..sdd.....'];
const INK = '#1a1216', TONE = { l: '#ffd3df', h: '#f2b5c7', d: '#c0819a', s: '#85516a', w: '#ffd2b4' };
// [column, row, width]: near eye full size, far eye smaller, mouth set forward
const MAD = [[2, 2, 2], [3, 3, 2], [2, 4, 2], [8, 2, 1], [7, 3, 1], [8, 4, 1], [5, 6, 2]], SHUT = [[2, 3, 3], [7, 3, 2], [5, 6, 2]];
let gait = 0, last = null;
export function walker(dot, PAL, glow, x, y, t, walked, run) {
  const step = last === null ? 0 : Math.max(0, walked - last); last = walked; const stride = 11 + run * 7; gait = (gait + step / stride) % 1;
  // a planted foot moves back exactly as fast as the ground does, then swings through
  const foot = p => { p = (p + 1) % 1; const s = stride / 4; return p < .5 ? [s - p * 4 * s, 0] : [-s + (p - .5) * 4 * s, Math.sin((p - .5) * 2 * Math.PI) * (2 + run)]; };
  const near = foot(gait), far = foot(gait + .5), dip = Math.abs(Math.cos(gait * 2 * Math.PI)) > .72 ? 1 : 0, lean = Math.round(run * 2), Y = y + dip, c = x + 3, SUIT = PAL[3], DARK = PAL[1], RIM = PAL[6];
  const leg = ([fx, up], col, toe) => { const a = c - 1 - lean * .5, b = c - 1 + fx; for (let k = 0; k < 4; k++) dot(Math.round(a + (b - a) * (k / 3)), Y - 5 + k - Math.round(up * k / 3) - (k === 3 ? dip : 0), 2, 1 + (k < 3), col); dot(Math.round(b), y - 1 - Math.round(up), 3, 1, toe); };
  for (let i = -8; i < 5; i++) dot(c + i - 1, y, 1, 1, i < -5 || i > 3 ? PAL[1] : PAL[0]); // his shadow falls away from the lantern
  const lx = c + 10 + lean, ly = Y - 9 + (Math.sin(gait * 4 * Math.PI) > .3 ? 1 : 0); glow(lx, ly + 2);
  leg(far, DARK, DARK);
  for (const [k, len, up] of [[0, 7, 0], [1, 5, 1]]) for (let i = 0; i < len + run * 4; i++) dot(c - 4 - lean * .5 - i, Math.round(Y - 10 + k * 2 + Math.sin(t * (4 + run * 7) - i * .7 + k) * i * .16 + up - run * i * .12), 1, i < 3 ? 2 : 1, i < 2 ? '#a8687f' : TONE[k ? 's' : 'd']); // scarf
  dot(c - 3, Y - 10, 6, 4, SUIT); dot(c - 2, Y - 6, 5, 2, SUIT); dot(c - 3, Y - 9, 1, 3, DARK); dot(c + 2, Y - 9, 1, 4, RIM); dot(c - 2, Y - 6, 5, 1, '#a8687f'); // suit and sash
  leg(near, SUIT, PAL[5]);
  const arm = Math.round((far[0] - near[0]) * .22); dot(c - 2 + arm * .5, Y - 9, 2, 2, PAL[4]); dot(c - 2 + arm, Y - 7, 2, 2, PAL[4]); // near arm swings against the near leg
  dot(c + 3, Y - 9, 3, 1, SUIT); dot(c + 5, Y - 10, 4 + lean, 1, RIM); dot(lx - 1, Y - 10, 1, 1, TONE.h);
  // the head keeps the logo's tilt, drawn in by hand. Rage pushes it forward and makes it shake
  const shake = run > .25 && Math.sin(t * 46) > .2 ? 1 : 0, hx = c - 5 + lean + shake, hy = Y - 18 + (run > .5 ? 1 : 0), blink = run < .2 && t % 4.6 > 4.42;
  HEAD.forEach((r, j) => { for (let i = 0; i < 10; i++) if (r[i] !== '.') dot(hx + i, hy + j, 1, 1, TONE[r[i]]); });
  for (const [i, j, w] of blink ? SHUT : MAD) dot(hx + i, hy + j, w, 1, INK);
  dot(lx - 1, ly, 3, 1, PAL[7]); dot(lx - 1, ly + 1, 3, 3, '#ffc98a'); dot(lx, ly + 1, 1, 3, '#fff0cf'); dot(lx - 1, ly + 4, 3, 1, PAL[6]);
}
