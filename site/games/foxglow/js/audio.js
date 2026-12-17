(function () {
  const Sound = window.Sound = {};
  let ctx = null, master = null, muted = false, nextBell = 0, noiseBuf = null;
  const PENT = [0, 2, 4, 7, 9];

  function note(base, i) {
    const oct = Math.floor(i / 5);
    return base * Math.pow(2, (PENT[((i % 5) + 5) % 5] + 12 * oct) / 12);
  }

  function tone(f, start, dur, type, vol, slideTo, dest) {
    if (!ctx) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, start);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, start + dur);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(vol, start + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    o.connect(g); g.connect(dest || master);
    o.start(start); o.stop(start + dur + 0.05);
  }

  function ambient() {
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 650;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.linearRampToValueAtTime(0.11, ctx.currentTime + 5);
    lp.connect(g); g.connect(master);
    [110, 164.81, 220, 277.18, 329.63].forEach((f, i) => {
      const o = ctx.createOscillator(); o.type = i % 2 ? 'triangle' : 'sine';
      o.frequency.value = f; o.detune.value = (i - 2) * 5;
      const lfo = ctx.createOscillator(), lg = ctx.createGain();
      lfo.frequency.value = 0.04 + i * 0.025; lg.gain.value = 6;
      lfo.connect(lg); lg.connect(o.detune); lfo.start();
      const og = ctx.createGain(); og.gain.value = 0.2;
      o.connect(og); og.connect(lp); o.start();
    });
  }

  Sound.init = function () {
    try {
      if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = muted ? 0 : 0.8;
      master.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.3, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      ambient();
    } catch (e) { ctx = null; }
  };

  Sound.toggleMute = function () {
    muted = !muted;
    if (master) master.gain.value = muted ? 0 : 0.8;
  };

  Sound.update = function () {
    if (!ctx) return;
    const now = ctx.currentTime;
    if (now > nextBell) {
      tone(note(440, Math.floor(Math.random() * 8)), now, 3, 'sine', 0.025);
      nextBell = now + 2.5 + Math.random() * 4;
    }
  };

  Sound.jump = function () {
    if (!ctx) return; const n = ctx.currentTime;
    tone(300, n, 0.18, 'sine', 0.12, 640);
    tone(600, n + 0.02, 0.15, 'triangle', 0.04, 900);
  };

  Sound.land = function () {
    if (!ctx) return; const n = ctx.currentTime;
    tone(120, n, 0.14, 'sine', 0.18, 60);
    const s = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter();
    s.buffer = noiseBuf; f.type = 'lowpass'; f.frequency.value = 500;
    g.gain.setValueAtTime(0.08, n); g.gain.exponentialRampToValueAtTime(0.0001, n + 0.12);
    s.connect(f); f.connect(g); g.connect(master); s.start(n); s.stop(n + 0.15);
  };

  Sound.star = function (i) {
    if (!ctx) return; const n = ctx.currentTime;
    const f = note(523.25, i % 10);
    tone(f, n, 1.4, 'sine', 0.16);
    tone(f * 2, n + 0.01, 1.0, 'triangle', 0.05);
    tone(f * 1.5, n + 0.12, 1.2, 'sine', 0.08);
    tone(f * 2, n + 0.24, 1.4, 'sine', 0.07);
  };

  Sound.die = function () {
    if (!ctx) return; const n = ctx.currentTime;
    tone(330, n, 0.9, 'triangle', 0.14, 70);
    tone(165, n + 0.05, 1.1, 'sine', 0.12, 40);
  };

  Sound.win = function () {
    if (!ctx) return; const n = ctx.currentTime;
    [0, 2, 4, 7, 9, 11, 14].forEach((k, i) => {
      tone(note(261.63, k % 10 + Math.floor(k / 10)), n + i * 0.14, 3, 'sine', 0.12);
      tone(note(523.25, k % 10), n + i * 0.14 + 0.05, 2.4, 'triangle', 0.04);
    });
  };
})();
