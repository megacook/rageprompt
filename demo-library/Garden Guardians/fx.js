//> Mood layer: warm sunlight, floating pollen, glows when plants fire, and a looping tune built from beeps.
const motes = Array.from({ length: 46 }, () => ({ x: Math.random(), y: Math.random(), p: Math.random() * 6, s: .01 + Math.random() * .03 }));
let musicNext = 0, musicStep = 0;
function drawFx(t, dt) {
  g.save(); g.globalCompositeOperation = 'lighter';
  const sun = g.createLinearGradient(0, 0, W * .8, H * .9);
  sun.addColorStop(0, 'rgba(255,214,120,.2)'); sun.addColorStop(.5, 'rgba(255,200,110,.05)'); sun.addColorStop(1, 'rgba(255,200,110,0)');
  g.fillStyle = sun; g.fillRect(0, 0, W, H);
  //> Four slanted beams of light sliding slowly across the garden, like sun through leaves.
  for (let i = 0; i < 4; i++) {
    const x = W * (.05 + i * .27) + Math.sin(t * .25 + i * 2) * W * .04, w = W * .07;
    g.fillStyle = `rgba(255,240,170,${.03 + .015 * Math.sin(t * .6 + i)})`;
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x + w, 0); g.lineTo(x + w - W * .28, H); g.lineTo(x - W * .28, H); g.fill();
  }
  //> When a plant shoots, a burst of its own colour lights up the ground around it.
  const c = L.cell;
  for (const o of towers) {
    if (o.rec <= 0) continue;
    const x = L.ox + SH.x + o.x * c, y = L.oy + SH.y + (o.y - .25) * c, gr = g.createRadialGradient(x, y, 0, x, y, c * 1.3);
    gr.addColorStop(0, PLANTS[o.k].col); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = o.rec * .4; g.fillStyle = gr; g.beginPath(); g.arc(x, y, c * 1.3, 0, 7); g.fill();
  }
  g.globalAlpha = 1;
  const boss = bugs.find(b => b.k === 3);
  if (boss) {
    const x = L.ox + SH.x + boss.px * c, y = L.oy + SH.y + boss.py * c, gr = g.createRadialGradient(x, y, 0, x, y, c * 2.4);
    gr.addColorStop(0, `rgba(190,80,255,${.3 + .1 * Math.sin(t * 5)})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, c * 2.4, 0, 7); g.fill();
  }
  //> Pollen motes drift upward and twinkle. Forty-six of them, each with its own speed and rhythm.
  for (const m of motes) {
    m.y -= m.s * dt; m.x += Math.sin(t * .7 + m.p) * .01 * dt; if (m.y < -.02) { m.y = 1.02; m.x = Math.random(); }
    g.fillStyle = `rgba(255,250,200,${.25 + .35 * Math.abs(Math.sin(t * 1.5 + m.p))})`;
    g.beginPath(); g.arc(m.x * W, m.y * H, 1.5 + m.s * 60, 0, 7); g.fill();
  }
  g.restore();
  music();
}
//> The music: a calm bell tune and a bass line, scheduled a moment ahead so it never stutters. It speeds up with each wave.
function music() {
  if (!AC || G.state === 'win' || G.state === 'lose') return;
  const now = AC.currentTime, boss = bugs.some(b => b.k === 3);
  const gap = G.state === 'play' ? Math.max(.14, .22 - G.wave * .009) : .3;
  if (musicNext < now - .3) musicNext = now + .05;
  const sc = [262, 294, 330, 392, 440, 523, 588, 660], mel = [0, 2, 4, 2, 5, 4, 2, 1, 0, 3, 4, 6, 5, 4, 3, 2], bass = [131, 131, 175, 196];
  while (musicNext < now + .2) {
    const dl = musicNext - now, s = musicStep++;
    if (s % 2 === 0 || G.state === 'play') tone(sc[mel[s % 16]] * (boss && s % 4 === 1 ? .5 : 1), .22, 'triangle', .022, 0, dl);
    if (s % 4 === 0) tone(bass[(s >> 2) % 4] * (boss ? .5 : 1), .35, boss ? 'sawtooth' : 'sine', boss ? .03 : .04, -8, dl);
    if (G.state === 'play' && s % 2 === 1) tone(1800, .03, 'square', .008, -600, dl);
    musicNext += gap;
  }
}
