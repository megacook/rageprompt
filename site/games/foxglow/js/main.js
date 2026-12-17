(function () {
  'use strict';
  const cv = document.getElementById('c'), ctx = cv.getContext('2d');
  const dark = document.createElement('canvas'), dctx = dark.getContext('2d');
  const W = World.build(), N = World.STARS, TAU = Math.PI * 2;
  const HW = 17, MAXV = 270, GRAV = 1500, JUMP = 640;
  let cw = 1, ch = 1, S = 1, offY = 0, vw = 700;
  let state = 'title', stateT = 0, t = 0, count = 0, shake = 0, flash = 0, pop = 0, hint = 0, mote = 0, spark = 0;
  let fox, shx = 0, shy = 0;
  const cam = { x: -100 };
  const parts = [], trail = [];
  let trailT = 0;
  const keys = {};
  const ptr = { down: false, x: 0, y: 0, jump: false };

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cw = Math.max(2, Math.floor(innerWidth * dpr)); ch = Math.max(2, Math.floor(innerHeight * dpr));
    cv.width = cw; cv.height = ch;
    dark.width = Math.ceil(cw / 2); dark.height = Math.ceil(ch / 2);
    S = Math.min(ch / 720, cw / 700); vw = cw / S; offY = Math.max(0, (ch / S - 720) / 2);
  }
  addEventListener('resize', resize); resize();

  function newFox(sp) {
    return { x: sp.x, y: sp.y, vx: 0, vy: 0, dir: 1, onGround: true, coyote: 0, buf: 0,
      phase: 0, squash: 0, blink: 3, held: false };
  }
  function nextStar() { for (const s of W.stars) if (!s.got) return s; return null; }

  function reset(full) {
    let sp = W.spawn0;
    if (full) { W.stars.forEach(function (s) { s.got = false; }); count = 0; }
    else if (count > 0) sp = W.stars[count - 1].spawn;
    fox = newFox(sp); cam.x = fox.x - vw * 0.38; hint = 0; parts.length = 0; trail.length = 0; flash = 0;
  }
  reset(true);

  function begin() {
    Sound.init();
    if (state === 'title') { reset(true); state = 'play'; stateT = 0; }
    else if (state === 'dead' && stateT > 0.35) { reset(false); state = 'play'; stateT = 0; }
    else if (state === 'won' && stateT > 1.2) { reset(true); state = 'play'; stateT = 0; }
  }

  function press() { if (fox) fox.buf = 0.13; }
  addEventListener('keydown', function (e) {
    const k = e.key;
    if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(k) >= 0) e.preventDefault();
    Sound.init();
    if (k === 'm' || k === 'M') { Sound.toggleMute(); return; }
    if (state !== 'play' && (k === 'Enter' || k === ' ')) { begin(); return; }
    if (state === 'title') return;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') keys.left = true;
    if (k === 'ArrowRight' || k === 'd' || k === 'D') keys.right = true;
    if (k === ' ' || k === 'ArrowUp' || k === 'w' || k === 'W' || k === 'z' || k === 'Z') {
      if (!keys.jump) press();
      keys.jump = true;
    }
  });
  addEventListener('keyup', function (e) {
    const k = e.key;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') keys.left = false;
    if (k === 'ArrowRight' || k === 'd' || k === 'D') keys.right = false;
    if (k === ' ' || k === 'ArrowUp' || k === 'w' || k === 'W' || k === 'z' || k === 'Z') keys.jump = false;
  });
  addEventListener('blur', function () { keys.left = keys.right = keys.jump = false; ptr.down = false; });
  function ptrPos(e) {
    const r = cv.getBoundingClientRect();
    ptr.x = (e.clientX - r.left) / r.width * cw; ptr.y = (e.clientY - r.top) / r.height * ch;
  }
  cv.addEventListener('pointerdown', function (e) {
    ptrPos(e); Sound.init();
    if (state !== 'play') { begin(); return; }
    ptr.down = true; ptr.jump = ptr.y < ch * 0.6;
    if (ptr.jump) press();
  });
  cv.addEventListener('pointermove', function (e) { ptrPos(e); });
  addEventListener('pointerup', function () { ptr.down = false; ptr.jump = false; });

  function burst(x, y, n, col, spd, life, grav) {
    for (let i = 0; i < n && parts.length < 400; i++) {
      const a = Math.random() * TAU, v = spd * (0.3 + Math.random() * 0.7);
      parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: life * (0.6 + Math.random() * 0.6),
        max: life, size: 1.5 + Math.random() * 3, col: col, g: grav || 0 });
    }
  }
  function dust(x, y, n) {
    for (let i = 0; i < n && parts.length < 400; i++) {
      parts.push({ x: x + (Math.random() - 0.5) * 16, y: y - 2, vx: (Math.random() - 0.5) * 90, vy: -20 - Math.random() * 40,
        life: 0.4, max: 0.4, size: 2 + Math.random() * 2.5, col: '150,200,230', g: 60 });
    }
  }

  function die() {
    state = 'dead'; stateT = 0; shake = 16; Sound.die();
    burst(fox.x, Math.min(fox.y, 700), 24, '120,160,255', 220, 0.9, 0);
  }

  function collect(s) {
    s.got = true; count++; pop = 1; flash = 0.45; shake = Math.max(shake, 5);
    burst(s.x, s.y, 36, '255,220,140', 320, 1.1, 120);
    burst(s.x, s.y, 14, '255,255,255', 160, 0.8, 0);
    Sound.star(count - 1);
    if (count >= N) { state = 'won'; stateT = 0; Sound.win(); shake = 10; burst(s.x, s.y, 80, '255,230,170', 520, 1.8, 80); }
  }

  function step(dt) {
    const f = fox, fsx = (f.x - cam.x) * S;
    const left = keys.left || (ptr.down && !ptr.jump && ptr.x < fsx - 40);
    const right = keys.right || (ptr.down && !ptr.jump && ptr.x > fsx + 40);
    const ax = (right ? 1 : 0) - (left ? 1 : 0);
    f.vx += (ax * MAXV - f.vx) * Math.min(1, (f.onGround ? 11 : 6) * dt);
    if (!ax && Math.abs(f.vx) < 4) f.vx = 0;
    if (ax) f.dir = ax;
    const held = keys.jump || (ptr.down && ptr.jump);
    if (f.buf > 0) f.buf -= dt;
    if (f.coyote > 0) f.coyote -= dt;
    if (f.buf > 0 && (f.onGround || f.coyote > 0)) {
      f.vy = -JUMP; f.onGround = false; f.coyote = 0; f.buf = 0; f.held = true; f.squash = -0.2;
      Sound.jump(); dust(f.x, f.y, 5);
    }
    if (!held && f.held) { f.held = false; if (f.vy < -260) f.vy *= 0.5; }
    f.vy += GRAV * ((held && f.vy > 0) ? 0.42 : 1) * dt;
    if (held && f.vy > 320) f.vy += (320 - f.vy) * Math.min(1, 8 * dt);
    if (f.vy > 820) f.vy = 820;

    f.x += f.vx * dt;
    if (f.x < -560) { f.x = -560; f.vx = 0; }
    for (const g of W.ground) {
      if (f.x + HW > g.x && f.x - HW < g.x + g.w && f.y > g.y + 2) {
        if (f.y - g.y <= 14) { f.y = g.y; if (f.vy > 0) f.vy = 0; }
        else { f.x = (f.x < g.x + g.w / 2) ? g.x - HW : g.x + g.w + HW; f.vx = 0; }
      }
    }
    const prevY = f.y;
    f.y += f.vy * dt;
    let landed = false;
    if (f.vy >= 0) {
      for (const g of W.ground) {
        if (f.x + HW > g.x && f.x - HW < g.x + g.w && prevY <= g.y + 1 && f.y >= g.y) { f.y = g.y; landed = true; break; }
      }
      if (!landed) for (const p of W.floats) {
        if (f.x + HW > p.x && f.x - HW < p.x + p.w && prevY <= p.y + 1 && f.y >= p.y) { f.y = p.y; landed = true; break; }
      }
    }
    if (landed) {
      const imp = f.vy; f.vy = 0;
      if (!f.onGround) {
        f.squash = Math.min(0.25, imp / 2800); dust(f.x, f.y, 6);
        if (imp > 250) Sound.land();
        if (imp > 650) shake = Math.max(shake, 3);
      }
      f.onGround = true; f.coyote = 0.1;
    } else if (f.onGround) { f.onGround = false; f.coyote = 0.1; }

    f.phase += Math.abs(f.vx) * dt * 0.075;
    f.squash += (0 - f.squash) * Math.min(1, 12 * dt);
    f.blink -= dt; if (f.blink < 0) f.blink = 2 + Math.random() * 3;
    if (f.onGround && Math.abs(f.vx) > 150 && Math.sin(f.phase) > 0.98) dust(f.x - f.dir * 8, f.y, 1);
    spark -= dt;
    if (spark < 0 && Math.abs(f.vx) > 60) { spark = 0.06; burst(f.x - f.dir * 14, f.y - 10, 1, '255,200,120', 40, 0.7, -20); }

    if (state === 'play') {
      for (const s of W.stars) {
        if (!s.got && Math.hypot(f.x - s.x, f.y - 20 - s.y) < 36) { collect(s); break; }
      }
      if (f.y > 820 && state === 'play') die();
    } else if (f.y > 900) { f.x = W.stars[N - 1].x; f.y = 400; f.vy = 0; }
  }

  function update(dt) {
    t += dt; stateT += dt;
    if (state === 'play' || state === 'won') step(dt);
    else if (state === 'title') { fox.blink -= dt; if (fox.blink < 0) fox.blink = 2 + Math.random() * 3; fox.phase += dt; }
    else if (state === 'dead') { fox.vy = Math.min(fox.vy + GRAV * dt, 900); fox.y += fox.vy * dt; }
    if (state === 'play' && count === 0) hint += dt;
    const tx = fox.x - vw * 0.38 + fox.dir * 40;
    cam.x += (tx - cam.x) * Math.min(1, 4.5 * dt);
    if (cam.x < -200) cam.x = -200;
    shake *= Math.pow(0.001, dt); flash = Math.max(0, flash - dt * 1.6); pop = Math.max(0, pop - dt * 2.2);
    shx = (Math.random() - 0.5) * shake * 2; shy = (Math.random() - 0.5) * shake * 2;
    trailT -= dt;
    if (trailT < 0 && state !== 'title' && state !== 'dead') {
      trailT = 0.028;
      if (trail.length < 70) trail.push({ x: fox.x - fox.dir * 6, y: fox.y - 16 + (Math.random() - 0.5) * 8, age: 0 });
    }
    for (let i = trail.length - 1; i >= 0; i--) { trail[i].age += dt; if (trail[i].age > 1.8) trail.splice(i, 1); }
    mote -= dt; const ns = nextStar();
    if (ns && mote < 0 && parts.length < 380) {
      mote = 0.09;
      parts.push({ x: ns.x + (Math.random() - 0.5) * 40, y: ns.y + 10 + Math.random() * 20, vx: (Math.random() - 0.5) * 10,
        vy: -30 - Math.random() * 30, life: 1.4, max: 1.4, size: 1.5 + Math.random() * 1.5, col: '255,225,150', g: 0 });
    }
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.life -= dt;
      if (p.life <= 0) { parts.splice(i, 1); continue; }
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    }
    Sound.update();
  }

  function lit(x) {
    let L = 0.45 + 0.9 * Math.max(0, 1 - Math.abs(x - fox.x) / 260);
    const ns = nextStar();
    if (ns) L += 0.9 * Math.max(0, 1 - Math.abs(x - ns.x) / 700);
    return state === 'won' ? 2 : L;
  }

  function hole(x, y, r, a) {
    const g = dctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(0,0,0,' + a + ')'); g.addColorStop(0.55, 'rgba(0,0,0,' + a * 0.65 + ')');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    dctx.fillStyle = g; dctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  function darkness(x0, x1) {
    const wf = state === 'won' ? Math.max(0, 1 - stateT / 3.5) : 1;
    const amb = Math.max(0, (0.86 - 0.022 * count) * wf);
    dctx.setTransform(1, 0, 0, 1, 0, 0); dctx.globalCompositeOperation = 'source-over';
    dctx.clearRect(0, 0, dark.width, dark.height);
    if (amb > 0.003) {
      const g = dctx.createLinearGradient(0, 0, 0, dark.height * 0.6);
      g.addColorStop(0, 'rgba(3,4,30,' + amb * 0.3 + ')'); g.addColorStop(1, 'rgba(3,4,30,' + amb + ')');
      dctx.fillStyle = g; dctx.fillRect(0, 0, dark.width, dark.height);
    }
    dctx.globalCompositeOperation = 'destination-out';
    dctx.setTransform(S / 2, 0, 0, S / 2, (-cam.x * S + shx) / 2, (offY * S + shy) / 2);
    const R = 150 + count * 13 + (state === 'won' ? stateT * 300 : 0);
    hole(fox.x, fox.y - 24, R, 1);
    const ns = nextStar();
    if (ns) hole(ns.x, ns.y, 150 + Math.sin(t * 2.4) * 14, 0.95);
    for (const p of trail) hole(p.x, p.y, 55, 0.5 * (1 - p.age / 1.8));
    for (const d of W.decor) {
      if (d.x < x0 - 60) continue;
      if (d.x > x1 + 60) break;
      if (d.type !== 'f') hole(d.x, d.y - 12 * d.s, 62 * d.s, Math.min(0.8, 0.5 * lit(d.x)));
    }
    for (const f of W.floats) if (f.x + f.w > x0 && f.x < x1) hole(f.x + f.w / 2, f.y + 40, 70, 0.55);
    dctx.setTransform(1, 0, 0, 1, 0, 0); dctx.globalCompositeOperation = 'source-over';
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(dark, 0, 0, cw, ch);
  }

  function fireflies(x0) {
    const n = 38;
    for (let j = 0; j < n; j++) {
      const bx = World.hash(j * 3 + 1) * (vw + 300);
      const x = x0 + ((bx - cam.x * 0.7 + t * 12 + Math.sin(t * 0.5 + j) * 30) % (vw + 300) + vw + 300) % (vw + 300) - 150;
      const y = 120 + World.hash(j * 7 + 2) * 480 + Math.sin(t * 0.8 + j * 2) * 25;
      const a = 0.35 + 0.65 * Math.max(0, Math.sin(t * 1.7 + j * 1.9));
      Art.glowRGB(ctx, x, y, 12, '190,255,170', 0.55 * a);
      ctx.fillStyle = 'rgba(240,255,210,' + a + ')'; ctx.fillRect(x - 1, y - 1, 2, 2);
    }
  }

  function text(s, x, y, size, fill, align, blur, style, ls) {
    ctx.save();
    ctx.font = (style || '600').replace('italic ', '') + ' ' + size + 'px "Avenir Next", "Century Gothic", system-ui, sans-serif';
    ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle';
    try { ctx.letterSpacing = (ls || 0) + 'px'; } catch (e) { /* older browsers */ }
    if (blur) { ctx.shadowColor = blur; ctx.shadowBlur = size * 0.6; }
    ctx.fillStyle = fill; ctx.fillText(s, x, y); ctx.restore();
  }

  function hud() {
    const u = S, ns = nextStar();
    text('STARS  ' + count + ' / ' + N, 24 * u, 34 * u, (22 + pop * 8) * u, '#ffe9a8', 'left', 'rgba(255,200,90,0.8)', '600', 3 * u);
    for (let i = 0; i < N; i++) {
      const x = (32 + i * 22) * u, y = 66 * u;
      if (i < count) {
        Art.glowRGB(ctx, x, y, 14 * u, '255,215,130', 0.5); ctx.fillStyle = '#ffd35c';
      } else ctx.fillStyle = 'rgba(160,170,230,0.25)';
      Art.starPath(ctx, x, y, 8 * u, 0); ctx.fill();
    }
    if (state === 'play' && ns && hint < 8 && count === 0) {
      ctx.globalAlpha = Math.min(1, (8 - hint) / 2) * (0.6 + 0.4 * Math.sin(t * 3));
      text('Follow the glow', cw / 2, ch * 0.18, 30 * u, '#fff1c8', 'center', 'rgba(255,200,100,0.9)', 'italic 500', 4 * u);
      ctx.globalAlpha = 1;
    }
    if (ns) {
      const sx = (ns.x - cam.x) * S, sy = (ns.y + offY) * S;
      if (sx > cw - 30 * u) {
        const y = Math.max(110 * u, Math.min(ch - 60 * u, sy)), p = 0.6 + 0.4 * Math.sin(t * 4), x = cw - 34 * u;
        ctx.globalCompositeOperation = 'lighter';
        Art.glowRGB(ctx, x, y, 46 * u, '255,215,130', 0.5 * p);
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = '#ffe08a'; Art.starPath(ctx, x - 6 * u, y, 11 * u, 0); ctx.fill();
        ctx.fillStyle = 'rgba(255,224,138,' + p + ')';
        ctx.beginPath(); ctx.moveTo(x + 8 * u, y - 9 * u); ctx.lineTo(x + 20 * u, y); ctx.lineTo(x + 8 * u, y + 9 * u); ctx.fill();
      } else if (sx < 30 * u) {
        const y = Math.max(110 * u, Math.min(ch - 60 * u, sy)), x = 34 * u;
        ctx.fillStyle = 'rgba(255,224,138,0.8)'; Art.starPath(ctx, x + 8 * u, y, 11 * u, 0); ctx.fill();
        ctx.beginPath(); ctx.moveTo(x - 8 * u, y - 9 * u); ctx.lineTo(x - 20 * u, y); ctx.lineTo(x - 8 * u, y + 9 * u); ctx.fill();
      }
    }
  }

  function panel(a) {
    ctx.fillStyle = 'rgba(4,5,30,' + a + ')'; ctx.fillRect(0, 0, cw, ch);
  }

  function overlays() {
    const u = S, cx = cw / 2, blink = 0.55 + 0.45 * Math.sin(t * 3.2);
    if (state === 'title') {
      panel(0.45);
      const g = ctx.createLinearGradient(0, ch * 0.2, 0, ch * 0.38);
      g.addColorStop(0, '#fff4c8'); g.addColorStop(1, '#ffa95a');
      text('FOXGLOW', cx, ch * 0.28, 104 * u, g, 'center', 'rgba(255,170,80,0.9)', 'italic 700', 10 * u);
      text('a little fox, a dark forest, fourteen lost stars', cx, ch * 0.28 + 76 * u, 22 * u, '#cfd6ff', 'center', null, 'italic 400', 2 * u);
      const y0 = ch * 0.28 + 150 * u, ls = 36 * u;
      text('RUN     Arrow keys or A and D', cx, y0, 21 * u, '#ffe9b8', 'center', null, '600', 2 * u);
      text('JUMP    Space, Up or W  (hold to float)', cx, y0 + ls, 21 * u, '#ffe9b8', 'center', null, '600', 2 * u);
      text('Touch: tap high to jump, hold low to run', cx, y0 + ls * 2, 17 * u, '#a9b4ee', 'center', null, '400', 1 * u);
      text('Collect every star. Each one lights the way to the next.', cx, y0 + ls * 3.1, 18 * u, '#cfd6ff', 'center', null, 'italic 400', 1 * u);
      text('Never fall into the dark.', cx, y0 + ls * 3.7, 18 * u, '#cfd6ff', 'center', null, 'italic 400', 1 * u);
      ctx.globalAlpha = blink;
      text('PRESS ENTER, SPACE OR CLICK', cx, y0 + ls * 5.0, 26 * u, '#fff', 'center', 'rgba(255,220,140,0.9)', '700', 5 * u);
      ctx.globalAlpha = 1;
    } else if (state === 'dead') {
      panel(Math.min(0.6, stateT * 1.2));
      if (stateT > 0.3) {
        text('The dark swallowed the fox', cx, ch * 0.4, 50 * u, '#ffd9c0', 'center', 'rgba(255,120,80,0.7)', 'italic 700', 3 * u);
        text(count > 0 ? 'Your ' + count + ' stars are still shining' : 'The stars are waiting', cx, ch * 0.4 + 56 * u, 22 * u, '#cfd6ff', 'center', null, 'italic 400', 2 * u);
        ctx.globalAlpha = blink;
        text('ENTER, SPACE OR CLICK TO TRY AGAIN', cx, ch * 0.4 + 120 * u, 24 * u, '#fff', 'center', 'rgba(255,220,140,0.9)', '700', 4 * u);
        ctx.globalAlpha = 1;
      }
    } else if (state === 'won' && stateT > 1.2) {
      const a = Math.min(1, (stateT - 1.2) / 1.5);
      ctx.globalAlpha = a;
      const g = ctx.createLinearGradient(0, ch * 0.28, 0, ch * 0.42);
      g.addColorStop(0, '#fff7d0'); g.addColorStop(1, '#ffc060');
      text('THE FOREST IS AWAKE', cx, ch * 0.34, 72 * u, g, 'center', 'rgba(255,190,90,0.9)', 'italic 700', 6 * u);
      text('All ' + N + ' lost stars are home', cx, ch * 0.34 + 66 * u, 26 * u, '#fff', 'center', 'rgba(20,10,60,0.9)', 'italic 500', 2 * u);
      ctx.globalAlpha = a * blink;
      text('ENTER, SPACE OR CLICK TO PLAY AGAIN', cx, ch * 0.34 + 130 * u, 24 * u, '#fff', 'center', 'rgba(20,10,60,0.9)', '700', 4 * u);
      ctx.globalAlpha = 1;
    }
  }

  function render() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    ctx.fillStyle = '#05072a'; ctx.fillRect(0, 0, cw, ch);
    const top = -offY, bot = 720 + offY, x0 = cam.x, x1 = cam.x + vw;
    ctx.setTransform(S, 0, 0, S, -cam.x * S + shx, offY * S + shy);
    ctx.save(); ctx.translate(cam.x, 0); Art.backdrop(ctx, cam.x, vw, top, bot, t); ctx.restore();
    Art.ground(ctx, W.ground, x0, x1, bot, t);
    Art.floats(ctx, W.floats, x0, x1, t);
    Art.decor(ctx, W.decor, x0, x1, t, lit);
    const ns = nextStar();
    for (const s of W.stars) if (!s.got && s !== ns && s.x > x0 - 50 && s.x < x1 + 50) Art.star(ctx, s.x, s.y + Math.sin(t * 2 + s.x) * 4, 15, t, 0.6);
    if (state !== 'dead' || fox.y < 800) Art.fox(ctx, fox, t);

    darkness(x0, x1);

    ctx.setTransform(S, 0, 0, S, -cam.x * S + shx, offY * S + shy);
    ctx.globalCompositeOperation = 'lighter';
    if (ns) {
      const g = ctx.createLinearGradient(0, top, 0, ns.y);
      g.addColorStop(0, 'rgba(255,220,140,0)'); g.addColorStop(1, 'rgba(255,220,140,' + (0.22 + 0.06 * Math.sin(t * 3)) + ')');
      ctx.fillStyle = g; ctx.fillRect(ns.x - 14, top, 28, ns.y - top);
    }
    Art.glowRGB(ctx, fox.x, fox.y - 22, 90, '255,170,90', state === 'dead' ? 0 : 0.2);
    Art.glowRGB(ctx, fox.x, fox.y, 40, '255,200,140', state === 'dead' ? 0 : 0.2);
    ctx.globalCompositeOperation = 'source-over';
    if (ns) Art.star(ctx, ns.x, ns.y + Math.sin(t * 2.4) * 6, 21 + Math.sin(t * 4) * 1.5, t, 1.4);
    ctx.globalCompositeOperation = 'lighter';
    for (const p of trail) {
      const a = 1 - p.age / 1.8, hue = 38 + p.age * 90;
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 20 * a + 6);
      g.addColorStop(0, 'hsla(' + hue + ',100%,70%,' + 0.5 * a + ')');
      g.addColorStop(1, 'hsla(' + hue + ',100%,60%,0)');
      ctx.fillStyle = g; ctx.fillRect(p.x - 26, p.y - 26, 52, 52);
    }
    fireflies(cam.x);
    for (const p of parts) {
      const a = Math.max(0, p.life / p.max);
      Art.glowRGB(ctx, p.x, p.y, p.size * 3.2, p.col, 0.55 * a);
      ctx.fillStyle = 'rgba(' + p.col + ',' + a + ')'; ctx.fillRect(p.x - p.size * 0.4, p.y - p.size * 0.4, p.size * 0.8, p.size * 0.8);
    }
    ctx.globalCompositeOperation = 'source-over';

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const vg = ctx.createRadialGradient(cw / 2, ch / 2, Math.min(cw, ch) * 0.35, cw / 2, ch / 2, Math.max(cw, ch) * 0.75);
    vg.addColorStop(0, 'rgba(2,3,20,0)'); vg.addColorStop(1, 'rgba(2,3,20,0.6)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, cw, ch);
    if (flash > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,225,150,' + flash * 0.5 + ')'; ctx.fillRect(0, 0, cw, ch); ctx.globalCompositeOperation = 'source-over'; }
    if (state !== 'title') hud();
    overlays();
  }

  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    try {
      const dt = Math.min(0.033, Math.max(0, (now - last) / 1000)); last = now;
      update(dt); render();
    } catch (e) { if (window.console) console.error(e); }
  }
  requestAnimationFrame(frame);

  window.rage = {
    get started() { return state !== 'title'; },
    get over() { return state === 'dead' || state === 'won'; },
    get score() { return count; }
  };
})();
