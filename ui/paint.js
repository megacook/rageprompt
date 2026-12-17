/* Painted skies for the goal boxes. Point at one and flat, curling paint spills out from the pointer,
   keeps drifting while you stay, and drains back to wherever you left. Clean vector edges at any size. */
const FRAG = `#version 300 es
precision highp float; out vec4 o; uniform vec2 size; uniform float dpr, time; uniform vec4 box[5]; uniform vec4 pour[5]; uniform vec3 tint[25]; uniform float on[5], rad, bare, calm;
float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ return n(p)*.56 + n(p*2.03+7.1)*.29 + n(p*4.1+3.7)*.15; }
float puff(vec2 p){ float a = abs(n(p)*2.-1.), b = abs(n(p*2.1+4.)*2.-1.), c = abs(n(p*4.3+9.)*2.-1.); return 1. - (a*.55 + b*.3 + c*.15); }
float cut(float v, float at){ float w = max(fwidth(v), 1e-4) * .8; return smoothstep(at - w, at + w, v); }
float star(vec2 p, float r){ p = abs(p); return pow(p.x, .52) + pow(p.y, .52) - pow(r, .52); }
void main(){
  vec2 p = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) / dpr; vec4 c = vec4(0);
  for (int i = 0; i < 5; i++) {
    vec4 b = box[i]; vec2 q = p - b.xy; if (q.x < -1. || q.y < -1. || q.x > b.z + 1. || q.y > b.w + 1.) continue;
    vec2 e = abs(q - b.zw*.5) - b.zw*.5 + rad; float d = length(max(e, 0.)) + min(max(e.x, e.y), 0.) - rad, a = clamp(.5 - d*dpr, 0., 1.); if (a <= 0.) continue;
    vec3 deep = tint[i*5], mid = tint[i*5+1], main_ = tint[i*5+2], light = tint[i*5+3], hot = tint[i*5+4], base = vec3(.078,.082,.094); float r = pour[i].z;
    vec3 k = base; float cover = 0., s = float(i)*17.3, rim = .075;
    if (r > .002) {
      vec2 u = q / clamp(b.z*.3, 30., 128.); float t = time * .075; vec2 w = vec2(fbm(u*1.1 + vec2(t, s)), fbm(u*1.1 + vec2(s + 5.2, -t*.8))); vec2 v = u + (w - .5)*2.3 + vec2(-t*.9, 0.);
      float across = q.x / b.z;
      // the wet edge: big curls, small splashes
      float reach = length((q - pour[i].xy) * vec2(1., 1.25)) / b.z, edge = r*1.62 - reach - (puff(v*1.5 + s)*.30 + fbm(u*5.+s)*.07) - (1. - smoothstep(0., .14, r))*.36;
      float wet = cut(edge, -.06), front = cut(edge, .015);
      float f = puff(v*1.05 + s), g = fbm(v*1.7 + 3.1 + s), lift = smoothstep(.1, 1., across)*.46*calm - .27;
      vec3 sky = deep; sky = mix(sky, mid, cut(f + lift, .50)); sky = mix(sky, main_, cut(f*.6 + g*.5 + lift*1.25, .70)); sky = mix(sky, light, cut(puff(v*1.35 + 11. + s) + lift*1.5, .93)); sky = mix(sky, deep*.8, cut(puff(v*1.2 + 23.), .84)*(1. - across*.4));
      vec2 wv = vec2(v.x*.75, v.y*3.1 + sin(v.x*1.8)*.5); float wisp = 1. - abs(fbm(wv + s + 40.)*2. - 1.); sky = mix(sky, hot, cut(wisp + lift*.28, .988)*step(.42, across));
      // stars and dots
      for (int L = 0; L < 2; L++) { float cell = L == 0 ? 25. : 47.; vec2 sp = q + vec2(time*(L == 0 ? 1.2 : 2.2), 0.) + s*9., id = floor(sp / cell), m = fract(sp / cell) - .5; float z = h(id + s), z2 = h(id + 8.7), tw = .72 + .28*sin(time*(1.2 + z2*2.) + z*40.); m -= (vec2(h(id + 3.1), h(id + 5.9)) - .5)*.55; m *= cell;
        if (z > .52) { float dd = (L == 1 && z2 > .4) ? star(m, (5.5 + z2*4.)*tw) : length(m) - (.8 + z2*1.5)*(L == 0 ? 1. : 1.25); vec3 sc = z2 > .62 ? vec3(1.) : z2 > .3 ? vec3(1., .83, .42) : hot; sky = mix(sky, sc, (1. - cut(dd, 0.)) * smoothstep(.5, .8, across)); } }
      k = mix(k, light, wet*.95); k = mix(k, sky, front); cover = wet; rim = mix(rim, .22, r);
    }
    float line = smoothstep(-1.6, -.6, d); k = mix(k, mix(vec3(1.), light, min(1., r*1.4)), line*rim*(1. + r*2.2)); k *= on[i] > .5 ? 1. : .92; float al = a*mix(.94, 1., min(1., r*3.)); if (bare > .5) al = a*cover; c = vec4(k*al, al);
  }
  o = c;
}`;
function brush(palettes, { rad = 12, bare = 0, calm = 1 } = {}) {
  const cv = document.createElement('canvas'), gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false }); if (!gl) return;
  const mk = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(x)); return x; }, pr = gl.createProgram();
  gl.attachShader(pr, mk(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p*2.-1., 0, 1); }')); gl.attachShader(pr, mk(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return; gl.useProgram(pr); gl.bindVertexArray(gl.createVertexArray());
  const U = n => gl.getUniformLocation(pr, n), at = { size: U('size'), dpr: U('dpr'), time: U('time'), box: U('box'), pour: U('pour'), tint: U('tint'), on: U('on'), rad: U('rad'), bare: U('bare'), calm: U('calm') };
  gl.uniform1f(at.bare, bare);
  const dip = p => gl.uniform3fv(at.tint, p.flat().flatMap(c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255))); dip(palettes);
  return { cv, dip, paint(w, h, time, boxes, pours, on, r = rad, c = calm) {
    const d = Math.min(devicePixelRatio || 1, 2), W = Math.round(w * d), H = Math.round(h * d); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    gl.viewport(0, 0, W, H); gl.uniform2f(at.size, W, H); gl.uniform1f(at.dpr, d); gl.uniform1f(at.time, time); gl.uniform1f(at.rad, r); gl.uniform1f(at.calm, c); gl.uniform1fv(at.on, on); gl.uniform4fv(at.box, boxes); gl.uniform4fv(at.pour, pours); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3);
  } };
}
const flow = (s, dt) => { const k = s.to > s.r ? 13 : 17; s.v += ((s.to - s.r) * k - s.v * 7.2) * dt; s.r = Math.max(0, Math.min(1, s.r + s.v * dt)); if (!s.to && s.r < .004) s.r = s.v = 0; };
export function skies(host, rows, palettes) {
  const b = brush(palettes, { rad: 0, bare: 1 }); if (!b) return; const cv = b.cv, on = rows.map(r => r.disabled ? 0 : 1);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, st = rows.map(() => ({ x: 0, y: 20, r: 0, v: 0, to: 0 })); let time = 20, then = 0, key = '', raf = 0;
  cv.className = 'skies'; cv.ariaHidden = 'true'; host.prepend(cv); host.classList.add('painted');
  function draw(ms) {
    raf = 0; const dt = Math.min(.04, (ms - then) / 1000 || .016); then = ms; if (!host.offsetWidth) return; time += still ? 0 : dt; let busy = false;
    for (const s of st) { if (still) s.r = s.to; else flow(s, dt); if (s.r > 0 || s.to) busy = true; }
    b.paint(host.offsetWidth, host.offsetHeight, time, rows.flatMap(r => [r.offsetLeft, r.offsetTop, r.offsetWidth, r.offsetHeight]), st.flatMap(s => [s.x, s.y, s.r, 0]), on);
    if (busy && !still) wake();
  }
  const wake = () => { raf ||= requestAnimationFrame(draw); };
  rows.forEach((r, i) => { if (r.disabled) return; const s = st[i], put = e => { const b = r.getBoundingClientRect(); s.x = e.clientX - b.x; s.y = e.clientY - b.y; };
    r.addEventListener('pointerenter', e => { if (s.r < .05) put(e); s.to = 1; then = performance.now(); wake(); }); r.addEventListener('pointerleave', e => { put(e); s.to = document.activeElement === r && r.matches(':focus-visible') ? 1 : 0; wake(); });
    r.addEventListener('focus', () => { if (r.matches(':focus-visible')) { if (s.r < .05) { s.x = 0; s.y = r.offsetHeight / 2; } s.to = 1; wake(); } }); r.addEventListener('blur', () => { s.to = 0; wake(); }); });
  new ResizeObserver(wake).observe(host); wake(); return () => { st.forEach(s => { s.r = s.v = s.to = 0; }); wake(); };
}

