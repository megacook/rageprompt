import { splashes } from '/a/paint.js';
const $ = s => document.querySelector(s), root = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, wait = ms => new Promise(r => setTimeout(r, ms));
splashes('#send', [['#1b1233', '#3a2060', '#7c3f86', '#e58fb0', '#ffd3c4'], ['#0c1630', '#1f2d66', '#3658a0', '#6fb4e0', '#8fe6e0'], ['#0b1d2a', '#12404f', '#1f7a7c', '#7fd0b4', '#e4f5b8'], ['#1d1430', '#47264f', '#97494f', '#eda565', '#ffe2a0']]);

/* ---------- the prompt types itself, and sending it sets off the storm ---------- */
const line = $('#prompt'), words = line.dataset.text; let sent = false;
if (!calm) { line.textContent = ''; (async () => { await wait(900); for (const c of words) { if (sent) return; line.textContent += c; await wait(c === ' ' ? 46 : 20 + Math.random() * 34); } })(); }
// our own glide, so it always arrives and always feels the same
function glide(el) { const b = el.getBoundingClientRect(), y0 = scrollY, y1 = Math.max(0, y0 + b.top - Math.max(76, (innerHeight - b.height) / 2)), t0 = performance.now(); if (calm) return scrollTo({ top: y1, behavior: 'instant' }); let off = false; const quit = () => { off = true; }; addEventListener('wheel', quit, { once: true, passive: true }); addEventListener('touchstart', quit, { once: true, passive: true }); (function go(t) { const k = Math.min(1, (t - t0) / 1100), e = k < .5 ? 8 * k ** 4 : 1 - (-2 * k + 2) ** 4 / 2; if (off) return; scrollTo({ top: y0 + (y1 - y0) * Math.max(0, e), behavior: 'instant' }); if (k < 1) requestAnimationFrame(go); })(t0); }
$('#send').onclick = async () => {
  sent = true; line.textContent = words; const from = performance.now();
  if (!calm) { (function surge(t) { const k = (t - from) / 1500, v = k < .25 ? k / .25 : k < .6 ? 1 : Math.max(0, 1 - (k - .6) / .4); root.style.setProperty('--rage', v.toFixed(3)); if (k < 1) requestAnimationFrame(surge); })(from); await wait(850); }
  glide($('.rig')); show(0);
};
new IntersectionObserver(([e]) => { root.dataset.view = e.isIntersecting ? 'start' : 'away'; }).observe($('#hero'));

