/* Sits inside every game. Reports crashes to Rage Prompt and plays the game a little to test it. */
(() => {
  const WATCH = location.search.startsWith('?watch'); // a silent copy that plays itself while the game is being built
  if (WATCH) { const c = AudioNode.prototype.connect; AudioNode.prototype.connect = function (d, ...r) { return d instanceof AudioDestinationNode ? d : c.call(this, d, ...r); }; window.focus = () => {}; HTMLElement.prototype.focus = () => {}; }
  const up = m => parent.postMessage({ rage: 1, ...m }, '*');
  const errors = [], seen = new Set();
  const note = (t) => { t = String(t).slice(0, 500); if (seen.has(t) || errors.length > 12) return; seen.add(t); errors.push(t); up({ type: 'error', text: t }); };
  addEventListener('error', e => note(e.message ? `${e.message} at ${(e.filename || '').split('/').slice(4).join('/')}:${e.lineno}` : `Could not load ${(e.target?.src || e.target?.href || 'a file').split('/').slice(4).join('/')}`), true);
  addEventListener('unhandledrejection', e => note(e.reason?.stack || e.reason));
  addEventListener('securitypolicyviolation', e => note(`Blocked outside link: ${e.blockedURI}`));
  const ce = console.error; console.error = (...a) => { note(a.map(x => x?.stack || x).join(' ')); ce(...a); };
  // Lets us photograph 3D games.
  const gc = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (k, o) { return gc.call(this, k, /webgl/.test(k) ? { ...o, preserveDrawingBuffer: true } : o); };
  let frames = 0; const raf = window.requestAnimationFrame.bind(window); (function f() { frames++; raf(f); })();
  // Text a game draws on a canvas, with where it lands on screen (last two frames only), so the phone check can read it.
  let drawn = [];
  for (const k of ['fillText', 'strokeText']) { const o = CanvasRenderingContext2D.prototype[k]; CanvasRenderingContext2D.prototype[k] = function (t, x, y, ...r) {
    try { if (this.canvas.isConnected && String(t).trim()) { const m = this.measureText(t), T = this.getTransform(), cr = this.canvas.getBoundingClientRect(), sx = cr.width / this.canvas.width, sy = cr.height / this.canvas.height;
      const pt = (a, b) => [cr.left + (T.a * a + T.c * b + T.e) * sx, cr.top + (T.b * a + T.d * b + T.f) * sy], p0 = pt(x - m.actualBoundingBoxLeft, y - m.actualBoundingBoxAscent), p1 = pt(x + m.actualBoundingBoxRight, y + m.actualBoundingBoxDescent);
      if (drawn.length > 600) drawn = drawn.filter(d => d.f >= frames - 1);
      if (this.globalAlpha > .05) drawn.push({ f: frames, a: this.globalAlpha, t: String(t).trim(), r: { left: Math.min(p0[0], p1[0]), right: Math.max(p0[0], p1[0]), top: Math.min(p0[1], p1[1]), bottom: Math.max(p0[1], p1[1]) } }); } } catch {}
    return o.call(this, t, x, y, ...r); }; }

  const wait = ms => new Promise(r => setTimeout(r, ms));
  const big = () => [...document.querySelectorAll('canvas')].sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0];
  function look(w, h) {
    const c = big(); if (!c || !c.width || !c.height) return null;
    const t = document.createElement('canvas'); t.width = w; t.height = h; const x = gc.call(t, '2d', { willReadFrequently: true });
    const s = Math.max(w / c.width, h / c.height); x.fillStyle = '#000'; x.fillRect(0, 0, w, h);
    x.drawImage(c, (w - c.width * s) / 2, (h - c.height * s) / 2, c.width * s, c.height * s); return { t, x };
  }
  const pixels = () => { try { const l = look(64, 36); return l && l.x.getImageData(0, 0, 64, 36).data; } catch { return null; } };
  const spread = p => { const a = []; for (let i = 0; i < p.length; i += 4) a.push(p[i] + p[i + 1] + p[i + 2]); const m = a.reduce((x, y) => x + y) / a.length; return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length); };
  const change = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 24) n++; return n / (a.length / 4); };
  const K = { Space: ' ', Enter: 'Enter', ArrowLeft: 'ArrowLeft', ArrowRight: 'ArrowRight', ArrowUp: 'ArrowUp', ArrowDown: 'ArrowDown', KeyA: 'a', KeyD: 'd', KeyW: 'w', KeyS: 's' };
  const C = { Space: 32, Enter: 13, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, KeyA: 65, KeyD: 68, KeyW: 87, KeyS: 83 };
  async function key(code, ms = 90) {
    const el = document.activeElement || document.body, o = { code, key: K[code], keyCode: C[code], which: C[code], bubbles: true, cancelable: true };
    el.dispatchEvent(new KeyboardEvent('keydown', o)); await wait(ms); el.dispatchEvent(new KeyboardEvent('keyup', o));
  }
  async function click() {
    const x = innerWidth / 2, y = innerHeight / 2, el = document.elementFromPoint(x, y) || document.body;
    const o = { clientX: x, clientY: y, bubbles: true, cancelable: true, button: 0, pointerId: 1, pointerType: 'mouse' };
    el.dispatchEvent(new PointerEvent('pointerdown', o)); el.dispatchEvent(new MouseEvent('mousedown', o)); await wait(60);
    el.dispatchEvent(new PointerEvent('pointerup', o)); el.dispatchEvent(new MouseEvent('mouseup', o)); el.dispatchEvent(new MouseEvent('click', o));
  }
  // Phone games: measure the page at its real phone size. Text cut off at an edge, text lying on other text,
  // or keyboard hints shown to a touch player all fail. Canvas-drawn text can't be read, so only page text is judged.
  function fits() {
    const W = innerWidth, H = innerHeight, out = [], seen = [];
    const shown = el => { for (let e = el; e && e !== document.documentElement; e = e.parentElement) { const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity < .05) return false; } return true; };
    const scroller = el => { for (let e = el.parentElement; e && e !== document.body; e = e.parentElement) { const s = getComputedStyle(e); if (/(auto|scroll)/.test(s.overflowY + s.overflowX) && e.scrollHeight > e.clientHeight + 2) return e; } return null; };
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n; (n = walk.nextNode()) && seen.length < 300;) {
      const t = n.textContent.trim(), el = n.parentElement; if (!t || !el || /^(SCRIPT|STYLE|NOSCRIPT)$/.test(el.tagName) || !shown(el)) continue;
      const rg = document.createRange(); rg.selectNodeContents(n); const r = rg.getBoundingClientRect(); if (!r.width || !r.height) continue;
      const box = scroller(el)?.getBoundingClientRect();
      if (!box && (r.left < -2 || r.right > W + 2)) out.push(`"${t.slice(0, 40)}" is cut off at the side of the ${W}×${H} phone screen`);
      else if (!box && r.top < H - 4 && r.bottom > H + 2) out.push(`"${t.slice(0, 40)}" runs off the bottom of the ${W}×${H} screen and nothing scrolls`);
      if (/\b(space ?bar|press (enter|space)|arrow keys?|wasd|keys? \d|\d-\d keys|esc to|shift to)\b|\bspace\b *(=|to)/i.test(t)) out.push(`shows keyboard hints to a touch player: "${t.slice(0, 40)}"`);
      for (const o of seen) { if (o.el.contains(el) || el.contains(o.el)) continue; const ix = Math.max(0, Math.min(r.right, o.r.right) - Math.max(r.left, o.r.left)), iy = Math.max(0, Math.min(r.bottom, o.r.bottom) - Math.max(r.top, o.r.top));
        if (ix * iy > .2 * Math.min(r.width * r.height, o.r.width * o.r.height)) { out.push(`"${t.slice(0, 30)}" lies on top of "${o.t.slice(0, 30)}"`); break; } }
      seen.push({ el, r, t });
    }
    // canvas text from the last whole frame: the same rules, except the bottom (canvas games often scroll by dragging)
    const last = Math.max(...drawn.map(d => d.f), 0) - 1, inFrame = [];
    for (const d of drawn.filter(d => d.f === last)) { const { r, t } = d; if (inFrame.some(o => o.t === t && Math.abs(o.r.left - r.left) < 6 && Math.abs(o.r.top - r.top) < 6)) continue;
      if (r.left < -2 || r.right > W + 2) out.push(`"${t.slice(0, 40)}" is drawn cut off at the side of the ${W}×${H} phone screen`);
      if (/\b(space ?bar|press (enter|space)|arrow keys?|wasd|keys? \d|\d-\d keys|esc to|shift to)\b|\bspace\b *(=|to)/i.test(t)) out.push(`shows keyboard hints to a touch player: "${t.slice(0, 40)}"`);
      const w = r.right - r.left, hh = r.bottom - r.top;
      for (const o of inFrame) { const ix = Math.max(0, Math.min(r.right, o.r.right) - Math.max(r.left, o.r.left)), iy = Math.max(0, Math.min(r.bottom, o.r.bottom) - Math.max(r.top, o.r.top));
        if (o.t !== t && d.a > .5 && o.a > .5 && ix * iy > .2 * Math.min(w * hh, (o.r.right - o.r.left) * (o.r.bottom - o.r.top))) { out.push(`"${t.slice(0, 30)}" is drawn on top of "${o.t.slice(0, 30)}"`); break; } }
      inFrame.push(d); }
    if (document.documentElement.scrollWidth > W + 2) out.push(`the page is ${document.documentElement.scrollWidth}px wide, wider than the ${W}px phone screen`);
    return [...new Set(out)].slice(0, 4).join('; ');
  }
  async function test(id, phone) {
    const checks = [], add = (name, ok, why) => checks.push({ name, ok, why });
    await wait(1300);
    let f0, awake = false; for (let i = 0; i < 75 && !awake; i++) { f0 = frames; await wait(400); awake = !document.hidden && frames > f0 + 3; }
    if (!awake) return up({ type: 'tested', id, result: { skipped: 'Rage Prompt was out of view, so the game was paused. Keep it on screen while it tests', errors, checks: [], title: document.title } });
    const loadErrors = errors.length, fit0 = phone ? fits() : '';
    add('Opens without errors', loadErrors === 0, errors[0]);
    const p1 = pixels(); add('Draws a picture', p1 ? spread(p1) > 4 : false, p1 ? 'the screen is one flat colour' : 'no game canvas found');
    const r = () => window.rage, known = r() && typeof r().started === 'boolean';
    let shot = null;
    await key('Enter'); await wait(350); if (known && !r().started) { await key('Space'); await wait(350); } if (known && !r().started) { await click(); await wait(500); }
    if (known) add('Starts when you press play', r().started === true, 'pressing Enter, Space and clicking did not start it'); else add('Starts when you press play', null, 'the game did not report its state');
    const a = pixels(); for (const c of ['ArrowRight', 'KeyD', 'ArrowUp', 'KeyW', 'Space']) await key(c, 170);
    try { shot = look(480, 300)?.t.toDataURL('image/jpeg', .72); } catch {}
    let full = null; try { full = look(innerWidth, innerHeight)?.t.toDataURL('image/jpeg', .8); } catch {} // the size the player sees, for the Tester
    const b = pixels(); add('Things move', a && b ? change(a, b) > .002 : null, 'nothing on screen changed while playing');
    for (const c of ['ArrowLeft', 'Space', 'KeyS', 'KeyA', 'Enter', 'ArrowDown', 'Space']) await key(c, 45);
    await click(); await wait(900);
    if (phone) { const why = [...new Set([fit0, fits()].join('; ').split('; ').filter(Boolean))].slice(0, 4).join('; '); add('Fits the phone screen', !why, why); }
    const f1 = frames; await wait(500); add('Survives button mashing', errors.length === loadErrors && frames > f1, errors[loadErrors] || 'the game froze');
    up({ type: 'tested', id, result: { checks, errors, thumb: shot, full, size: [innerWidth, innerHeight], title: document.title, fps: Math.round((frames - f1) * 2) } });
    setTimeout(() => location.reload(), 60);
  }
  // Covers: wait for the scene to say it has finished drawing, then photograph it at the window's own size.
  async function cover(id) {
    for (let i = 0; i < 100 && !window.coverReady; i++) await wait(200);
    await wait(250); let data = null;
    const blank = c => { try { const s = document.createElement('canvas'); s.width = s.height = 12; const x = s.getContext('2d'); x.drawImage(c, 0, 0, 12, 12); const d = x.getImageData(0, 0, 12, 12).data; let lo = 765, hi = 0; for (let i = 0; i < d.length; i += 4) { const v = d[i] + d[i + 1] + d[i + 2]; lo = Math.min(lo, v); hi = Math.max(hi, v); } return hi - lo < 12; } catch { return false; } };
    for (let i = 0; i < 4; i++) { // a picture that comes out one flat colour was taken before the page drew: let it draw, then shoot again
      try { const t = look(innerWidth, innerHeight)?.t; if (t && (!blank(t) || i === 3)) { data = t.toDataURL('image/jpeg', .88); break; } } catch { break; }
      dispatchEvent(new Event('resize')); await wait(900);
    }
    up({ type: 'covered', id, w: innerWidth, h: innerHeight, data, ready: !!window.coverReady, errors });
  }
  addEventListener('message', e => { if (e.source === parent && e.data?.rage === 'cover') cover(e.data.id);
  if (e.source === parent && e.data?.rage === 'test') test(e.data.id, e.data.phone); if (e.source === parent && e.data?.rage === 'focus') window.focus(); });
  async function demo() {
    await wait(900); const p = pixels(); up({ type: 'alive', ok: errors.length === 0 && (!p || spread(p) > 3) && !!document.body.childElementCount, why: errors[0] });
    const go = async () => { const r = window.rage; await key('Enter'); await wait(250); if (r && !r.started) { await key('Space'); await wait(250); } if (r && !r.started) await click(); };
    await wait(700); await go();
    for (let i = 0; ; i++) { await key(['ArrowRight', 'ArrowUp', 'ArrowLeft', 'Space', 'ArrowUp', 'KeyD', 'KeyA'][Math.floor(Math.random() * 7)], 220 + Math.random() * 500); await wait(120); if (i % 6 === 5 && window.rage?.over) { await wait(900); await go(); } }
  }
  addEventListener('load', () => { up({ type: 'loaded', title: document.title }); if (WATCH) demo(); });
})();
