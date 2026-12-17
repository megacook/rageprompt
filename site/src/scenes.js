/* Rage Prompt homepage animations. Mounts on [data-anim="<name>"]. No dependencies. */
(function () {
'use strict';
var doc = document, RM = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
var PI = Math.PI, TAU = PI * 2, S = {};
/* Example teams: a different company leads each time, so no one company is set up as the leader. */
var TEAMS = [['Fable 5.2', 'GPT-6.3 Astra', 'Gemini 3.1 Pro'], ['GPT-6.3 Astra', 'Gemini 3.1 Pro', 'Fable 5.2'], ['Gemini 3.1 Pro', 'Fable 5.2', 'GPT-6.3 Astra'], ['Grok 4.7', 'DeepSeek V4 Pro', 'GPT-6.3 Astra'], ['DeepSeek V4 Pro', 'Grok Build', 'Gemini 3.1 Pro']];
var TI = Math.floor(Math.random() * TEAMS.length);
function teamLine() { var e = doc.querySelector('#hero .team'), m = TEAMS[TI]; if (e) e.textContent = 'In this example, ' + m[0] + ' leads the project, ' + m[1] + ' writes the code and ' + m[2] + ' tests it.'; }
function nextTeam() { TI = (TI + 1) % TEAMS.length; teamLine(); }
teamLine();
function cl(x, a, b) { return x < a ? a : x > b ? b : x; }
function seg(t, a, b) { return cl((t - a) / (b - a), 0, 1); }
function eo(x) { return 1 - Math.pow(1 - x, 3); }
function eio(x) { return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
function lerp(a, b, k) { return a + (b - a) * k; }
function hsh(n) { var v = Math.sin(n * 127.1 + 3.7) * 43758.5453; return v - Math.floor(v); }
function rng(s) { return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function mix(a, b, k) { return 'rgb(' + Math.round(lerp(a[0], b[0], k)) + ',' + Math.round(lerp(a[1], b[1], k)) + ',' + Math.round(lerp(a[2], b[2], k)) + ')'; }
function h(spec, par, text) {
  var p = spec.split('.'), e = doc.createElement(p[0] || 'div');
  if (p.length > 1) e.className = p.slice(1).join(' ');
  if (text != null) e.textContent = text;
  if (par) par.appendChild(e);
  return e;
}
function on(e, c, v) { v = !!v; var k = '$' + c; if (e[k] !== v) { e[k] = v; e.classList.toggle(c, v); } }
function tx(e, s) { if (e.$t !== s) { e.$t = s; e.textContent = s; } }
function css(e, p, v) { var k = '$s' + p; if (e[k] !== v) { e[k] = v; e.style[p] = v; } }
function typer(s, cps) {
  var a = [], t = 0, i;
  for (i = 0; i < s.length; i++) { t += (.7 + .6 * hsh(i * 3.1)) / cps; if (/[.,]/.test(s[i - 1] || '')) t += .2; a.push(t); }
  return { d: t, n: function (el) { var n = 0; while (n < a.length && a[n] <= el) n++; return n; } };
}
var CHECK = '<svg class="ck" viewBox="0 0 16 16"><path d="M3.5 8.6l3 3 6-7"/></svg>';
var ARROW = '<svg viewBox="0 0 16 16"><path d="M2.2 1.6l11.2 4.7-4.9 1.6-1.7 4.9z"/></svg>';
var SEND = '<svg viewBox="0 0 16 16"><path d="M8 12.5v-9M4.2 7.2L8 3.4l3.8 3.8"/></svg>';
var MIC = '<svg viewBox="0 0 16 16"><rect x="6" y="2" width="4" height="7.4" rx="2"/><path d="M3.8 7.6a4.2 4.2 0 0 0 8.4 0M8 11.8v2.2"/></svg>';

function canvas(par, mult) {
  var c = h('canvas', par), o = { el: c, ctx: c.getContext('2d'), w: 0, h: 0 };
  o.fit = function () {
    var w = c.clientWidth, q = c.clientHeight, d = Math.min((window.devicePixelRatio || 1) * (mult || 1), 3);
    if (!w || !q) return;
    if (o.w !== w || o.h !== q || o.d !== d) { o.w = w; o.h = q; o.d = d; c.width = Math.round(w * d); c.height = Math.round(q * d); }
  };
  o.begin = function () { o.ctx.setTransform(o.d, 0, 0, o.d, 0, 0); return o.w > 0; };
  return o;
}
function rr(x, a, b, w, q, r) {
  r = Math.min(r, w / 2, q / 2); x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + q, r); x.arcTo(a + w, b + q, a, b + q, r);
  x.arcTo(a, b + q, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath();
}
/* a named cursor. keys: [t, x%, y%] inside the rect `sp` (stage px); clicks: [t, duration] */
function Cursor(api, name, cls, keys, clicks, sp) {
  var e = h('div.cur.' + cls, api.stage); e.innerHTML = ARROW + (name ? '<span>' + name + '</span>' : '');
  sp = sp || api.box;
  return function (t) {
    var n = keys.length, vis = t >= keys[0][0] && t <= keys[n - 1][0] && sp.w > 0, i = 0, d = false, a, b, k, x, y, dx, dy, bend;
    on(e, 'on', vis);
    if (!vis && t > keys[0][0]) return;
    while (i < n - 2 && t >= keys[i + 1][0]) i++;
    a = keys[i]; b = keys[i + 1]; k = eio(seg(t, a[0], b[0]));
    dx = (b[1] - a[1]) * sp.w / 100; dy = (b[2] - a[2]) * sp.h / 100; bend = Math.sin(k * PI) * .13;
    x = sp.x + a[1] * sp.w / 100 + dx * k - dy * bend; y = sp.y + a[2] * sp.h / 100 + dy * k + dx * bend;
    e.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
    for (i = 0; clicks && i < clicks.length; i++) if (t >= clicks[i][0] && t < clicks[i][0] + clicks[i][1]) d = true;
    on(e, 'dn', d);
  };
}
function camAt(keys, t) {
  var i = 0, n = keys.length, a, b, k;
  while (i < n - 2 && t >= keys[i + 1][0]) i++;
  a = keys[i]; b = keys[i + 1]; k = eio(seg(t, a[0], b[0]));
  return [lerp(a[1], b[1], k), lerp(a[2], b[2], k), lerp(a[3], b[3], k)];
}

/* ================= hero: the racing game ================= */
var FAR = [], NEAR = [], STARS = [], RAIN = [];
(function () {
  var R = rng(11), x = -.14, w, q, i, j, cols, rows, win;
  while (x < 1.14) { w = .022 + R() * .04; FAR.push([x, w, .07 + R() * .17]); x += w + R() * .01; }
  x = -.16;
  while (x < 1.16) {
    w = .045 + R() * .06; q = .035 + R() * .12; win = []; cols = Math.max(2, Math.round(w / .013)); rows = Math.max(2, Math.round(q / .017));
    for (i = 0; i < cols; i++) for (j = 0; j < rows; j++) if (R() < .3) win.push([i, j, R()]);
    NEAR.push({ x: x, w: w, h: q, win: win, cols: cols, rows: rows, sign: R() < .45 ? Math.floor(R() * 4) : -1 }); x += w + R() * .025;
  }
  for (i = 0; i < 70; i++) STARS.push([R(), R(), R()]);
  for (i = 0; i < 99; i++) RAIN.push([R(), R(), R()]);
})();
var NC = ['#ff5fa8', '#5fd0ff', '#b08cff', '#6ff0c2'];

function race(c, t, ff, out) {
  if (!c.begin()) return;
  var x = c.ctx, W = c.w, H = c.h, u = W / 100, i, k, z, s, a, b;
  var sky = eo(seg(t, 5.8, 7.1)), road = eio(seg(t, 7.6, 8.7)), car = eo(seg(t, 8.3, 9)), traf = seg(t, 9.6, 10.3),
    neon = eio(seg(t, 11.8, 13.5)), hud = seg(t, 14.1, 14.7);
  var g = t < 7.8 ? 0 : t < 9.6 ? (t - 7.8) * (t - 7.8) / 3.6 : .9 + (t - 9.6), V = 14, D = g * V;
  var Lb = 84, BZ = [26, 54, 82], BL = [-1, 1, 0];
  function lane(i) { return BL[i % 3] * .62; }
  function arr(i) { return (BZ[i % 3] + Math.floor(i / 3) * Lb) / V; }
  function P(gg) {
    var m = gg * V - .3 * V, n = Math.floor(m / Lb), r = m - n * Lb, j = 0, i;
    while (j < 3 && BZ[j] < r) j++;
    i = Math.max(0, n * 3 + j);
    return lerp(i ? lane(i - 1) : 0, lane(i), eio(cl((gg - (i ? arr(i - 1) + .3 : .9)) / .6, 0, 1)));
  }
  var pl = P(g), tilt = (pl - P(g - .06)) / .06, cam = pl * .5, vx = W / 2 - tilt * W * .012;
  var hy = H * .46, by = H * .9, RW = W * .5, K = .5;
  function sc(z) { return 1 / (1 + z * K); }
  function quad(Xa, Xb, z1, z2) {
    var s1 = sc(z1), s2 = sc(z2), y1 = hy + (by - hy) * s1, y2 = hy + (by - hy) * s2;
    x.moveTo(vx + (Xa - cam) * RW * s1, y1); x.lineTo(vx + (Xb - cam) * RW * s1, y1);
    x.lineTo(vx + (Xb - cam) * RW * s2, y2); x.lineTo(vx + (Xa - cam) * RW * s2, y2); x.closePath();
  }
  function grid(al) {
    x.fillStyle = 'rgba(255,255,255,' + .07 * al + ')';
    var st = W / 22, gx, gy;
    for (gx = st / 2; gx < W; gx += st) for (gy = st / 2; gy < H; gy += st) x.fillRect(gx - .6, gy - .6, 1.2, 1.2);
  }
  x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
  x.fillStyle = '#0c0d0f'; x.fillRect(0, 0, W, H);
  if (sky < 1) grid(1 - sky);
  if (sky > 0) {
    /* sky */
    x.globalAlpha = sky;
    var gr = x.createLinearGradient(0, 0, 0, hy);
    gr.addColorStop(0, '#04050c'); gr.addColorStop(.55, mix([13, 16, 40], [16, 13, 46], neon)); gr.addColorStop(1, mix([27, 32, 62], [64, 30, 84], neon));
    x.fillStyle = gr; x.fillRect(0, 0, W, hy + 1);
    for (i = 0; i < 70; i++) {
      a = STARS[i]; x.fillStyle = 'rgba(220,228,255,' + (.18 + .3 * a[2]) * (.7 + .3 * Math.sin(t * 1.3 + i)) * (1 - neon * .5) + ')';
      x.fillRect(a[0] * W, a[1] * hy * .8, a[2] > .8 ? 1.4 : 1, a[2] > .8 ? 1.4 : 1);
    }
    x.globalCompositeOperation = 'lighter';
    gr = x.createRadialGradient(W * .3, hy, 0, W * .3, hy, W * .45);
    gr.addColorStop(0, 'rgba(255,80,170,' + (.06 + .3 * neon) + ')'); gr.addColorStop(1, 'rgba(255,80,170,0)');
    x.fillStyle = gr; x.fillRect(0, 0, W, hy);
    gr = x.createRadialGradient(W * .74, hy, 0, W * .74, hy, W * .4);
    gr.addColorStop(0, 'rgba(70,150,255,' + (.05 + .26 * neon) + ')'); gr.addColorStop(1, 'rgba(70,150,255,0)');
    x.fillStyle = gr; x.fillRect(0, 0, W, hy);
    x.globalCompositeOperation = 'source-over';
    /* skyline, two layers */
    var rise = (1 - sky) * H * .1, sf = vx - W / 2, bx, bw, bh;
    x.fillStyle = mix([20, 24, 48], [38, 26, 66], neon);
    for (i = 0; i < FAR.length; i++) { a = FAR[i]; x.fillRect(a[0] * W + sf * 1.2, hy - a[2] * H + rise * 1.6, a[1] * W + .5, a[2] * H + 2); }
    for (i = 0; i < NEAR.length; i++) {
      a = NEAR[i]; bx = a.x * W + sf * 2.4; bw = a.w * W; bh = a.h * H;
      x.fillStyle = '#07080f'; x.fillRect(bx, hy - bh + rise, bw + .5, bh + 2);
      var cw = bw / a.cols, ch = bh / a.rows;
      for (k = 0; k < a.win.length; k++) {
        b = a.win[k];
        x.fillStyle = b[2] < .6 ? 'rgba(255,214,150,' + (.2 + .5 * neon) * (.5 + b[2]) + ')' : b[2] < .8 ? 'rgba(255,110,180,' + (.15 + .7 * neon) + ')' : 'rgba(110,200,255,' + (.15 + .7 * neon) + ')';
        x.fillRect(bx + (b[0] + .28) * cw, hy - bh + rise + (b[1] + .3) * ch, cw * .44, ch * .4);
      }
      if (a.sign >= 0 && neon > 0) {
        x.globalAlpha = sky * neon; x.fillStyle = NC[a.sign];
        x.globalAlpha = sky * neon * .22; x.fillRect(bx + bw * .5 - u * .7, hy - bh - u * 3.4, u * 1.4, u * 3.6);
        x.globalAlpha = sky * neon; x.fillRect(bx + bw * .5 - u * .18, hy - bh - u * 3, u * .36, u * 2.8);
        x.globalAlpha = sky;
      }
    }
    x.fillStyle = '#06070b'; x.fillRect(0, hy, W, H - hy);
    x.globalAlpha = 1;
  }
  if (road > 0) {
    x.save(); x.beginPath(); x.rect(0, hy, W, (H - hy) * road + 1); x.clip();
    gr = x.createLinearGradient(0, hy, 0, H); gr.addColorStop(0, '#1a1b24'); gr.addColorStop(1, '#0d0e13');
    x.fillStyle = gr; x.beginPath(); quad(-1, 1, -1.4, 500); x.fill();
    if (neon > 0) { /* wet sheen and reflected skyline */
      x.globalCompositeOperation = 'lighter';
      gr = x.createLinearGradient(0, hy, 0, hy + (H - hy) * .7);
      gr.addColorStop(0, 'rgba(210,90,200,' + .32 * neon + ')'); gr.addColorStop(1, 'rgba(60,60,160,0)');
      x.fillStyle = gr; x.beginPath(); quad(-1, 1, -1.4, 500); x.fill();
      for (i = 0; i < NEAR.length; i++) {
        a = NEAR[i]; if (a.sign < 0) continue;
        bx = a.x * W + (vx - W / 2) * 2.4 + a.w * W * .5;
        gr = x.createLinearGradient(0, hy, 0, hy + (H - hy) * .55); gr.addColorStop(0, NC[a.sign]); gr.addColorStop(1, 'rgba(0,0,0,0)');
        x.globalAlpha = .11 * neon * (.7 + .3 * Math.sin(t * 5 + i)); x.fillStyle = gr; x.fillRect(bx - u * 1.3, hy, u * 2.6, (H - hy) * .5);
      }
      x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
    }
    /* edges */
    for (i = -1; i <= 1; i += 2) {
      var ec = i < 0 ? '255,95,168' : '95,208,255';
      if (neon > 0) { x.fillStyle = 'rgba(' + ec + ',' + .16 * neon + ')'; x.beginPath(); quad(i * .95 - .09, i * .95 + .09, -1.4, 500); x.fill(); }
      x.fillStyle = neon > 0 ? mix([120, 122, 130], i < 0 ? [255, 130, 190] : [130, 220, 255], neon) : '#787a82';
      x.beginPath(); quad(i * .95 - .014, i * .95 + .014, -1.4, 500); x.fill();
    }
    /* lane dashes */
    x.fillStyle = 'rgba(236,238,245,' + (.5 + .25 * neon) + ')'; x.beginPath();
    for (z = -(D % 3) - 3; z < 70; z += 3) { a = Math.max(z, -1.4); b = z + 1.15; if (b > a) { quad(-.322, -.298, a, b); quad(.298, .322, a, b); } }
    x.fill();
    /* delineators */
    for (z = -(D % 4); z < 60; z += 4) {
      if (z < 1.2) continue; s = sc(z); k = RW * s * .016;
      x.fillStyle = 'rgba(255,225,170,' + cl(1.3 - z / 45, 0, .8) + ')';
      x.fillRect(vx + (-1.07 - cam) * RW * s - k, hy + (by - hy) * s - k * 2.4, k * 2, k * 2.4);
      x.fillRect(vx + (1.07 - cam) * RW * s - k, hy + (by - hy) * s - k * 2.4, k * 2, k * 2.4);
    }
    x.restore();
  }
  /* roadside neon signs */
  if (neon > 0) {
    x.lineJoin = 'round';
    for (z = 50 - (D % 10); z > -1.2; z -= 10) {
      var id = Math.round((D + z) / 10), side = id % 2 ? 1 : -1, col = NC[id % 4], al = neon * cl(1.6 - z / 32, 0, 1);
      s = sc(z); var gx2 = vx + (side * 1.42 - cam) * RW * s, gy2 = hy + (by - hy) * s, sh = RW * s * 1.25, sw = RW * s * .2;
      x.strokeStyle = 'rgba(190,195,215,' + .22 * al + ')'; x.lineWidth = Math.max(.6, RW * s * .02);
      x.beginPath(); x.moveTo(gx2, gy2); x.lineTo(gx2, gy2 - sh); x.stroke();
      x.strokeStyle = col; x.beginPath(); x.rect(gx2 - sw, gy2 - sh, sw * 2, sh * .55);
      x.moveTo(gx2 - sw * .5, gy2 - sh * .82); x.lineTo(gx2 + sw * .5, gy2 - sh * .82); x.moveTo(gx2 - sw * .5, gy2 - sh * .64); x.lineTo(gx2 + sw * .5, gy2 - sh * .64);
      k = Math.max(.8, RW * s * .022);
      x.globalAlpha = al * .12; x.lineWidth = k * 7; x.stroke(); x.globalAlpha = al * .3; x.lineWidth = k * 3; x.stroke(); x.globalAlpha = al; x.lineWidth = k; x.stroke();
      x.globalCompositeOperation = 'lighter'; gr = x.createLinearGradient(0, gy2, 0, gy2 + sh * .8); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
      x.globalAlpha = al * .13; x.fillStyle = gr; x.fillRect(gx2 - sw, gy2, sw * 2, sh * .8);
      x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
    }
  }
  function carDraw(cx, cy, w, light, body, rot, al, split) {
    if (neon > 0) {
      x.globalCompositeOperation = 'lighter'; var rg = x.createLinearGradient(0, cy, 0, cy + w * .95); rg.addColorStop(0, light); rg.addColorStop(1, 'rgba(0,0,0,0)');
      x.globalAlpha = al * neon * .3; x.fillStyle = rg; x.fillRect(cx - w * .42, cy, w * .84, w * .95); x.globalCompositeOperation = 'source-over';
    }
    x.save(); x.translate(cx, cy); x.rotate(rot); x.globalAlpha = al;
    x.fillStyle = 'rgba(0,0,0,.6)'; x.beginPath(); x.ellipse(0, 0, w * .6, w * .08, 0, 0, TAU); x.fill();
    x.fillStyle = '#040406'; rr(x, -w * .5, -w * .17, w * .17, w * .17, w * .03); x.fill(); rr(x, w * .33, -w * .17, w * .17, w * .17, w * .03); x.fill();
    x.fillStyle = body[1]; x.beginPath(); x.moveTo(-w * .41, -w * .38); x.lineTo(-w * .31, -w * .63); x.lineTo(w * .31, -w * .63); x.lineTo(w * .41, -w * .38); x.closePath(); x.fill();
    var wg = x.createLinearGradient(0, -w * .6, 0, -w * .4); wg.addColorStop(0, '#39486b'); wg.addColorStop(1, '#0e1220');
    x.fillStyle = wg; x.beginPath(); x.moveTo(-w * .34, -w * .41); x.lineTo(-w * .27, -w * .59); x.lineTo(w * .27, -w * .59); x.lineTo(w * .34, -w * .41); x.closePath(); x.fill();
    x.fillStyle = body[0]; rr(x, -w / 2, -w * .42, w, w * .35, w * .07); x.fill();
    x.fillStyle = 'rgba(255,255,255,.13)'; x.fillRect(-w * .44, -w * .42, w * .88, Math.max(.6, w * .012));
    x.fillStyle = 'rgba(0,0,0,.5)'; rr(x, -w * .32, -w * .2, w * .64, w * .1, w * .02); x.fill();
    if (neon > 0) { x.shadowColor = light; x.shadowBlur = w * .3 * neon * c.d; }
    x.fillStyle = light;
    if (split) { rr(x, -w * .44, -w * .345, w * .26, w * .07, w * .03); x.fill(); rr(x, w * .18, -w * .345, w * .26, w * .07, w * .03); x.fill(); }
    else { rr(x, -w * .44, -w * .34, w * .88, w * .055, w * .027); x.fill(); x.fill(); }
    x.restore();
  }
  /* headlights */
  if (car > 0 && road > 0) {
    x.globalCompositeOperation = 'lighter'; gr = x.createLinearGradient(0, by, 0, hy + (by - hy) * sc(9));
    gr.addColorStop(0, 'rgba(255,238,200,0)'); gr.addColorStop(.25, 'rgba(255,238,200,' + .1 * car + ')'); gr.addColorStop(1, 'rgba(255,238,200,0)');
    x.fillStyle = gr; x.beginPath(); quad(pl - .26, pl + .26, .1, 9); x.fill(); x.beginPath(); quad(pl - .4, pl + .4, .1, 9); x.fill(); x.globalCompositeOperation = 'source-over';
  }
  /* boosts and traffic, far to near */
  var items = [], n0, ga;
  if (traf > 0) {
    n0 = Math.floor((g - 1) * V / Lb) * 3;
    for (i = Math.max(0, n0); i < n0 + 9; i++) { z = (arr(i) - g) * V; if (z > -.2 && z < 60) items.push([z, 0, lane(i)]); }
    for (i = 0; i < 12; i++) { ga = arr(i) + 1.15; z = (ga - g) * 7; if (ga > 2.5 && z > -1.25 && z < 60) items.push([z, 1, lane(i), i]); }
    items.sort(function (p, q) { return q[0] - p[0]; });
  }
  function drawItem(it) {
    var z = it[0], s = sc(z), ix = vx + (it[2] - cam) * RW * s, iy = hy + (by - hy) * s, al = traf * cl(1.5 - z / 36, 0, 1) * (it[1] ? 1 : cl(z / .9 + .15, 0, 1)), w;
    if (it[1]) carDraw(ix, iy, RW * s * .32, it[3] % 2 ? '#ff6a4a' : '#ff4b5f', it[3] % 2 ? ['#262430', '#15141c'] : ['#1d2630', '#11161d'], 0, al, 1);
    else {
      w = RW * s * .1; var cy2 = iy - RW * s * (.26 + .03 * Math.sin(t * 4 + it[2] * 5));
      x.globalCompositeOperation = 'lighter'; x.globalAlpha = al * (.3 + .4 * neon); x.fillStyle = 'rgba(111,240,194,.5)';
      x.beginPath(); x.ellipse(ix, iy, w * 1.3, w * .28, 0, 0, TAU); x.fill(); x.globalCompositeOperation = 'source-over';
      x.strokeStyle = '#7df3c9'; x.lineCap = 'round'; x.lineJoin = 'round'; x.beginPath();
      x.moveTo(ix - w, cy2 + w * .1); x.lineTo(ix, cy2 - w * .7); x.lineTo(ix + w, cy2 + w * .1);
      x.moveTo(ix - w, cy2 + w * .9); x.lineTo(ix, cy2 + w * .1); x.lineTo(ix + w, cy2 + w * .9);
      k = Math.max(1, w * .26);
      if (neon > 0) { x.globalAlpha = al * neon * .1; x.lineWidth = k * 3.4; x.stroke(); x.globalAlpha = al * neon * .22; x.lineWidth = k * 2; x.stroke(); }
      x.globalAlpha = al; x.lineWidth = k; x.stroke(); x.globalAlpha = 1;
    }
  }
  for (i = 0; i < items.length; i++) if (items[i][0] >= 0) drawItem(items[i]);
  /* player */
  var pw = RW * .3, pxs = vx + (pl - cam) * RW, got = 0, last = -9;
  if (car > 0) {
    if (neon > 0) { x.globalCompositeOperation = 'lighter'; x.globalAlpha = neon * .5; gr = x.createRadialGradient(pxs, by, 0, pxs, by, pw * .9); gr.addColorStop(0, 'rgba(90,200,255,.5)'); gr.addColorStop(1, 'rgba(90,200,255,0)'); x.fillStyle = gr; x.fillRect(pxs - pw, by - pw * .3, pw * 2, pw * .6); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; }
    carDraw(pxs, by + (1 - car) * H * .05, pw, '#ff4f8f', ['#2a2e3c', '#171a24'], cl(tilt * .035, -.07, .07), car, 0);
  }
  c.car = [pxs - pw * .62, by - pw * .76, pw * 1.24, pw * .9];
  for (i = 0; i < items.length; i++) if (items[i][0] < 0) drawItem(items[i]);
  if (traf > 0) for (i = 0; i < 12 && arr(i) <= g; i++) { got++; last = arr(i); }
  k = g - last;
  if (got && k < .55) { /* pickup flash */
    x.globalCompositeOperation = 'lighter'; x.strokeStyle = 'rgba(125,243,201,' + (1 - k / .55) * .55 + ')'; x.lineWidth = u * .35;
    x.beginPath(); x.ellipse(pxs, by, pw * (.55 + k * .7), pw * (.1 + k * .16), 0, 0, TAU); x.stroke(); x.globalCompositeOperation = 'source-over';
  }
  /* rain */
  if (neon > 0) {
    x.lineCap = 'round';
    for (b = 0; b < 3; b++) {
      x.beginPath();
      for (i = b; i < 99; i += 3) {
        a = RAIN[i]; var yy = ((a[1] + t * (1.5 + a[2] * .8 + b * .35)) % 1.25) * H - .12 * H, len = H * (.05 + .04 * b), xx = (a[0] * 1.35 - .05) * W - yy * .2;
        x.moveTo(xx, yy); x.lineTo(xx + len * .2, yy - len);
      }
      x.strokeStyle = 'rgba(190,212,255,' + (.09 + .07 * b) * neon + ')'; x.lineWidth = Math.max(.6, u * .1) * (1 + b * .45); x.stroke();
    }
    if (road > 0) for (i = 0; i < 14; i++) {
      var ph = (hsh(i) + t * 1.8) % 1, sd = i * 7 + Math.floor(hsh(i) + t * 1.8) * 13; z = hsh(sd) * 9; s = sc(z);
      x.strokeStyle = 'rgba(200,220,255,' + (1 - ph) * .3 * neon + ')'; x.lineWidth = .8; x.beginPath();
      x.ellipse(vx + ((hsh(sd + 1) * 2 - 1) - cam) * RW * s, hy + (by - hy) * s, RW * s * .05 * ph, RW * s * .014 * ph, 0, 0, TAU); x.stroke();
    }
  }
  /* vignette */
  if (sky > 0) {
    gr = x.createRadialGradient(W / 2, H * .5, H * .35, W / 2, H * .5, W * .75); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,' + .5 * sky + ')');
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
  }
  /* hud and title */
  if (hud > 0) {
    x.globalAlpha = hud; x.textBaseline = 'middle';
    x.font = '600 ' + u * 1.7 + 'px ' + ff; x.fillStyle = 'rgba(236,236,234,.6)'; x.textAlign = 'left'; x.fillText('BOOST', u * 3.2, u * 4.2);
    rr(x, u * 10.6, u * 3.6, u * 17, u * 1.2, u * .6); x.fillStyle = 'rgba(255,255,255,.14)'; x.fill();
    rr(x, u * 10.6, u * 3.6, u * 17 * (got ? .3 + .7 * Math.exp(-k * .55) : .3), u * 1.2, u * .6); x.fillStyle = '#7df3c9'; x.fill();
    x.textAlign = 'right'; x.fillStyle = 'rgba(236,236,234,.6)'; x.fillText('SCORE', W - u * 14.5, u * 4.2);
    x.font = '600 ' + u * 2.5 + 'px ' + ff; x.fillStyle = '#fff';
    x.fillText(('00000' + (Math.floor(g * 118) + got * 250)).slice(-5), W - u * 3.2, u * 4.3);
    k = hud * (1 - seg(t, 16.6, 17.3));
    if (k > 0) {
      x.globalAlpha = k; x.textAlign = 'center'; x.save(); x.translate(W / 2, H * .25); s = 1 + (1 - eo(hud)) * .18; x.scale(s, s);
      x.font = 'italic 700 ' + W * .1 + 'px ' + ff; if ('letterSpacing' in x) x.letterSpacing = W * .006 + 'px';
      x.shadowColor = '#ff3d9a'; x.shadowBlur = W * .035 * c.d; x.fillStyle = '#ffe9f4'; x.fillText('WET NEON', 0, 0); x.fillText('WET NEON', 0, 0);
      x.shadowBlur = 0; if ('letterSpacing' in x) x.letterSpacing = '0px'; x.restore();
    }
    x.globalAlpha = 1;
  }
  if (out > 0) { x.globalAlpha = out; x.fillStyle = '#0c0d0f'; x.fillRect(0, 0, W, H); x.globalAlpha = 1; grid(out); }
}

S.build = function (st, api) {
  var MSG = 'a neon racing game in the rain. dodge the traffic, grab the boosts', T = 20;
  var LN = [['Lead', 'l', 'Plan: three lanes, rain, headlights, a boost meter', 4.8], ['Builder', 's', 'Painting the world', 5.6], ['Builder', 's', 'Adding the player', 7.5],
    ['Builder', 's', 'Adding danger and goals', 9.5], ['Artist', 'p', 'Neon signs and wet reflections', 11.4], ['Tester', 'm', 'Played it through and it works', 15.2]];
  var ROLE = { Lead: 0, Builder: 1, Artist: 1, Tester: 2 }, lastT = 0;
  var win = h('div.w', st), bar = h('div.bar', win); h('i', bar); h('i', bar); h('i', bar);
  var tt = h('span.tt', bar, 'New game'), bd = h('div.bd', win), chat = h('div.chat', bd), msgs = h('div.msgs', chat), inn = h('div.in', msgs);
  var bub = h('div.bub.pop', inn, MSG), rows = LN.map(function (l) { var r = h('div.ln', inn); h('span.who.c-' + l[1], r, l[0]); h('span.tx', r, l[2]); return r; });
  var rec = h('div.rec', inn); rec.innerHTML = CHECK + '<span>Passed 6 of 6 tests · saved · 4 min</span>';
  var comp = h('div.comp', chat), ph = h('span.ph', comp, 'Describe your game in your own words.'), ty = h('span.ty', comp), car = h('b.car', comp), snd = h('span.snd', comp); snd.innerHTML = SEND;
  var pv = h('div.pv', bd), tabs = h('div.tabs', pv), tPlay = h('span.tab.on', tabs, 'Play'); h('span.tab', tabs, 'Versions'); h('span.tab', tabs, 'Cover');
  var cvw = h('div.cvw', pv), cv = canvas(cvw, 1.3), sel = h('div.selb', cvw), selTag = h('b', sel); h('i', sel); h('i', sel); h('i', sel); h('i', sel);
  var pop = h('div.swp.pop', cvw); h('span', pop, 'Sky'); var sw = ['#3a4252', '#ff5fa8', '#5fd0ff', '#b08cff'].map(function (c) { var e = h('i', pop); e.style.background = c; return e; });
  var cap = h('div.cap', cvw), capW = h('span.who', cap), capT = h('span', cap);
  var tp = typer(MSG, 30), sSend = { x: 0, y: 0, w: 0, h: 0 }, sLine = { w: 0 }, sCv = { w: 0 }, sSw = { w: 0 }, sTab = { w: 0 }, bots = [], mh = 0;
  var cur = [
    Cursor(api, 'You', 'c-u', [[.2, -700, -500], [1, -130, 40], [3.5, -130, 40], [3.95, 50, 55], [4.5, 50, 55], [5.1, -300, -500]], [[4, .2]], sSend),
    Cursor(api, 'Lead', 'c-l', [[4.5, 30, 420], [5.1, 74, 70], [6.2, 78, 84], [7, 130, 320]], null, sLine),
    Cursor(api, 'Builder', 'c-s', [[5.5, -6, 64], [6.1, 20, 45], [7.1, 62, 22], [7.7, 62, 22], [8.5, 56, 84], [9.5, 56, 84], [10.3, 77, 60], [11, 77, 60], [11.6, 106, 72]], [[6.1, 1], [8.5, .2], [10.3, .2]], sCv),
    Cursor(api, 'Artist', 'c-p', [[11.3, 700, -300], [12, 50, 60], [12.9, 50, 60], [13.6, -900, 300], [14.3, -900, 300], [15, 900, -500]], [[12.1, .2]], sSw),
    Cursor(api, 'Tester', 'c-m', [[13.2, -200, 700], [13.9, 55, 62], [14.4, 55, 62], [15.3, 500, 900], [16.6, 520, 1000], [17.3, 1300, 1500]], [[14, .2]], sTab)
  ];
  function copy(a, b) { a.x = b.x; a.y = b.y; a.w = b.w; a.h = b.h; }
  return {
    T: T, still: 16.5,
    cam: function () { return api.w < 520 ? [[0, 1, 50, 50], [11.6, 1, 50, 50], [14, 1.1, 50, 52], [16.8, 1.1, 50, 52], [18.4, 1, 50, 50], [T, 1, 50, 50]] : [[0, 1, 50, 50], [5, 1, 50, 50], [10.5, 1.03, 51, 50], [14, 1.3, 59, 56], [16.9, 1.3, 59, 56], [18.6, 1, 50, 50], [T, 1, 50, 50]]; },
    resize: function () {
      cv.fit(); copy(sSend, api.rect(snd)); copy(sLine, api.rect(rows[0])); copy(sCv, api.rect(cvw)); copy(sSw, api.rect(sw[1])); copy(sTab, api.rect(tPlay));
      mh = msgs.clientHeight; bots = rows.concat(rec).map(function (r) { return r.offsetTop + r.offsetHeight; }); bots.unshift(bub.offsetTop + bub.offsetHeight);
    },
    update: function (t) {
      var e = t > 19, n = e ? 0 : tp.n(t - .8), sent = t >= 4.1 && !e, i, last = sent ? 0 : -1, a;
      tx(ty, sent ? '' : MSG.slice(0, n)); on(comp, 'has', n > 0 && !sent); on(snd, 'dn', t >= 4 && t < 4.2); on(bub, 'on', sent);
      for (i = 0; i < 6; i++) { a = !e && t >= LN[i][3]; on(rows[i], 'on', a); if (a) last = i + 1; }
      for (i = 0; i < 6; i++) on(rows[i], 'now', last === i + 1 && t < 16.2);
      on(rec, 'on', !e && t >= 16.2); if (!e && t >= 16.2) last = 7;
      css(inn, 'transform', 'translateY(' + -Math.max(0, last >= 0 && bots.length ? bots[last] - mh + 6 : 0) + 'px)');
      tx(tt, t >= 14.1 && !e ? 'Wet Neon' : 'New game'); on(win, 'focus', t >= 12 && t < 17.2); on(tPlay, 'dn', t >= 14 && t < 14.2);
      race(cv, t, api.ff, seg(t, 19, 19.8));
      /* selection box follows what the Builder is placing */
      var W = cv.w, H = cv.h, s1 = t >= 6.2 && t < 7.4, s2 = t >= 8.6 && t < 9.6 && cv.car, r = s1 ? [W * .05, H * .2, W * .9, H * .27] : s2 ? cv.car : null;
      on(sel, 'on', !!r);
      if (r) { sel.style.transform = 'translate(' + r[0].toFixed(1) + 'px,' + r[1].toFixed(1) + 'px)'; css(sel, 'width', r[2].toFixed(1) + 'px'); css(sel, 'height', r[3].toFixed(1) + 'px'); tx(selTag, s1 ? 'World' : 'Player'); }
      on(pop, 'on', t >= 11.7 && t < 13.5); on(sw[0], 'sel', t < 12.15); on(sw[1], 'sel', t >= 12.15);
      i = last > 0 && last < 7 ? last - 1 : -1; on(cap, 'on', i >= 0 || last === 7);
      if (t < lastT - 1) nextTeam(); lastT = t; var M = TEAMS[TI];
      if (i >= 0) { tx(capW, M[ROLE[LN[i][0]]]); capW.className = 'who c-' + LN[i][1]; tx(capT, LN[i][2]); } else if (last === 7) { tx(capW, M[2]); tx(capT, 'Passed 6 of 6 tests'); }
      for (i = 0; i < cur.length; i++) cur[i](t);
    }
  };
};

/* ================= steps ================= */
S.connect = function (st, api) {
  var N = ['Claude', 'ChatGPT', 'Grok', 'Gemini', 'DeepSeek'], T = 14, rows = [], s = '<svg class="wires" viewBox="0 0 100 62.5" preserveAspectRatio="none">', i, keys = [[.3, 74, 96]], clicks = [];
  for (i = 0; i < 5; i++) { var y = 9.75 + i * 10.75, d = 'M58 ' + y + 'C66 ' + y + ' 63.5 31.25 71.5 31.25'; s += '<path class="w0" d="' + d + '"/><path class="w1" pathLength="1" d="' + d + '"/>'; }
  var wrap = h('div.fill', st); wrap.innerHTML = s + '</svg>'; var wires = wrap.querySelectorAll('.w1');
  var list = h('div.list', st);
  N.forEach(function (n, i) {
    var r = h('div.row', list), key = i > 2, a = 1.3 + i * 1.9; h('i.mono', r, n[0]); h('span.nm', r, n);
    var stt = h('span.stt', r); h('span.b0', stt, key ? 'Add key' : 'Sign in'); var b1 = h('span.b1', stt); h('i.spin', b1); h('span', b1, key ? 'Save key' : 'Check your browser');
    var b2 = h('span.b2', stt); b2.innerHTML = CHECK + '<span>Connected</span>'; rows.push([r, a]);
    keys.push([a - .2, 50, 17.2 + i * 17.2], [a + .4, 50, 17.2 + i * 17.2]); clicks.push([a, .18]);
  });
  keys.push([10.6, 70, 92]);
  var node = h('div.node', st); h('b', node, 'Your team'); var cnt = h('span', node, '0 of 5');
  var cur = Cursor(api, 'You', 'c-u', keys, clicks);
  return {
    T: T, still: 12, cam: [[0, 1, 50, 50], [3, 1.05, 50, 49], [8.4, 1.05, 50, 51], [10.8, 1.07, 51.5, 50], [12.8, 1.07, 51.5, 50], [T, 1, 50, 50]],
    update: function (t) {
      var e = t > 13, n = 0, i, a, c;
      for (i = 0; i < 5; i++) {
        a = rows[i][1]; c = !e && t >= a + 1.3; if (c) n++;
        on(rows[i][0], 'dn', t >= a && t < a + .18); on(rows[i][0], 's1', !e && t >= a + .12 && !c); on(rows[i][0], 's2', c); on(wires[i], 'on', c);
      }
      tx(cnt, n + ' of 5'); on(node, 'some', n > 0); on(node, 'all', n === 5); cur(t);
    }
  };
};

S.describe = function (st, api) {
  var MSG = 'a cosy fishing game on a tiny island. catch fish at night for coins', T = 13.5, tp = typer(MSG, 24);
  var lab = h('div.lab', st, 'New game'), bub = h('div.bub.pop', st, MSG), comp = h('div.comp', st), tb = h('div.ta', comp);
  var ph = h('span.ph', tb, 'Describe your game in your own words.'), ty = h('span.ty', tb), car = h('b.car', tb);
  var ft = h('div.ft', comp), sg = h('div.sg', ft), g0 = h('span', sg, 'Browser game'), g1 = h('span', sg, 'Phone game'), pill = h('i.sl', sg);
  var mic = h('span.ib.mic', ft); mic.innerHTML = MIC + '<i></i><i></i>'; var snd = h('span.ib.snd', ft); snd.innerHTML = SEND;
  var cur = Cursor(api, 'You', 'c-u', [[3.6, 60, 104], [4.5, 78.5, 80], [5.6, 78.5, 80], [6.4, 39, 80], [7.1, 39, 80], [7.8, 20, 80], [8.5, 20, 80], [9.3, 86.5, 80], [10, 86.5, 80], [10.9, 70, 104]], [[4.6, .18], [6.5, .18], [7.9, .18], [9.4, .18]]);
  return {
    T: T, still: 9.2, cam: [[0, 1, 50, 50], [1.2, 1.05, 49.5, 50.5], [9, 1.06, 51, 50.7], [10.4, 1.04, 50.5, 49], [12.4, 1.04, 50.5, 49], [T, 1, 50, 50]],
    update: function (t) {
      var e = t > 12.5, sent = t >= 9.5 && !e, n = e ? 0 : tp.n(t - .7);
      tx(ty, sent ? '' : MSG.slice(0, n)); on(comp, 'has', n > 0 && !sent); on(comp, 'typing', n > 0 && n < MSG.length);
      on(mic, 'rec', t >= 4.6 && t < 6); on(mic, 'dn', t >= 4.6 && t < 4.78);
      on(sg, 'b', t >= 6.5 && t < 7.9 && !e); on(snd, 'dn', t >= 9.4 && t < 9.6); on(snd, 'rdy', n > 0 && !sent);
      on(bub, 'on', sent); on(lab, 'off', sent); cur(t);
    }
  };
};

function fishShape(x, a, b, len, ang, col) {
  x.save(); x.translate(a, b); x.rotate(ang); x.fillStyle = col; x.beginPath(); x.ellipse(0, 0, len * .5, len * .17, 0, 0, TAU); x.fill();
  x.beginPath(); x.moveTo(len * .4, 0); x.lineTo(len * .72, -len * .16); x.lineTo(len * .72, len * .16); x.closePath(); x.fill(); x.restore();
}
function fishing(c, t, ff) {
  if (!c.begin()) return;
  var x = c.ctx, W = c.w, H = c.h, u = W / 100, wy = H * .6, i, a, k, gr, C = 5, p = t % C, n = Math.floor(t / C);
  gr = x.createLinearGradient(0, 0, 0, wy); gr.addColorStop(0, '#070a1c'); gr.addColorStop(1, '#1b2658'); x.fillStyle = gr; x.fillRect(0, 0, W, wy);
  for (i = 0; i < 60; i++) { a = STARS[i]; x.fillStyle = 'rgba(225,232,255,' + (.25 + .5 * a[2]) * (.75 + .25 * Math.sin(t * 1.4 + i * 2)) + ')'; x.fillRect(a[0] * W, a[1] * wy * .85, a[2] > .75 ? 1.5 : 1, a[2] > .75 ? 1.5 : 1); }
  var mx = W * .78, my = H * .2, mr = H * .075;
  x.globalCompositeOperation = 'lighter'; gr = x.createRadialGradient(mx, my, mr * .6, mx, my, mr * 4.5); gr.addColorStop(0, 'rgba(180,200,255,.22)'); gr.addColorStop(1, 'rgba(180,200,255,0)');
  x.fillStyle = gr; x.fillRect(0, 0, W, wy); x.globalCompositeOperation = 'source-over';
  x.fillStyle = '#f1ead2'; x.beginPath(); x.arc(mx, my, mr, 0, TAU); x.fill();
  x.fillStyle = '#101a40'; x.beginPath(); x.moveTo(W * .56, wy); x.quadraticCurveTo(W * .8, wy - H * .07, W * 1.02, wy - H * .03); x.lineTo(W * 1.02, wy); x.fill();
  /* water */
  gr = x.createLinearGradient(0, wy, 0, H); gr.addColorStop(0, '#12224f'); gr.addColorStop(1, '#050816'); x.fillStyle = gr; x.fillRect(0, wy, W, H - wy);
  for (i = 0; i < 9; i++) {
    k = i / 9; a = mr * (1.1 + k * 1.4) * (.6 + .4 * Math.sin(t * 1.6 + i * 1.9));
    x.fillStyle = 'rgba(240,232,205,' + (.5 - k * .42) + ')'; x.fillRect(mx - a + Math.sin(t + i) * u, wy + H * (.015 + k * .34), a * 2, Math.max(1, H * .007));
  }
  for (i = 0; i < 6; i++) { x.strokeStyle = 'rgba(150,180,255,' + (.05 + .012 * i) + ')'; x.lineWidth = 1; x.beginPath(); for (k = 0; k <= 20; k++) { a = wy + H * (.05 + i * .065) + Math.sin(k * .9 + t * (1 + i * .13) + i) * H * .004; if (k) x.lineTo(k / 20 * W, a); else x.moveTo(0, a); } x.stroke(); }
  for (i = 0; i < 3; i++) { a = ((hsh(i + 2) + t * (.03 + .012 * i)) % 1.3 - .15); fishShape(x, (1 - a) * W, wy + H * (.16 + i * .08) + Math.sin(t + i * 2) * H * .006, W * .045, 0, 'rgba(140,175,235,.2)'); }
  var bx = W * .74, tipx = W * .635, tipy = wy - H * .225, bite = seg(p, 2.4, 2.5) * (1 - seg(p, 2.95, 3)), reel = eio(seg(p, 2.95, 3.75)), cast = eo(seg(p, 4.25, 4.9)), hx, hyy;
  k = eio(seg(p, .3, 2.4)); if (p < 2.95) fishShape(x, lerp(W * 1.08, bx + W * .03, k), lerp(wy + H * .22, wy + H * .055, k) + bite * H * .01, W * .06, -.15 * (1 - k), 'rgba(170,205,250,' + (.35 + .2 * k) + ')');
  if (p < 2.95) { hx = bx; hyy = wy + Math.sin(t * 2.3) * H * .004 + bite * (H * .022 + Math.sin(p * 38) * H * .004); }
  else if (p < 4.25) { hx = lerp(bx, W * .585, reel); hyy = lerp(wy, wy - H * .13, reel) - Math.sin(reel * PI) * H * .1; }
  else { hx = lerp(W * .585, bx, cast); hyy = lerp(wy - H * .13, wy, cast) - Math.sin(cast * PI) * H * .17; }
  if (p > 2.4 && p < 3.6) for (i = 0; i < 2; i++) { k = seg(p, 2.4 + i * .3, 3.3 + i * .3); x.strokeStyle = 'rgba(210,225,255,' + (1 - k) * .5 + ')'; x.lineWidth = 1; x.beginPath(); x.ellipse(bx, wy, W * .012 + k * W * .05, H * .004 + k * H * .014, 0, 0, TAU); x.stroke(); }
  /* island, pier, figure, lantern */
  x.fillStyle = '#060918'; x.beginPath(); x.moveTo(-W * .05, wy + 1); x.bezierCurveTo(W * .05, wy - H * .2, W * .25, wy - H * .16, W * .38, wy + 1); x.fill();
  x.fillRect(W * .07, wy - H * .3, W * .012, H * .16); x.beginPath(); x.moveTo(W * .076, wy - H * .36); x.lineTo(W * .03, wy - H * .2); x.lineTo(W * .122, wy - H * .2); x.fill();
  x.beginPath(); x.moveTo(W * .15, wy - H * .29); x.lineTo(W * .115, wy - H * .16); x.lineTo(W * .185, wy - H * .16); x.fill();
  x.fillRect(W * .3, wy - H * .04, W * .25, H * .014); for (i = 0; i < 4; i++) x.fillRect(W * (.34 + i * .065), wy - H * .04, W * .008, H * .07);
  x.fillRect(W * .535, wy - H * .2, W * .006, H * .17);
  var fx = W * .47, fy = wy - H * .04;
  x.beginPath(); x.arc(fx, fy - H * .105, H * .022, 0, TAU); x.fill(); rr(x, fx - H * .025, fy - H * .085, H * .05, H * .09, H * .018); x.fill();
  x.fillRect(fx - H * .005, fy - H * .01, H * .05, H * .016); x.fillRect(fx + H * .034, fy - H * .01, H * .014, H * .05);
  var flick = .9 + .1 * Math.sin(t * 9) * Math.sin(t * 3.7), lx = W * .538, ly = wy - H * .215;
  x.globalCompositeOperation = 'lighter'; gr = x.createRadialGradient(lx, ly, 0, lx, ly, H * .34); gr.addColorStop(0, 'rgba(255,190,100,' + .5 * flick + ')'); gr.addColorStop(.35, 'rgba(255,170,90,' + .12 * flick + ')'); gr.addColorStop(1, 'rgba(255,170,90,0)');
  x.fillStyle = gr; x.fillRect(lx - H * .34, ly - H * .34, H * .68, H * .68);
  gr = x.createLinearGradient(0, wy, 0, wy + H * .22); gr.addColorStop(0, 'rgba(255,185,100,.3)'); gr.addColorStop(1, 'rgba(255,185,100,0)'); x.fillStyle = gr; x.fillRect(lx - W * .012 + Math.sin(t * 2) * u * .3, wy, W * .024, H * .22);
  x.globalCompositeOperation = 'source-over'; x.fillStyle = '#ffdc9a'; rr(x, lx - H * .012, ly - H * .016, H * .024, H * .034, H * .006); x.fill();
  x.strokeStyle = 'rgba(255,200,130,.55)'; x.lineWidth = Math.max(1, H * .004); x.beginPath(); x.arc(fx, fy - H * .105, H * .022, -1.1, .7); x.stroke();
  a = (bite + (p > 2.95 && p < 3.75 ? 1 : 0)) * H * .022;
  x.strokeStyle = '#0a0d1e'; x.lineWidth = Math.max(1.2, H * .006); x.lineCap = 'round'; x.beginPath(); x.moveTo(fx + H * .02, fy - H * .05); x.quadraticCurveTo(W * .57, wy - H * .2, tipx, tipy + a); x.stroke();
  x.strokeStyle = 'rgba(225,232,255,.5)'; x.lineWidth = .8; x.beginPath(); x.moveTo(tipx, tipy + a); x.quadraticCurveTo((tipx + hx) / 2, (tipy + hyy) / 2 + H * .04 * (1 - bite), hx, hyy); x.stroke();
  if (p >= 2.95 && p < 4.25) { k = 1 - seg(p, 3.75, 4.15); if (k > 0) { x.globalAlpha = k; fishShape(x, hx, hyy + W * .028, W * .058, -PI / 2, '#a9cbee'); x.globalAlpha = 1; } }
  else { x.fillStyle = '#f2b5c7'; x.beginPath(); x.arc(hx, hyy, H * .013, 0, TAU); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(hx, hyy - H * .006, H * .007, 0, TAU); x.fill(); }
  k = seg(p, 3.6, 4.7);
  if (k > 0 && k < 1) { x.globalAlpha = Math.min(1, (1 - k) * 2.5); a = wy - H * .3 - eo(k) * H * .1; x.fillStyle = '#f0c56e'; x.beginPath(); x.arc(W * .5, a, u * 1.5, 0, TAU); x.fill(); x.fillStyle = '#fff'; x.font = '600 ' + u * 3.4 + 'px ' + ff; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText('+1', W * .5 + u * 2.4, a + u * .2); x.globalAlpha = 1; }
  x.fillStyle = 'rgba(8,10,22,.55)'; rr(x, u * 3, u * 3, u * 15.5, u * 6, u * 3); x.fill();
  k = seg(p, 3.6, 3.75) * (1 - seg(p, 3.75, 4)); x.fillStyle = '#f0c56e'; x.beginPath(); x.arc(u * 6, u * 6, u * (1.7 + k * .5), 0, TAU); x.fill();
  x.fillStyle = '#fff'; x.font = '600 ' + u * 3.2 + 'px ' + ff; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText(String(12 + n + (p > 3.6 ? 1 : 0)), u * 9.4, u * 6.2);
}
S.play = function (st, api) {
  var pn = h('div.pn', st), tb = h('div.tabs', pn); h('span.tab.on', tb, 'Play'); h('span.tab', tb, 'Versions'); h('span.tab', tb, 'Cover');
  var pill = h('span.pill', tb); pill.innerHTML = CHECK + '<span class="a">Save a copy</span><span class="b">Saved</span>';
  var cv = canvas(h('div.cvw', pn), 1.15), cur = Cursor(api, 'You', 'c-u', [[8.6, 64, 60], [9.8, 85, 14], [10.6, 85, 14], [11.6, 96, 40]], [[10, .18]]);
  return {
    T: 15, still: 11.9, resize: cv.fit, cam: [[0, 1, 50, 50], [2.6, 1.07, 51.5, 50.7], [8, 1.07, 51, 50.7], [9.8, 1.04, 51, 49.5], [13.6, 1.04, 51, 49.5], [15, 1, 50, 50]],
    update: function (t) { fishing(cv, t, api.ff); on(pill, 'dn', t >= 10 && t < 10.2); on(pill, 'ok', t >= 10.1 && t < 14.2); cur(t); }
  };
};

/* ================= feature cards ================= */
S.team = function (st, api) {
  var J = [['Lead', '', 'l'], ['Builder', '', 's'], ['Designer', 'GPT-6.2 Sol', 'p'], ['Artist', 'Sonnet 5.5', 'm'], ['Sound', 'Grok 4.7', 'l'], ['Tester', '', 's']], nm = [], k = TI, lastT = 0;
  var pn = h('div.pn', st); h('div.hd', pn, 'Your team');
  var rows = J.map(function (j) { var r = h('div.row', pn); h('span.job', r, j[0]); h('i.slot', r); var c = h('span.chip', r); h('i.d.c-' + j[2], c); nm.push(h('span', c, j[1])); return r; });
  function fill() { var m = TEAMS[k]; tx(nm[0], m[0]); tx(nm[1], m[1]); tx(nm[5], m[2]); } fill();
  var ft = h('div.ft', pn); h('span.hint', ft, 'One model per job'); var btn = h('span.btn', ft); btn.innerHTML = CHECK + '<span>Looks good</span>';
  var cur = Cursor(api, 'You', 'c-u', [[5.6, 52, 104], [6.8, 77, 87], [7.8, 77, 87], [8.8, 92, 104]], [[7, .2]]);
  return {
    T: 12, still: 9, cam: [[0, 1, 50, 50], [1.2, 1.08, 50, 48.5], [5.4, 1.08, 50, 51], [7, 1.1, 52, 52], [10.4, 1.1, 52, 52], [12, 1, 50, 50]],
    update: function (t) {
      var e = t > 11, i;
      if (t < lastT - 1) { k = (k + 1) % TEAMS.length; fill(); } lastT = t;
      for (i = 0; i < 6; i++) on(rows[i], 'on', !e && t >= .9 + i * .8);
      on(btn, 'rdy', !e && t >= 5.6); on(btn, 'dn', t >= 7 && t < 7.2); on(btn, 'ok', !e && t >= 7.15); cur(t);
    }
  };
};

var CODE = ("const cv = document.querySelector('canvas');|const ctx = cv.getContext('2d');|let player = { x: 80, y: 0, vy: 0 };|let score = 0, speed = 3.2;||function paintWorld(t) {|  const sky = ctx.createLinearGradient(0, 0, 0, 360);|  sky.addColorStop(0, '#0b1026');|  sky.addColorStop(1, '#2a1f4d');|  ctx.fillStyle = sky;|  ctx.fillRect(0, 0, 640, 360);|  drawHills(t * 0.2);|}||function addPlayer() {|  player.vy += 0.6; // gravity|  player.y = Math.min(player.y + player.vy, 0);|  ctx.fillRect(player.x, 260 + player.y, 24, 24);|}||function addDanger(t) {|  for (const gap of gaps) {|    gap.x -= speed;|    if (hits(player, gap)) return gameOver();|  }|  score += 1;|}||function addLight() {|  ctx.shadowBlur = 18;|  ctx.shadowColor = '#f2b5c7';|  playSound('jump');|}||function frame(t) {|  paintWorld(t); addPlayer(); addDanger(t);|  addLight(); drawScore(score);|  requestAnimationFrame(frame);|}|requestAnimationFrame(frame);").split('|');
var ROUNDS = ['Painting the world', 'Adding the player', 'Adding danger and goals', 'Adding light and sound', 'Finishing touches'], RSTART = [0, 14, 20, 28, 34];
S.live = function (st, api) {
  var stt = h('div.stt', st); h('i.spin', stt); var sl = h('span', stt), pane = h('div.code', st), inn = h('div.in', pane), acc = [], tot = 0, T = 15;
  var lines = CODE.map(function (l) {
    var d = h('div', inn); d.innerHTML = l.replace(/(\/\/.*$)|('[^']*')|\b(const|let|function|return|for|of|if)\b|\b(\d+(?:\.\d+)?)\b|([A-Za-z_]\w*)(?=\()/g, function (m, c, s, k, n, f) { return '<span class="' + (c ? 'cm' : s ? 'st' : k ? 'kw' : n ? 'nu' : 'fn') + '">' + m + '</span>'; }) || ' ';
    tot += l.length + 6; acc.push(tot); return d;
  });
  var strip = h('div.strip', st), segs = ROUNDS.map(function () { return h('i', strip); }), rl = h('div.rl', st), rn = h('b', rl), rt = h('span', rl);
  var sp = { x: 0, y: 0, w: 0, h: 0 }, keys = [[.3, 0, 0], [T - 1.4, 0, 0]], cur = Cursor(api, 'Builder', 'c-s', keys, null, sp), lh = 0, cw = 0;
  return {
    T: T, still: 12.6, cam: [[0, 1, 50, 50], [2.5, 1.06, 49.5, 50], [8, 1.06, 50.5, 50.5], [12.4, 1.04, 50, 50.5], [13.8, 1.04, 50, 50.5], [T, 1, 50, 50]],
    resize: function () { var r = api.rect(pane); sp.x = r.x; sp.y = r.y; sp.w = r.w; sp.h = r.h; lh = lines[0].offsetHeight; cw = api.w * .01416; },
    update: function (t) {
      var e = t > 14, p = e ? 0 : seg(t, .6, 12.6) * tot, i = 0, n, r = 0, ch, row;
      while (i < acc.length - 1 && acc[i] <= p) i++;
      ch = Math.max(0, Math.min(CODE[i].length, Math.round(p - (i ? acc[i - 1] : 0))));
      for (n = 0; n < lines.length; n++) { on(lines[n], 'on', !e && n <= i && p > 0); if (n === i) css(lines[n], 'maxWidth', ch + 'ch'); else if (n < i) css(lines[n], 'maxWidth', 'none'); }
      row = Math.max(0, i - 7); css(inn, 'transform', 'translateY(' + (-row * lh) + 'px)');
      for (n = 0; n < 5; n++) if (i >= RSTART[n]) r = n;
      for (n = 0; n < 5; n++) { on(segs[n], 'done', !e && (n < r || p >= tot)); on(segs[n], 'now', !e && n === r && p < tot && p > 0); }
      tx(rn, 'Round ' + (r + 1) + ' of 5'); tx(rt, ROUNDS[r]); tx(sl, 'Builder is building your game · ' + (412 - CODE.length + 1 + (e ? 0 : i)) + ' lines');
      on(stt, 'done', p >= tot);
      if (sp.w) { keys[0][1] = keys[1][1] = Math.min(92, (cw * (ch + 2.2) + api.w * .03) / sp.w * 100); keys[0][2] = keys[1][2] = (api.w * .024 + (i - row + .45) * lh) / sp.h * 100; }
      cur(p >= tot || p <= 0 ? -1 : t);
    }
  };
};

function runner(c, t, k, ff) {
  if (!c.begin()) return;
  var x = c.ctx, cw = c.w, chh = c.h, vw = lerp(cw, chh, k), vh = lerp(chh, cw, k), m = Math.min(vw, vh), i, a, gr;
  x.fillStyle = '#0b0c14'; x.fillRect(0, 0, cw, chh);
  x.save(); x.translate(cw / 2, chh / 2); x.rotate(k * PI / 2); x.translate(-vw / 2, -vh / 2);
  x.beginPath(); x.rect(0, 0, vw, vh); x.clip();
  gr = x.createLinearGradient(0, 0, 0, vh); gr.addColorStop(0, '#141033'); gr.addColorStop(.55, '#4a2a6b'); gr.addColorStop(.8, '#d9708f'); gr.addColorStop(1, '#f2a37f'); x.fillStyle = gr; x.fillRect(0, 0, vw, vh);
  for (i = 0; i < 30; i++) { a = STARS[i]; x.fillStyle = 'rgba(255,240,250,' + (.2 + .4 * a[2]) + ')'; x.fillRect(a[0] * vw, a[1] * vh * .45, 1.2, 1.2); }
  var gy = vh * .74, sx = vw * .68, sy = gy - m * .5;
  x.fillStyle = '#ffd9b0'; x.beginPath(); x.arc(sx, sy, m * .13, 0, TAU); x.fill();
  var sp = 2 * m, X = t * sp, P = 2.6 * m, px = vw * .3, s = m * .1;
  function hills(par, amp, base, col) {
    x.fillStyle = col; x.beginPath(); x.moveTo(0, vh);
    for (i = 0; i <= 24; i++) { a = i / 24 * vw; x.lineTo(a, base - amp * (.55 + .45 * Math.sin((a + X * par) / m * 2.1) * Math.cos((a + X * par) / m * .83 + 1))); }
    x.lineTo(vw, vh); x.fill();
  }
  hills(.08, m * .26, gy - m * .05, '#3a2259'); hills(.2, m * .16, gy, '#27173f');
  /* ground with gaps */
  var k0 = Math.floor((X - px) / P) - 1, gl, gw = .58 * m, y0 = 0, ang = 0, taps = -9, jn = 0;
  x.fillStyle = '#120c22'; x.fillRect(0, gy, vw, vh - gy); x.fillStyle = '#f2b5c7'; x.fillRect(0, gy, vw, Math.max(1, m * .008));
  for (i = k0; i < k0 + 6; i++) {
    gl = i * P + P * .7 - X + px;
    gr = x.createLinearGradient(0, gy, 0, vh); gr.addColorStop(0, '#3a1d52'); gr.addColorStop(.5, '#1c0f30'); gr.addColorStop(1, '#0a0614');
    x.fillStyle = gr; x.fillRect(gl, gy - 1, gw, vh - gy + 1);
    var tj = (i * P + P * .7 - .25 * m) / sp, jt = t - tj;
    if (jt >= 0) { jn = i + 1; taps = jt; }
    if (jt >= 0 && jt < .55) { y0 = Math.sin(jt / .55 * PI) * m * .5; ang = jt / .55 * PI / 2; }
    if (jt < .3) { a = gl + gw / 2; var dy = gy - m * .55 + Math.sin(t * 3 + i) * m * .01; x.fillStyle = '#fff3c4'; x.beginPath(); x.moveTo(a, dy - s * .45); x.lineTo(a + s * .32, dy); x.lineTo(a, dy + s * .45); x.lineTo(a - s * .32, dy); x.fill(); }
  }
  x.save(); x.translate(px, gy - s / 2 - y0); x.rotate(ang);
  x.shadowColor = 'rgba(255,255,255,.7)'; x.shadowBlur = s * .6 * c.d; x.fillStyle = '#fdf6ff'; rr(x, -s / 2, -s / 2, s, s, s * .22); x.fill(); x.restore();
  for (i = 1; i < 5; i++) { x.fillStyle = 'rgba(253,246,255,' + (.22 - i * .045) + ')'; a = s * (1 - i * .15); rr(x, px - i * s * .62 - a / 2, gy - s / 2 - y0 * (1 - i * .07) - a / 2 + s * .05, a, a, a * .22); x.fill(); }
  x.fillStyle = 'rgba(10,8,24,.45)'; rr(x, m * .06, m * .16, m * .3, m * .11, m * .055); x.fill();
  x.fillStyle = '#fff3c4'; x.beginPath(); a = m * .115; x.moveTo(a, m * .19); x.lineTo(a + m * .02, m * .215); x.lineTo(a, m * .24); x.lineTo(a - m * .02, m * .215); x.fill();
  x.fillStyle = '#fff'; x.font = '600 ' + m * .06 + 'px ' + ff; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText(String(((jn % 10) + 10) % 10 + 14), m * .16, m * .22);
  if (taps >= 0 && taps < .6) { a = taps / .6; x.fillStyle = 'rgba(255,255,255,' + (1 - a) * .28 + ')'; x.beginPath(); x.arc(vw * .72, vh * .87, m * (.05 + a * .07), 0, TAU); x.fill(); x.strokeStyle = 'rgba(255,255,255,' + (1 - a) * .7 + ')'; x.lineWidth = 1.2; x.beginPath(); x.arc(vw * .72, vh * .87, m * (.06 + a * .12), 0, TAU); x.stroke(); }
  x.restore();
}
S.phone = function (st, api) {
  var ph = h('div.dev', st), scr = h('div.scr', ph), cv = canvas(scr, 1.2); h('i.isl', ph);
  var sg = h('div.sg', st); h('span', sg, 'Portrait'); h('span', sg, 'Landscape'); h('i.sl', sg);
  var cur = Cursor(api, 'You', 'c-u', [[3.2, 82, 70], [4.3, 61, 92], [5.2, 61, 92], [6, 80, 80], [8.6, 80, 80], [9.4, 40, 92], [10.2, 40, 92], [11.2, 22, 104]], [[4.5, .18], [9.5, .18]]);
  return {
    T: 13, still: 2, resize: cv.fit, cam: [[0, 1, 50, 50], [2, 1.07, 50, 50], [3.8, 1.07, 50, 50], [5.4, 1, 50, 50], [9, 1, 50, 50], [10.8, 1.07, 50, 50], [12, 1.07, 50, 50], [13, 1, 50, 50]],
    update: function (t) {
      var k = eio(seg(t, 4.6, 5.6)) - eio(seg(t, 9.6, 10.6));
      ph.style.transform = 'translate(-50%,-50%) rotate(' + (-90 * k).toFixed(2) + 'deg)'; runner(cv, t, k, api.ff);
      on(sg, 'b', t >= 4.5 && t < 9.5); cur(t);
    }
  };
};

function thumb(c, t, v0, v1, k, ff) {
  if (!c.begin()) return;
  var x = c.ctx, W = c.w, H = c.h, PAL = { 7: ['#2a1238', '#b5487a', '#f2a37f'], 6: ['#2a1238', '#8d3a78', '#d9708f'], 5: ['#050818', '#131c4a', '#27306b'], 4: ['#12344a', '#3f8a94', '#bfe3c8'] };
  function one(v, al) {
    if (al <= 0) return; x.globalAlpha = al; var p = PAL[v], g = x.createLinearGradient(0, 0, 0, H * .8), i, a, gy = H * .76, u = W / 100;
    g.addColorStop(0, p[0]); g.addColorStop(.7, p[1]); g.addColorStop(1, p[2]); x.fillStyle = g; x.fillRect(0, 0, W, H);
    if (v === 5) { for (i = 0; i < 40; i++) { a = STARS[i]; x.fillStyle = 'rgba(230,236,255,' + (.3 + .5 * a[2]) + ')'; x.fillRect(a[0] * W, a[1] * H * .6, 1.2, 1.2); } x.fillStyle = '#f1ead2'; x.beginPath(); x.arc(W * .76, H * .24, H * .09, 0, TAU); x.fill(); }
    else { x.fillStyle = 'rgba(255,235,210,.85)'; x.beginPath(); x.arc(W * .3, H * .5, H * .13, 0, TAU); x.fill(); }
    x.fillStyle = 'rgba(0,0,0,.28)'; x.beginPath(); x.moveTo(0, gy); for (i = 0; i <= 12; i++) x.lineTo(i / 12 * W, gy - H * (.1 + .09 * Math.sin(i * 1.3 + v))); x.lineTo(W, gy); x.fill();
    x.fillStyle = '#0d0a18'; x.fillRect(0, gy, W * .42, H); x.fillRect(W * .52, gy, W * .5, H); x.fillRect(W * .58, gy - H * .16, W * .16, H * .03);
    x.fillStyle = v === 5 ? '#93c5f0' : '#f2b5c7'; x.fillRect(0, gy, W * .42, 1.5); x.fillRect(W * .52, gy, W * .5, 1.5);
    a = Math.abs(Math.sin(t * 2.4)) * H * (v === 4 ? .2 : .12); x.fillStyle = '#fdf6ff'; rr(x, W * .2, gy - u * 7 - a, u * 7, u * 7, u * 1.5); x.fill();
    if (v >= 6) { a = Math.sin(t * (v === 6 ? 1.1 : 2.2)) * H * .03; x.fillStyle = '#0d0a18'; x.beginPath(); x.moveTo(W * .8, gy - H * .44 + a); x.lineTo(W * .93, gy - H * .26 + a); x.lineTo(W * .87, gy); x.lineTo(W * .73, gy); x.lineTo(W * .67, gy - H * .26 + a); x.fill(); x.fillStyle = '#ff5f8f'; x.beginPath(); x.arc(W * .8, gy - H * .24 + a, u * 2.2, 0, TAU); x.fill(); }
    if (v === 7) for (i = 0; i < 3; i++) { x.fillStyle = '#f0c56e'; x.beginPath(); x.arc(W * (.44 + i * .07), gy - H * (.3 + .08 * Math.sin(i * 1.6 + 1)), u * 2, 0, TAU); x.fill(); }
    x.globalAlpha = 1;
  }
  one(v0, 1); one(v1, k);
}
S.versions = function (st, api) {
  var V = [['Save 07', '2 min ago', 7], ['Save 06', 'make the boss slower', 6], ['Save 05', 'add a night level', 5], ['Save 04', 'bigger jump', 4]];
  var list = h('div.list', st); h('i.rail', list);
  var rows = V.map(function (v) { var r = h('div.row', list); h('i.dot', r); h('b', r, v[0]); h('span.tag', r, 'you are here'); h('span.nt', r, v[1]); return r; });
  var th = h('div.th', st), cv = canvas(th, 1.2), tl = h('div.tl', st), note = h('div.note.pop', st, 'Nothing is lost: the newer version is still in your saves.');
  var cur = Cursor(api, 'You', 'c-u', [[1.6, 74, 76], [2.9, 31, 51], [4.6, 31, 51], [5.6, 48, 100]], [[3.3, .2]]);
  return {
    T: 12.5, still: 8, resize: cv.fit, cam: [[0, 1, 50, 50], [3, 1.06, 49.5, 50], [4.6, 1.06, 51, 49.5], [6.4, 1.04, 50, 50.5], [10.6, 1.04, 50, 50.5], [12.5, 1, 50, 50]],
    update: function (t) {
      var e = t > 11.4, c = t >= 3.4 && !e ? 2 : 0, i, k = t < 11.4 ? eio(seg(t, 3.4, 4.1)) : 1 - eio(seg(t, 11.4, 12.1));
      for (i = 0; i < 4; i++) { on(rows[i], 'here', i === c); on(rows[i], 'new', c === 2 && i < 2); }
      on(rows[2], 'dn', t >= 3.3 && t < 3.5); thumb(cv, t, 7, 5, k, api.ff); tx(tl, k > .5 ? 'Save 05' : 'Save 07'); on(note, 'on', t >= 4.6 && !e); cur(t);
    }
  };
};

function cover(c, t, tall, ff) {
  if (!c.begin()) return;
  var x = c.ctx, W = c.w, H = c.h, m = Math.min(W, H), i, a, g;
  var gr = eio(seg(t, .7, 1.9)), sh = eo(seg(t, 1.9, 3.1)), stn = seg(t, 2.9, 4.3), fg = eo(seg(t, 4.4, 5.4)), ti = seg(t, 6, 6.35), wy = H * (tall ? .7 : .68);
  x.fillStyle = '#121315'; x.fillRect(0, 0, W, H);
  x.fillStyle = 'rgba(255,255,255,.06)'; for (i = W / 12; i < W; i += W / (tall ? 6 : 12)) for (a = W / 12; a < H; a += W / (tall ? 6 : 12)) x.fillRect(i, a, 1, 1);
  x.save(); x.beginPath(); x.rect(0, 0, W, H * gr); x.clip();
  g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#060920'); g.addColorStop(.5, '#1c2760'); g.addColorStop(.7, '#4a3a86'); g.addColorStop(.71, '#141d4d'); g.addColorStop(1, '#050817'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.restore();
  if (gr > 0 && gr < 1) { x.fillStyle = 'rgba(242,181,199,.9)'; x.fillRect(0, H * gr - 1, W, 1.5); }
  for (i = 0, a = Math.floor(stn * 46); i < a; i++) { g = STARS[i]; x.fillStyle = 'rgba(235,240,255,' + (.35 + .6 * g[2]) + ')'; var ss = g[2] > .7 ? m * .012 : m * .007; x.fillRect(g[0] * W, g[1] * wy * .9, ss, ss); }
  var mx = W * (tall ? .5 : .68), my = H * (tall ? .33 : .36), mr = m * (tall ? .27 : .25) * sh;
  if (sh > 0) {
    x.globalCompositeOperation = 'lighter'; g = x.createRadialGradient(mx, my, mr * .5, mx, my, mr * 2.6); g.addColorStop(0, 'rgba(200,190,255,' + .3 * sh + ')'); g.addColorStop(1, 'rgba(200,190,255,0)'); x.fillStyle = g; x.fillRect(0, 0, W, wy); x.globalCompositeOperation = 'source-over';
    x.fillStyle = '#f3ecd6'; x.beginPath(); x.arc(mx, my, mr, 0, TAU); x.fill();
    for (i = 0; i < 7; i++) { a = mr * (1 - i * .1); x.fillStyle = 'rgba(243,236,214,' + (.5 - i * .06) * sh + ')'; x.fillRect(mx - a, wy + H * (.02 + i * .036), a * 2, Math.max(1, H * .008)); }
    x.fillStyle = '#080b1c'; a = (1 - sh) * H * .2; x.beginPath(); x.moveTo(-1, wy + 1 + a); x.bezierCurveTo(W * .1, wy - H * .16 + a, W * .3, wy - H * .12 + a, W * (tall ? .62 : .46), wy + 1 + a); x.fill();
  }
  if (fg > 0) {
    x.globalAlpha = fg; var fx = W * (tall ? .3 : .2), fy = wy - H * .085 + (1 - fg) * H * .04, u = m * .01; x.fillStyle = '#05060f';
    x.beginPath(); x.arc(fx, fy - u * 15, u * 2.6, 0, TAU); x.fill(); rr(x, fx - u * 3, fy - u * 12.4, u * 6, u * 13, u * 2.2); x.fill();
    x.strokeStyle = '#05060f'; x.lineWidth = u * .8; x.lineCap = 'round'; x.beginPath(); x.moveTo(fx + u * 2, fy - u * 8); x.quadraticCurveTo(fx + u * 16, fy - u * 26, fx + u * 30, fy - u * 26); x.stroke();
    x.strokeStyle = 'rgba(235,240,255,.5)'; x.lineWidth = Math.max(.7, u * .25); x.beginPath(); x.moveTo(fx + u * 30, fy - u * 26); x.lineTo(fx + u * 31, wy + H * .03); x.stroke();
    x.globalCompositeOperation = 'lighter'; g = x.createRadialGradient(fx - u * 8, fy - u * 4, 0, fx - u * 8, fy - u * 4, u * 26); g.addColorStop(0, 'rgba(255,185,100,.6)'); g.addColorStop(1, 'rgba(255,185,100,0)'); x.fillStyle = g; x.fillRect(fx - u * 34, fy - u * 30, u * 52, u * 52);
    x.globalCompositeOperation = 'source-over'; x.fillStyle = '#ffdc9a'; rr(x, fx - u * 9.2, fy - u * 6, u * 2.4, u * 3.4, u * .6); x.fill(); x.globalAlpha = 1;
  }
  if (ti > 0) {
    x.save(); x.globalAlpha = ti; x.translate(W * (tall ? .5 : .06), H * (tall ? .86 : .87)); a = 1 + (1 - eo(ti)) * .3; x.scale(a, a);
    x.textAlign = tall ? 'center' : 'left'; x.textBaseline = 'alphabetic'; x.fillStyle = '#fff'; a = tall ? W * .155 : H * .15; x.font = '700 ' + a + 'px ' + ff; if ('letterSpacing' in x) x.letterSpacing = a * .04 + 'px';
    x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = a * .3 * c.d;
    if (tall) { x.fillText('LANTERN', 0, -a * .2); x.fillText('BAY', 0, a * .82); } else x.fillText('LANTERN BAY', 0, 0);
    if ('letterSpacing' in x) x.letterSpacing = '0px'; x.restore();
  }
}
S.covers = function (st, api) {
  var a = h('div.cv.wide', st), ca = canvas(a, 1.2), tag = h('span.tag.pop', a, 'Your cover'), b = h('div.cv.tall', st), cb = canvas(b, 1.2);
  var cap = h('div.capn', st), ft = h('div.ft', st), keep = h('span.btn.pri', ft, 'Keep'), chg = h('span.btn', ft, 'Change it');
  var STEPS = [[.7, "background(gradient('#060920', '#4a3a86'))"], [1.9, 'moon(); island(); water();'], [2.9, 'stars(46);'], [4.4, "character('angler', lantern);"], [6, "title('LANTERN BAY');"], [7, 'cover ready · wide and tall']];
  var c1 = Cursor(api, 'Artist', 'c-p', [[.5, 64, 30], [1.6, 22, 22], [2.6, 42, 38], [3.6, 30, 26], [4.9, 16, 52], [6.1, 34, 60], [6.9, 62, 74]], [[.9, .9], [4.5, .5]]);
  var c2 = Cursor(api, 'You', 'c-u', [[7.6, 40, 104], [8.7, 14, 87], [9.6, 14, 87], [10.6, 30, 104]], [[8.9, .2]]);
  return {
    T: 13.5, still: 11, resize: function () { ca.fit(); cb.fit(); }, cam: [[0, 1, 50, 50], [1.6, 1.06, 49.5, 49.5], [5.6, 1.06, 50.5, 49.5], [7.2, 1, 50, 50], [8.8, 1.05, 50, 50.7], [11.8, 1.05, 50, 50.7], [13.5, 1, 50, 50]],
    update: function (t) {
      var e = t > 12.5, tt = e ? 20 : t, i, s = '';
      cover(ca, tt, 0, api.ff); cover(cb, tt, 1, api.ff); on(a, 'off', e); on(b, 'off', e);
      for (i = 0; i < STEPS.length; i++) if (t >= STEPS[i][0] && !e) s = STEPS[i][1];
      tx(cap, s); on(cap, 'done', t >= 7 && !e); on(ft, 'on', t >= 7 && !e); on(keep, 'dn', t >= 8.9 && t < 9.1); on(keep, 'ok', t >= 9 && !e); on(tag, 'on', t >= 9.1 && !e); on(a, 'kept', t >= 9.1 && !e);
      c1(t); c2(t);
    }
  };
};

S.usage = function (st, api) {
  var pn = h('div.pn', st), hd = h('div.hd', pn, 'Usage'); h('span.eg', hd, 'Example figures');
  var R = [['Claude', '% left'], ['ChatGPT', '% left'], ['DeepSeek', 'Credit left']].map(function (r) { var e = h('div.row', pn); h('span.nm', e, r[0]); h('i.live', e); var b = h('i.bar', e), f = h('i', b), v = h('span.v', e); return [e, f, v]; });
  var note = h('div.note.pop', st); h('i.wd', note); h('span', note, 'Claude has used up its limit for now, so ChatGPT is taking over.');
  return {
    T: 14, still: 10.5, cam: [[0, 1, 50, 50], [2, 1.08, 48.5, 47.5], [7.6, 1.08, 49, 48], [9, 1.05, 50, 51], [12.6, 1.05, 50, 51], [14, 1, 50, 50]],
    update: function (t) {
      var b = 1 - eio(seg(t, 13, 13.9)), tt = Math.min(t, 13) * b, c = Math.max(0, 24 - Math.max(0, tt - .5) * 3.3), g = 71 - tt * .12 - Math.max(0, tt - 8) * .9, d = 4.2 - tt * .004, out = c <= 0;
      R[0][1].style.transform = 'scaleX(' + (c / 100).toFixed(4) + ')'; tx(R[0][2], Math.ceil(c) + '% left'); on(R[0][0], 'warn', c < 15 && c >= 6); on(R[0][0], 'bad', c < 6);
      R[1][1].style.transform = 'scaleX(' + (g / 100).toFixed(4) + ')'; tx(R[1][2], Math.round(g) + '% left');
      R[2][1].style.transform = 'scaleX(' + (d / 7).toFixed(4) + ')'; tx(R[2][2], 'Credit left $' + d.toFixed(2));
      on(R[0][0], 'act', !out); on(R[1][0], 'act', out); on(note, 'on', out && t < 13);
    }
  };
};

var ICO = (function () {
  var f = (1 + Math.sqrt(5)) / 2, v = [], e = [], i, j, d, r, p;
  for (r = 0; r < 3; r++) for (i = 0; i < 4; i++) { p = [0, i & 1 ? -1 : 1, (i & 2 ? -1 : 1) * f]; v.push([p[r], p[(r + 1) % 3], p[(r + 2) % 3]]); }
  for (i = 0; i < 12; i++) for (j = i + 1; j < 12; j++) { d = Math.hypot(v[i][0] - v[j][0], v[i][1] - v[j][1], v[i][2] - v[j][2]); if (d > 1.9 && d < 2.1) e.push([i, j]); }
  return { v: v, e: e };
})();
function wire(c, t) {
  if (!c.begin()) return;
  var x = c.ctx, W = c.w, H = c.h, r = H * .25, a = t * TAU / 12, ca = Math.cos(a), sa = Math.sin(a), ct = Math.cos(.45), stt = Math.sin(.45), P, i, p, q;
  x.clearRect(0, 0, W, H);
  P = ICO.v.map(function (v) { var X = v[0] * ca + v[2] * sa, Z = -v[0] * sa + v[2] * ca, Y = v[1] * ct - Z * stt; Z = v[1] * stt + Z * ct; var s = 1 + Z * .08; return [W * .72 + X * r * s, H / 2 - Y * r * s, Z]; });
  x.lineCap = 'round';
  for (i = 0; i < ICO.e.length; i++) { p = P[ICO.e[i][0]]; q = P[ICO.e[i][1]]; x.strokeStyle = 'rgba(147,197,240,' + cl(.5 + (p[2] + q[2]) * .16, .14, .95) + ')'; x.lineWidth = Math.max(.8, H * .022); x.beginPath(); x.moveTo(p[0], p[1]); x.lineTo(q[0], q[1]); x.stroke(); }
  for (i = 0; i < P.length; i++) if (P[i][2] > 0) { x.fillStyle = '#dcecfb'; x.beginPath(); x.arc(P[i][0], P[i][1], H * .028, 0, TAU); x.fill(); }
}
function wave(c, t) {
  if (!c.begin()) return;
  var x = c.ctx, W = c.w, H = c.h, n = 34, i, k, a, p = (t % 2.4) / 1.9, bw = W / n;
  x.clearRect(0, 0, W, H);
  for (i = 0; i < n; i++) {
    k = i / (n - 1); a = (Math.exp(-Math.pow((k - .14) * 9, 2)) + .75 * Math.exp(-(k - .16) * 5) * (k > .16 ? 1 : 0) + .5 * Math.exp(-Math.pow((k - .66) * 11, 2))) * (.55 + .45 * hsh(i * 1.7));
    a = Math.max(.06, a * (1 + .5 * Math.exp(-Math.pow((k - p) * 10, 2)))) * H * .42;
    x.fillStyle = k <= p ? '#f2b5c7' : 'rgba(255,255,255,.2)'; rr(x, i * bw + bw * .22, H / 2 - a, bw * .56, a * 2, bw * .28); x.fill();
  }
}
function mesh(c, t) {
  if (!c.begin()) return;
  var x = c.ctx, W = c.w, H = c.h, p = t % 6, r = H * .46, pts = [[0, 0, .55]], tri = [], i, k, a, rot = t * TAU / 24, fade = 1 - seg(p, 5.3, 5.9);
  x.clearRect(0, 0, W, H);
  for (i = 0; i < 6; i++) { a = i * TAU / 6 + rot; pts.push([Math.cos(a) * .52, Math.sin(a) * .52, .32]); }
  for (i = 0; i < 6; i++) { a = (i + .5) * TAU / 6 + rot; pts.push([Math.cos(a), Math.sin(a), 0]); }
  for (i = 0; i < 6; i++) { var j = (i + 1) % 6; tri.push([0, 1 + i, 1 + j], [1 + i, 1 + j, 7 + i], [7 + i, 1 + j, 7 + j]); }
  function pr(q) { return [W * .72 + q[0] * r * 1.25, H / 2 + q[1] * r * .62 - q[2] * r * .8 + r * .22]; }
  x.lineJoin = 'round';
  for (i = 0; i < tri.length; i++) {
    k = eo(seg(p, .3 + i * .16, .9 + i * .16)); if (k <= 0) continue;
    var A = pr(pts[tri[i][0]]), B = pr(pts[tri[i][1]]), C = pr(pts[tri[i][2]]), cx = (A[0] + B[0] + C[0]) / 3 - W * .72, cy = (A[1] + B[1] + C[1]) / 3 - H / 2, ox = (cx * 1.2 + (hsh(i) - .5) * H) * (1 - k), oy = (cy * 1.6 - H * .3) * (1 - k);
    x.globalAlpha = k * fade; x.beginPath(); x.moveTo(A[0] + ox, A[1] + oy); x.lineTo(B[0] + ox, B[1] + oy); x.lineTo(C[0] + ox, C[1] + oy); x.closePath();
    x.fillStyle = 'rgba(189,166,238,' + (.08 + .2 * hsh(i * 3 + 1)) + ')'; x.fill(); x.strokeStyle = '#bda6ee'; x.lineWidth = Math.max(.8, H * .018); x.stroke();
  }
  x.globalAlpha = 1;
}
S.tools = function (st, api) {
  var pn = h('div.pn', st); h('div.hd', pn, 'Tools');
  var cs = [['Blender', '3D models'], ['ElevenLabs', 'Sound effects'], ['Meshy', '3D from a description']].map(function (r) { var e = h('div.row', pn), l = h('div.l', e); h('b', l, r[0]); h('span', l, r[1]); return canvas(h('div.vz', e), 1.2); });
  var ft = h('div.ft', pn), lb = h('span', ft), pips = h('div.pips', ft), ps = [], i; for (i = 0; i < 10; i++) ps.push(h('i', pips));
  return {
    T: 12, still: 9, resize: function () { cs.forEach(function (c) { c.fit(); }); }, cam: [[0, 1, 50, 50], [2.6, 1.07, 51.5, 48.5], [5.4, 1.07, 51.5, 50], [8, 1.07, 51, 51.5], [10.6, 1.03, 50, 50], [12, 1, 50, 50]],
    update: function (t) {
      var n = t > 11.2 ? 1 : t >= 7.6 ? 3 : t >= 3.6 ? 2 : 1, i;
      wire(cs[0], t); wave(cs[1], t); mesh(cs[2], t); tx(lb, 'Paid files used ' + n + ' of 10'); for (i = 0; i < 10; i++) on(ps[i], 'on', i < n);
    }
  };
};

/* ================= runtime ================= */
var all = [], raf = 0, prev = 0;
function draw(s) {
  var i = s.inst, c;
  i.update(s.t);
  if (i.cam && !RM) {
    c = camAt(typeof i.cam === 'function' ? i.cam() : i.cam, s.t);
    s.api.stage.style.transform = 'translate(' + ((50 - c[1] * c[0]) / 100 * s.api.w).toFixed(2) + 'px,' + ((50 - c[2] * c[0]) / 100 * s.api.h).toFixed(2) + 'px) scale(' + c[0].toFixed(4) + ')';
  }
}
function tick(now) {
  raf = 0; var dt = Math.min(.05, Math.max(0, (now - prev) / 1000)), any = false, i, s; prev = now;
  if (doc.hidden) return;
  for (i = 0; i < all.length; i++) { s = all[i]; if (!s.vis || !s.api.w) continue; any = true; s.t += dt; if (s.t >= s.inst.T) s.t -= s.inst.T; draw(s); }
  if (any) raf = requestAnimationFrame(tick);
}
function kick() { if (!raf && !RM && !doc.hidden) { prev = performance.now(); raf = requestAnimationFrame(function (n) { prev = n; tick(n); }); } }
function mount(host) {
  var name = host.getAttribute('data-anim'), def = S[name]; if (!def || host.$m) return; host.$m = 1;
  var stage = h('div.cam.s-' + name, host), box = { x: 0, y: 0, w: 0, h: 0 };
  var api = { stage: stage, box: box, w: 0, h: 0, ff: (getComputedStyle(host).fontFamily || '') + ',system-ui,sans-serif',
    rect: function (e) { var x = 0, y = 0, n = e; while (n && n !== stage) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; } return { x: x, y: y, w: e.offsetWidth, h: e.offsetHeight }; } };
  api.ff = api.ff.replace(/^,/, '');
  var s = { api: api, t: 0, vis: false, inst: def(stage, api) };
  if (RM) { host.classList.add('still'); s.t = s.inst.still; }
  all.push(s);
  function size() { api.w = box.w = host.clientWidth; api.h = box.h = host.clientHeight; if (!api.w) return; if (s.inst.resize) s.inst.resize(); draw(s); }
  if (window.ResizeObserver) new ResizeObserver(size).observe(host); else { size(); addEventListener('resize', size); }
  if (RM) return;
  if (window.IntersectionObserver) new IntersectionObserver(function (en) { s.vis = en[en.length - 1].isIntersecting; host.classList.toggle('run', s.vis); if (s.vis) kick(); }, { rootMargin: '80px' }).observe(host);
  else { s.vis = true; host.classList.add('run'); kick(); }
}
function init() { var l = doc.querySelectorAll('[data-anim]'), i; for (i = 0; i < l.length; i++) mount(l[i]); }
doc.addEventListener('visibilitychange', function () { if (!doc.hidden) kick(); });
if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init); else init();
})();