/* ---------- the recorded build ---------- */
const WORDS = /("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`[^`]*`)|\b(const|let|var|function|return|if|else|for|while|of|in|new|true|false|null)\b|\b(\d+\.?\d*|0x[\da-f]+)\b|([A-Za-z_$][\w$]*)(?=\()/gi, NOTE = /^\s*(?:\/\/|\/\*|<!--)>\s*(.+?)\s*(?:\*\/|-->)?\s*$/;
const NAME = { sonnet: 'Sonnet, building', haiku: 'Haiku, checking' }, TINT = { sonnet: '#f3b49a', haiku: '#93b5f0' }, SPEED = 4;
const screen = $('.screen'), pre = $('.code pre'), say = $('.say'), log = $('.log'), clock = $('#clock'), stageName = $('#stage'), pause = $('#pause');
let data, run = 0, playing = true, at = 0, front = null, told = 0;
function frame(url) { const f = document.createElement('iframe'); f.title = 'The game being built'; f.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-pointer-lock'); f.tabIndex = -1; f.src = url; screen.prepend(f); return f; }
function swap(url) { const f = frame(url), old = front; front = f; f.onload = async () => { await wait(260); if (front !== f) return f.remove(); f.classList.add('on'); screen.classList.remove('blank'); const l = $('.flash'); l.classList.remove('hit'); void l.offsetWidth; l.classList.add('hit'); await wait(700); old?.remove(); }; }
function type(row) { const t = row.textContent, m = t.match(NOTE); if (m) { row.className = 'why'; row.textContent = m[1]; say.replaceChildren(Object.assign(document.createElement('span'), { textContent: m[1] })); return; } const out = []; let i = 0; for (const x of t.matchAll(WORDS)) { if (x.index > i) out.push(t.slice(i, x.index)); out.push(Object.assign(document.createElement('span'), { className: x[1] ? 's' : x[2] ? 'k' : x[3] ? 'n' : 'f', textContent: x[0] })); i = x.index + x[0].length; } row.replaceChildren(...out, t.slice(i)); }
function speak(until, quiet) { while (told < data.messages.length && data.messages[told].at <= until) { const m = data.messages[told++], d = document.createElement('div'); if (m.who === 'you') { d.className = 'you'; d.textContent = m.text; } else { const b = document.createElement('b'); b.style.setProperty('--c', TINT[m.who]); b.textContent = NAME[m.who]; d.append(b, m.text); } log.append(d); while (log.childElementCount > 6) log.firstElementChild.remove(); } }
const tell = s => { clock.textContent = `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`; };
async function show(i) {
  const me = ++run; data ||= await (await fetch('/a/build.json')).json(); if (me !== run) return;
  playing = true; pause.textContent = 'Pause'; screen.classList.remove('play'); $('#mine').hidden = true; pre.replaceChildren(); say.replaceChildren(); log.replaceChildren(); told = 0;
  if (i > 0) swap(`/play/build/${i}/?watch`); else { front?.remove(); front = null; } screen.classList.toggle('blank', i === 0);
  for (; i < data.stages.length; i++) {
    const s = data.stages[i], lines = s.code.split('\n'), secs = s.end - s.start, total = secs * 1000 / SPEED; at = i; stageName.textContent = s.name; speak(s.start);
    document.querySelectorAll('.marks button').forEach((b, k) => { b.firstChild.style.setProperty('--p', k < i ? 1 : 0); k === i ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'); });
    const bar = document.querySelectorAll('.marks button')[i].firstChild; let spent = 0, then = performance.now(), n = 0;
    while (spent < total) {
      await new Promise(r => requestAnimationFrame(r)); if (me !== run) return; const now = performance.now(); if (playing && !document.hidden) spent += Math.min(400, now - then); then = now;
      const k = Math.min(1, spent / total), want = Math.floor(k * lines.length); bar.style.setProperty('--p', k); tell(s.start + k * secs); speak(s.start + k * secs);
      while (n < want) { const row = document.createElement('div'); row.textContent = lines[n++]; pre.append(row); type(row); while (pre.childElementCount > 60) pre.firstElementChild.remove(); }
    }
    swap(`/play/build/${i + 1}/?watch`);
  }
  await wait(1600); if (me !== run) return; speak(1e9); stageName.textContent = 'Finished'; $('#mine').hidden = false; pause.textContent = 'Watch again'; playing = false;
}
pause.onclick = () => { if (!data || pause.textContent === 'Watch again') return show(0); playing = !playing; pause.textContent = playing ? 'Pause' : 'Carry on'; };
$('#mine').onclick = () => { run++; screen.classList.remove('blank'); front?.remove(); front = frame('/play/games/tiny-ninja/'); front.classList.add('on'); front.tabIndex = 0; front.onload = () => front.contentWindow.focus(); screen.classList.add('play'); $('#mine').hidden = true; pause.textContent = 'Watch again'; };
document.querySelectorAll('.marks button').forEach((b, i) => { b.onclick = () => show(i); });
const first = new IntersectionObserver(([e]) => { if (e.isIntersecting) { first.disconnect(); if (!run) show(0); } }, { threshold: .4 }); first.observe($('.rig'));

/* ---------- demos wake up when you point at them ---------- */
if (matchMedia('(hover: hover)').matches && !calm) document.querySelectorAll('.demo').forEach(d => {
  let f, t; d.onpointerenter = () => { t = setTimeout(() => { f = document.createElement('iframe'); f.title = ''; f.tabIndex = -1; f.setAttribute('sandbox', 'allow-scripts allow-same-origin'); f.src = `/play/games/${d.dataset.game}/?watch`; d.append(f); const me = f; f.onload = () => setTimeout(() => me.classList.add('on'), 500); }, 160); };
  d.onpointerleave = () => { clearTimeout(t); const old = f; f = null; if (old) { old.classList.remove('on'); setTimeout(() => old.remove(), 600); } };
});