/* The same paint for every other button: whichever one you touch fills up, the last ones drain. Three brushes are plenty. */
export function splashes(selector, palettes) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const pool = []; let raf = 0, then = 0, time = 40;
  const grab = () => { let p = pool.find(p => !p.el); if (!p && pool.length < 3) { const b = brush([palettes[0]], { bare: 1 }); if (!b) return; const wrap = document.createElement('i'); wrap.className = 'splash'; wrap.ariaHidden = 'true'; wrap.append(b.cv); pool.push(p = { b, wrap, s: { x: 0, y: 0, r: 0, v: 0, to: 0 } }); } return p || pool.reduce((a, b) => a.s.r < b.s.r ? a : b); };
  const free = p => { p.wrap.remove(); p.el = null; p.s.r = p.s.v = p.s.to = 0; }, wake = () => { if (!raf) { then = performance.now(); raf = requestAnimationFrame(draw); } };
  function draw(ms) {
    raf = 0; const dt = Math.max(0, Math.min(.04, (ms - then) / 1000)); then = ms; time += dt; let busy = false;
    for (const p of pool) { if (!p.el) continue; if (!p.wrap.isConnected || !p.el.offsetWidth || p.el.disabled) { free(p); continue; } flow(p.s, dt); if (!p.s.to && !p.s.r) { free(p); continue; } const w = p.el.offsetWidth, h = p.el.offsetHeight, z = [0, 0, 0, 0]; p.b.paint(w, h, time + p.seed, [0, 0, w, h, ...z, ...z, ...z, ...z], [p.s.x, p.s.y, p.s.r, 0, ...z, ...z, ...z, ...z], [1, 1, 1, 1, 1], p.rad, w < 60 ? 1.3 : .62); busy = true; }
    if (busy) raf = requestAnimationFrame(draw);
  }
  const leave = (e, el) => { const p = pool.find(p => p.el === el); if (!p) return; const b = el.getBoundingClientRect(); p.s.x = e.clientX - b.x; p.s.y = e.clientY - b.y; p.s.to = 0; };
  document.addEventListener('pointerover', e => { const el = e.target.closest?.(selector); if (!el || el.disabled || el.contains(e.relatedTarget)) return; let p = pool.find(p => p.el === el); if (!p) { p = grab(); if (!p) return; if (p.el) free(p);
    const text = el.textContent.trim() || el.id, n = [...text].reduce((a, c) => a + c.charCodeAt(0), 0), b = el.getBoundingClientRect(); p.el = el; p.seed = n % 97; p.rad = Math.min(parseFloat(getComputedStyle(el).borderRadius) || 0, el.offsetHeight / 2); p.b.dip([palettes[el.id === 'go' ? 0 : n % palettes.length]]); p.s.x = e.clientX - b.x; p.s.y = e.clientY - b.y; el.append(p.wrap); } p.s.to = 1; wake(); });
  document.addEventListener('pointerout', e => { const el = e.target.closest?.(selector); if (el && !el.contains(e.relatedTarget)) leave(e, el); });
}
