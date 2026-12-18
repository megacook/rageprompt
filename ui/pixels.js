/* Pixel art. The AIs: one simple shape, one colour, one thing to know them by. Games: the same plain style. */
const N = 32, rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), hex = a => '#' + a.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * t)); };
const ramp = c => { const d = mix(c, '#4a3478', .42), l = mix(c, '#ffffff', .38); return [d, d, c, c, l]; };
const SKIN = ['#8b566c', '#dc9c98', '#f8d5c3', '#ffe8da', '#fff6ee'], INK = '#231a38', WHITE = ramp('#e9e6f2'), STEEL = ramp('#aab2cc'), GOLD = ramp('#f2c66b'), NIGHT = ramp('#3d3a63'), ROSE = ramp('#ee86a6'), SKY = ramp('#8fc8f0'), LEAF = ramp('#8fd0a6'), EARTH = ramp('#a77f74');

class Art {
  constructor() { this.b = Array(N * N).fill(null); this.oy = 0; }
  dot(x, y, c) { y += this.oy; if (x >= 0 && y >= 0 && x < N && y < N) this.b[y * N + x] = c; return this; }
  dots(x, y, rows, key) { rows.forEach((r, j) => [...r].forEach((k, i) => key[k] && this.dot(x + i, y + j, key[k]))); return this; }
  ball(cx, cy, rx, ry, r, tone, keep) {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const dx = (x + .5 - cx) / rx, dy = (y + .5 - cy) / ry, d = dx * dx + dy * dy; if (d > 1 || (keep && !keep(x, y))) continue;
      const l = -dx * .42 - dy * .6 + Math.sqrt(1 - d) * .68; this.dot(x, y, r[tone ?? (l < -.06 ? 0 : l < .3 ? 1 : l < .79 ? 2 : l < .95 ? 3 : 4)]); } return this;
  }
  poly(p, r, tone) {
    const xs = p.map(a => a[0]), ys = p.map(a => a[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0 || 1, h = Math.max(...ys) - y0 || 1;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const a = x + .5, b = y + .5; let on = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > b) !== (p[j][1] > b) && a < (p[j][0] - p[i][0]) * (b - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) on = !on;
      if (on) { const s = (a - x0) / w * .45 + (b - y0) / h * .75; this.dot(x, y, r[tone ?? (s < .24 ? 3 : s < .74 ? 2 : s < 1.02 ? 1 : 0)]); } } return this;
  }
  both(p, r, tone, tone2) { return this.poly(p, r, tone).poly(p.map(([x, y]) => [N - x, y]), r, tone2 ?? tone); }
  box(x, y, w, h, r, tone) { return this.poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], r, tone); }
}
// 16 x 16, every AI shares this body
const BODY = ['....CCCC', '..CCCCCC', '.CCCCCCC', '.CCCCCCC', 'CCCCCCCC', 'CCCCCCCC', 'CCCCCCCC', 'CCCCCCCC', 'CCCCCCCC', '.CCCCCCC', '.CCCCCCC', '..CC....'];
const WEARS = {
  sonnet: (p, c) => { p(3, 2, 2, 2, c[0]); p(7, 1, 2, 3, c[0]); p(11, 2, 2, 2, c[0]); p(1, 6, 14, 2, '#ffffff'); p(15, 5, 1, 2, '#ffffff'); },
  haiku: (p, c) => { p(0, 12, 16, 2, c[2]); p(1, 14, 14, 1, c[2]); p(14, 11, 2, 2, c[2]); },
  opus: (p, c) => { p(7, 0, 3, 1, c[2]); p(6, 1, 4, 2, c[2]); p(5, 3, 6, 2, c[2]); p(4, 5, 8, 1, '#f2c66b'); p(1, 6, 14, 1, c[2]); },
  grok: (p) => { p(7, 2, 2, 2, '#9a93ab'); p(7, 0, 2, 2, '#ee86a6'); p(2, 8, 12, 5, INK); },
  chatgpt: (p, c) => { p(7, 1, 2, 4, '#ee86a6'); p(9, 1, 3, 2, '#ee86a6'); p(2, 9, 12, 3, c[2]); },
  gemini: (p, c) => { p(1, 2, 3, 4, c[0]); p(12, 2, 3, 4, c[0]); p(2, 3, 1, 2, '#ee86a6'); p(13, 3, 1, 2, '#ee86a6'); },
  deepseek: (p, c) => { p(0, 7, 16, 1, c[2]); for (const x of [3, 9]) { p(x, 5, 4, 4, c[2]); p(x + 1, 6, 2, 2, '#d9efff'); } },
};
function buddy(id, colour, f) {
  const g = Array(256).fill(null), c = [colour, mix(colour, '#ffffff', .38), mix(colour, '#4a3478', .42)], up = f === 2 ? -1 : 0, p = (x, y, w, h, v) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (y + j >= 0 && y + j < 16) g[(y + j) * 16 + x + i] = v; };
  BODY.forEach((r, y) => [...r, ...[...r].reverse()].forEach((k, x) => { if (k === 'C') g[(y + 4) * 16 + x] = c[0]; }));
  p(3, 6, 2, 1, c[1]); p(2, 7, 1, 2, c[1]); WEARS[id]?.(p, c); const eye = id === 'grok' ? '#ffe08a' : INK, y = id === 'deepseek' ? 10 : 9;
  for (const x of [4, 10]) f === 1 ? p(x, y + 1, 2, 1, eye) : p(x, y, 2, 3, eye); if (up) { const feet = g.slice(240); g.splice(0, 16); g.push(...feet); } return g;
}
const peep = (a, x, y, gap) => { for (const X of [x, x + gap]) a.dots(X - X % 2, y - y % 2, ['KK', 'KK', 'KK', 'KK'], { K: INK }); return a; };
const ring = (n, R, r, cx, cy) => Array.from({ length: n * 2 }, (_, i) => { const t = i / n * Math.PI - Math.PI / 2, q = i % 2 ? r : R; return [cx + Math.cos(t) * q, cy + Math.sin(t) * q]; });
const GAMES = {
  fox: (a, C) => peep(a.both([[3, 15], [3, 1], [14, 9]], C).both([[5, 11], [5, 5], [10, 9]], NIGHT, 1).poly([[2, 14], [8, 8], [24, 8], [30, 14], [28, 20], [16, 30], [4, 20]], C).both([[2, 15], [10, 18], [14, 24], [16, 30], [4, 21]], WHITE, 3, 2), 8, 15, 13).ball(16, 27.5, 2.4, 2, NIGHT),
  car: (a, C) => { a.box(4, 23, 6, 6, NIGHT).box(22, 23, 6, 6, NIGHT).poly([[9, 4], [23, 4], [27, 14], [5, 14]], C).poly([[10, 6], [22, 6], [25, 13], [7, 13]], NIGHT, 1).poly([[12, 6], [16, 6], [12, 13], [8, 13]], SKY, 1).poly([[5, 13], [27, 13], [31, 18], [31, 25], [1, 25], [1, 18]], C).poly([[7, 13], [25, 13], [22, 16], [10, 16]], C, 4).box(10, 20, 12, 4, NIGHT, 0).box(11, 21, 10, 1, STEEL, 1).box(1, 25, 30, 1, C, 0); for (const x of [6, 26]) a.ball(x, 19, 3.6, 2.4, GOLD, 3).ball(x, 19, 2, 1.4, WHITE, 4); return a.box(5, 29, 22, 1, ROSE, 3); },
  zombie: (a, C) => peep(a.ball(16, 18, 12, 12, C).poly([[4, 14], [6, 6], [12, 2], [22, 2], [27, 7], [28, 14], [24, 12], [20, 14], [16, 10], [12, 14], [8, 12]], NIGHT), 10, 16, 10).box(10, 24, 12, 4, NIGHT, 0).dots(12, 24, ['WW..WW', 'WW..WW'], { W: '#fff6e8' }),
  rocket: (a, C) => a.poly([[11, 22], [21, 22], [19, 28], [16, 32], [13, 28]], GOLD, 3).poly([[13, 22], [19, 22], [16, 28]], WHITE, 4).both([[11, 13], [4, 20], [4, 27], [12, 23]], C).poly([[16, 0], [21, 6], [23, 14], [21, 23], [11, 23], [9, 14], [11, 6]], WHITE).poly([[16, 0], [21, 6], [22, 8], [10, 8], [11, 6]], C).ball(16, 13.5, 3.8, 3.8, GOLD, 1).ball(16, 13.5, 2.8, 2.8, SKY).box(11, 20, 10, 2, C),
  ghost: (a, C) => peep(a.ball(16, 13, 10.5, 11, C).poly([[5.5, 13], [26.5, 13], [28, 27], [24, 30], [21, 26], [17, 30], [13, 26], [9, 30], [4, 26]], C, 2).poly([[22, 13], [26.5, 13], [28, 27], [24, 30], [22, 27]], C, 1).poly([[9, 6], [13, 4], [10, 11], [8, 13]], C, 4), 10, 12, 9).ball(16, 19, 1.8, 2, NIGHT, 0).dots(7, 17, ['RR'], { R: ROSE[2] }).dots(23, 17, ['RR'], { R: ROSE[2] }),
  cat: (a, C) => peep(a.both([[4, 14], [5, 1], [14, 7]], C).both([[6, 10], [7, 5], [11, 8]], ROSE).ball(16, 17.5, 13, 11.5, C).dots(13, 7, ['S.SS.S', 'S.SS.S', '..SS..'], { S: C[1] }).ball(12.8, 23, 4, 3, WHITE, 3).ball(19.2, 23, 4, 3, WHITE, 2), 8, 15, 13).dots(14, 20, ['RRRR', '.RR.', '.KK.', 'K..K'], { R: ROSE[2], K: INK }).dots(1, 20, ['WWW', '...', 'WWW'], { W: '#ffffff' }).dots(28, 20, ['WWW', '...', 'WWW'], { W: '#ffffff' }),
  squid: (a, C) => { for (const [x, y] of [[5, 25], [11, 28], [21, 28], [27, 25]]) a.ball(x, y, 3.4, 4, C).ball(x, y + 2, 1.4, 1.2, ROSE, 3); return peep(a.ball(16, 13.5, 12, 12.5, C).ball(9, 7, 2, 1.6, C, 4).poly([[8, 22], [24, 22], [22, 27], [10, 27]], C, 1), 9, 14, 11).dots(15, 20, ['KK'], { K: INK }).dots(7, 19, ['RR'], { R: ROSE[2] }).dots(23, 19, ['RR'], { R: ROSE[2] }); },
  tree: (a, C) => a.box(13, 25, 6, 6, EARTH).poly([[16, 12], [28, 27], [16, 25.5], [4, 27]], C).poly([[16, 7], [25, 20], [16, 18.5], [7, 20]], C).poly([[16, 1], [22, 12], [16, 11], [10, 12]], C).poly([[16, 1], [19, 6], [16, 5], [13, 8]], WHITE, 4).dots(10, 17, ['G'], { G: GOLD[3] }).dots(20, 16, ['R'], { R: ROSE[2] }).dots(22, 23, ['G'], { G: GOLD[3] }).dots(12, 23, ['R'], { R: ROSE[2] }),
  star: (a, C) => peep(a.poly(ring(5, 15.5, 7.6, 16, 17), C).poly([[16, 3], [18, 10], [14, 11]], C, 4), 10, 14, 9).dots(14, 19, ['K..K', '.KK.'], { K: INK }).dots(8, 18, ['RR'], { R: ROSE[2] }).dots(22, 18, ['RR'], { R: ROSE[2] }),
  skull: (a, C) => a.box(10, 20, 12, 9, WHITE).ball(16, 13.5, 12.5, 11.5, WHITE).ball(10.5, 15, 3.8, 4, NIGHT, 0).ball(21.5, 15, 3.8, 4, NIGHT, 0).ball(10.5, 15.5, 1.7, 1.7, C, 3).ball(21.5, 15.5, 1.7, 1.7, C, 3).poly([[16, 18], [18, 22], [14, 22]], NIGHT, 0).dots(12, 25, ['K..KK..K', 'K..KK..K', 'K..KK..K'], { K: WHITE[0] }),
  island: (a, C) => a.poly([[2, 16], [30, 16], [24, 24], [16, 32], [8, 24]], EARTH).ball(16, 16, 14.5, 4.6, C).box(14, 8, 4, 8, EARTH, 1).ball(16, 7, 8, 6.5, LEAF),
  castle: (a, C) => a.box(8, 14, 16, 16, STEEL).both([[2, 11], [10, 11], [10, 30], [2, 30]], STEEL, 3, 1).both([[0, 12], [6, 2], [12, 12]], C).dots(9, 12, ['SS.SS.SS.SS.SS', 'SS.SS.SS.SS.SS'], { S: STEEL[2] }).poly([[12, 30], [12, 22], [16, 18], [20, 22], [20, 30]], NIGHT, 0).poly([[14, 30], [14, 24], [16, 22], [18, 24], [18, 30]], GOLD).box(5, 16, 2, 4, GOLD, 3).box(25, 16, 2, 4, GOLD, 3).box(16, 3, 1, 10, EARTH, 0).poly([[17, 3], [23, 5], [17, 8]], ROSE),
  gem: (a, C) => a.poly([[8, 5], [24, 5], [31, 13], [16, 30], [1, 13]], C, 2).poly([[8, 5], [12, 13], [1, 13]], C, 3).poly([[8, 5], [16, 5], [12, 13]], C, 4).poly([[16, 5], [20, 13], [12, 13]], C, 3).poly([[16, 5], [24, 5], [20, 13]], C, 2).poly([[24, 5], [31, 13], [20, 13]], C, 1).poly([[1, 13], [12, 13], [16, 30]], C, 2).poly([[12, 13], [20, 13], [16, 30]], C, 3).poly([[20, 13], [31, 13], [16, 30]], C, 0).dots(26, 1, ['..W..', '..W..', 'WWWWW', '..W..', '..W..'], { W: '#ffffff' }),
  shield: (a, C) => a.poly([[16, 1], [29, 5], [28, 18], [16, 31], [4, 18], [3, 5]], GOLD).poly([[16, 4], [26, 7], [25, 17], [16, 27], [7, 17], [6, 7]], C, 1).poly([[16, 4], [16, 27], [7, 17], [6, 7]], C, 3).poly(ring(5, 7, 3, 16, 14.5), WHITE),
  heart: (a, C) => a.poly([[2, 14], [30, 14], [16, 30]], C, 1).ball(9.5, 11.5, 8, 8, C).ball(22.5, 11.5, 8, 8, C).poly([[4, 12], [28, 12], [26, 18], [16, 28], [6, 18]], C, 2).poly([[24, 12], [30, 12], [27, 19], [16, 30], [15, 27]], C, 1).ball(8, 9, 3, 2.4, C, 4),
  mushroom: (a, C) => peep(a.poly([[10, 18], [22, 18], [24, 28], [20, 31], [12, 31], [8, 28]], SKIN).ball(16, 13, 14.5, 12, C, undefined, (x, y) => y < 19).box(4, 18, 24, 2, C, 0).ball(10, 9, 3.6, 3.2, WHITE).ball(21, 7, 2.8, 2.4, WHITE).ball(24, 14.5, 2.6, 2.4, WHITE, 2).ball(15.5, 15, 2.4, 2, WHITE, 2), 11, 22, 7).dots(15, 27, ['KK'], { K: INK }),
};
const KIT = {
  elevenlabs: (a, C) => a.box(15, 24, 2, 5, STEEL).ball(16, 29.5, 7, 2, STEEL).both([[5, 13], [7, 13], [8, 20], [16, 24], [16, 26], [6, 21]], STEEL).ball(16, 12, 6.6, 11, C).box(9, 13, 14, 2, GOLD).dots(12, 4, ['K.K.K.K', '.K.K.K.', 'K.K.K.K', '.K.K.K.', 'K.K.K.K'], { K: C[1] }).dots(12, 4, ['WW', 'W.'], { W: '#ffffff' }),
  meshy: (a, C) => a.poly([[16, 1], [30, 8], [16, 15], [2, 8]], C, 3).poly([[2, 8], [16, 15], [16, 31], [2, 23]], C, 2).poly([[30, 8], [16, 15], [16, 31], [30, 23]], C, 1).poly([[16, 4], [24, 8], [16, 12], [8, 8]], C, 4).poly([[5, 13], [13, 17], [13, 25], [5, 21]], C, 3).poly([[27, 13], [19, 17], [19, 25], [27, 21]], C, 0),
  blender: (a, C) => a.ball(16, 18, 12, 12, C).ball(16, 18, 6, 6, STEEL).box(3, 6, 11, 4, C),
  supabase: (a) => a.both([[8, 5], [2, 5], [2, 12], [8, 17], [10, 15], [5, 11], [5, 8], [8, 8]], GOLD).poly([[7, 2], [25, 2], [24, 14], [19, 20], [13, 20], [8, 14]], GOLD).box(14, 19, 4, 6, GOLD, 1).poly([[9, 25], [23, 25], [25, 30], [7, 30]], NIGHT).poly(ring(5, 5, 2.2, 16, 10), WHITE),
};
export const SHAPES = Object.keys(GAMES), COLOURS = ['#f2a5bd', '#f3a883', '#ecd082', '#95d8bd', '#93c5f0', '#a3b3f3', '#bda6ee'];
const WORDS = [['fox', /fox|wolf|dog/], ['car', /\bcar|rac(e|ing)|drift|drive|street|road/], ['zombie', /zombie|undead|infect/], ['rocket', /space|rocket|alien|galax|planet|ship/], ['ghost', /ghost|haunt|horror|scar|spook/], ['cat', /\bcat|kitten/], ['squid', /ocean|sea\b|fish|water|swim|squid/], ['mushroom', /mushroom|fairy|goblin/], ['castle', /castle|king|queen|tower|dragon|knight/], ['island', /island|float|sky|craft/], ['tree', /forest|tree|farm|garden|jungle/], ['skull', /skull|pirate|dead|boss|kill|dungeon/], ['gem', /gem|mine|puzzle|crystal|jewel|match/], ['shield', /quest|rpg|war|battle|sword|hero|fight/], ['heart', /love|dat(e|ing)|heart|pet/], ['star', /star|moon|magic/]];
const HOME = { fox: '#f3a883', car: '#f2a5bd', zombie: '#95d8bd', tree: '#95d8bd', star: '#ecd082', island: '#95d8bd', squid: '#bda6ee', ghost: '#bda6ee' };
const hash = t => { let n = 2166136261; for (const c of String(t ?? '')) n = Math.imul(n ^ c.charCodeAt(0), 16777619); return n >>> 0; };
// No matching picture? The name itself grows a little monster, always the same one.
function monster(a, C, seed) {
  let s = hash(seed) || 1; const r = (lo, hi) => { s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9) >>> 0; return lo + s / 4294967296 * (hi - lo); }, pick = n => Math.floor(r(0, n));
  const w = r(9, 12.5), t = r(9.5, 12), cy = 17, top = pick(4), feet = pick(2); const trim = [ROSE, GOLD, SKY, LEAF][pick(4)];
  if (top === 0) a.both([[7, 11], [3, 1], [13, 7]], C); if (top === 1) a.both([[8, 9], [4, 2], [9, 1], [13, 7]], trim); if (top === 2) a.box(15, 2, 2, 6, C, 1).ball(16, 3, 3, 3, trim); if (top === 3) a.both([[16, 9], [13, 1], [10, 6], [7, 3], [7, 12]], trim);
  if (feet) a.ball(10, 28, 4, 2.6, C).ball(22, 28, 4, 2.6, C); else a.both([[8, 22], [14, 24], [12, 31], [8, 30]], C); a.ball(16 - w, 19, 2.6, 4, C).ball(16 + w, 19, 2.6, 4, C).ball(16, cy, w, t, C).ball(16, 23, w * .58, 5, C, 3);
  if (pick(4) === 0) a.ball(16, 15, 4.6, 4.6, WHITE, 3).ball(16, 15.5, 2.6, 2.8, NIGHT, 0).dots(15, 13, ['W'], { W: '#ffffff' }); else { const g = 8 + pick(4); peep(a, Math.round(14.5 - g / 2), 13, g); }
  return a.dots(14, 20, pick(2) ? ['KKKK', '.WW.'] : ['K..K', '.KK.'], { K: INK, W: '#ffffff' });
}
function plain(a) { // keep the commonest colour of each 2 x 2 block
  return Array.from({ length: 256 }, (_, i) => { const x = i % 16 * 2, y = Math.floor(i / 16) * 2, v = [0, 1, N, N + 1].map(o => a.b[y * N + x + o]), full = v.filter(Boolean); if (full.length < 2) return null; const dark = full.filter(c => c === INK); return dark.length > 1 ? INK : full.sort((m, n) => v.filter(c => c === n).length - v.filter(c => c === m).length)[0]; });
}
function sheet(frames, size) {
  const box = document.createElement('span'), c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 16 * frames.length; c.height = 16; box.className = 'px'; box.ariaHidden = 'true'; box.style.setProperty('--s', size + 'px'); box.style.setProperty('--n', frames.length);
  frames.forEach((g, k) => g.forEach((v, i) => { if (v) { x.fillStyle = v; x.fillRect(k * 16 + i % 16, Math.floor(i / 16), 1, 1); } })); box.append(c); return box;
}
export const aiFace = (id, colour, size = 32) => { id = String(id || 'ai'); colour = colour || '#c9c4d6'; const b = sheet([0, 1, 2].map(f => buddy(id, colour, f)), size); b.classList.add('alive'); b.style.setProperty('--wait', -(hash(id) % 40) / 10 + 's'); return b; };
export const guess = name => { const t = name.toLowerCase(), hit = WORDS.find(([, re]) => re.test(t))?.[0]; return { shape: hit || 'x' + t.replace(/[^a-z0-9]/g, '').slice(0, 24), colour: HOME[hit] || COLOURS[hash(t) % COLOURS.length] }; };
export const gameFace = (game, size = 32) => { const f = game.face || guess(game.name + ' ' + (game.slug || '').replace(/-/g, ' ')), a = new Art(), C = ramp(f.colour); return sheet([plain(GAMES[f.shape] ? GAMES[f.shape](a, C) : monster(a, C, f.shape))], size); };
export const kitFace = (id, colour, size = 64) => sheet([plain(KIT[id](new Art(), ramp(colour)))], size);
