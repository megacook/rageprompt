// Library: featured carousel, row arrows, header on scroll, and the theater player on game pages.
import { splashes } from '/a/paint.js';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const top = $('.top'), onScroll = () => top.classList.toggle('solid', scrollY > 40); addEventListener('scroll', onScroll, { passive: true }); onScroll();
splashes('.wet', [['#1b1233', '#3a2060', '#7c3f86', '#e58fb0', '#ffd3c4'], ['#0c1630', '#1f2d66', '#3658a0', '#6fb4e0', '#8fe6e0'], ['#1d1430', '#47264f', '#97494f', '#eda565', '#ffe2a0']]);

// Featured carousel
const hero = $('.hero:not(.one)');
if (hero) {
  const slides = $$('.slide', hero), dots = $$('.dots button', hero), DUR = 8000; let i = 0, t = 0, left = DUR, at = 0;
  const show = n => { i = (n + slides.length) % slides.length; slides.forEach((s, k) => { s.classList.toggle('on', k === i); s.setAttribute('aria-hidden', k !== i); $$('a', s).forEach(a => a.tabIndex = k === i ? 0 : -1); }); dots.forEach((d, k) => d.setAttribute('aria-selected', k === i)); if (!calm) { hero.style.setProperty('--dur', DUR + 'ms'); dots[i].querySelector('i').replaceWith(dots[i].querySelector('i').cloneNode()); } left = DUR; tick(); };
  const tick = () => { clearTimeout(t); if (calm || hero.classList.contains('paused')) return; at = Date.now(); t = setTimeout(() => show(i + 1), left); };
  dots.forEach((d, k) => d.onclick = () => show(k));
  hero.addEventListener('mouseenter', () => { hero.classList.add('paused'); clearTimeout(t); left -= Date.now() - at; });
  hero.addEventListener('mouseleave', () => { hero.classList.remove('paused'); tick(); });
  hero.addEventListener('focusin', () => { hero.classList.add('paused'); clearTimeout(t); });
  document.addEventListener('visibilitychange', () => document.hidden ? clearTimeout(t) : tick());
  let x0 = null; hero.addEventListener('touchstart', e => x0 = e.touches[0].clientX, { passive: true }); hero.addEventListener('touchend', e => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 50) show(i + (dx < 0 ? 1 : -1)); x0 = null; });
  if (dots.length > 1) tick(); else $('.dots', hero)?.remove();
}

// Row arrows
for (const rail of $$('.rail')) {
  const tr = $('.track', rail), prev = $('.prev', rail), next = $('.next', rail);
  if (!tr || !prev || !next) continue; // another component's .rail (e.g. an animation)
  const upd = () => { const st = tr.scrollLeft < 8, en = tr.scrollLeft + tr.clientWidth >= tr.scrollWidth - 8; prev.hidden = st; next.hidden = en; tr.parentElement.classList.toggle('s', !st); tr.parentElement.classList.toggle('e', en); };
  const go = d => tr.scrollBy({ left: d * (tr.clientWidth - 160), behavior: calm ? 'auto' : 'smooth' });
  prev.onclick = () => go(-1); next.onclick = () => go(1); tr.addEventListener('scroll', upd, { passive: true }); addEventListener('resize', upd); upd();
}

// Theater player
const play = $('#play'), th = $('.theater');
if (play && th) {
  const scr = $('.tscreen', th);
  const open = () => { const f = document.createElement('iframe'); f.src = play.dataset.src; f.title = $('h1').textContent; f.allow = 'autoplay; fullscreen; gamepad'; f.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-pointer-lock'); f.onload = () => f.contentWindow.focus(); scr.replaceChildren(f); th.hidden = false; th.setAttribute('open', ''); document.documentElement.style.overflow = 'hidden'; };
  const close = () => { th.removeAttribute('open'); th.hidden = true; scr.replaceChildren(); document.documentElement.style.overflow = ''; if (document.fullscreenElement) document.exitFullscreen(); play.focus(); };
  addEventListener('keydown', e => { if (e.key === 'Escape' && th.hasAttribute('open')) close(); });
  play.onclick = open; $('[data-close]', th).onclick = close;
  $('[data-full]', th).onclick = () => (scr.requestFullscreen || scr.webkitRequestFullscreen || (() => {})).call(scr);
  if (new URLSearchParams(location.search).has('play')) { history.replaceState(null, '', location.pathname); open(); }
}

// Pass / Pro waiting list
for (const f of document.querySelectorAll('form.wl')) {
  const note = f.querySelector('.wl-note'), btn = f.querySelector('button'), em = f.querySelector('input[type=email]'), base = note.textContent;
  const say = (t, bad) => { note.textContent = t; note.classList.toggle('bad', !!bad); };
  em.addEventListener('input', () => { if (note.classList.contains('bad')) say(base); });
  f.addEventListener('submit', async e => {
    e.preventDefault();
    const email = em.value.trim(), plan = f.plan.value;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { say('That email doesn’t look right.', true); em.focus(); return; }
    btn.disabled = true; say('Adding you…');
    try {
      const r = await fetch(f.action, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, plan, website: f.website.value, t: Math.round(performance.now()) }) });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.ok) { f.classList.add('done'); say(`You’re on the ${plan === 'pro' ? 'Pro' : 'Pass'} waiting list. We’ll email you once when it opens.`); em.value = ''; }
      else if (r.status === 503) say('Sign-ups open shortly.');
      else if (j.error === 'email') { say('That email doesn’t look right.', true); em.focus(); }
      else if (r.status === 429) say('Too many tries. Please wait a few minutes.', true);
      else say('Something went wrong. Please try again in a moment.', true);
    } catch { say('Something went wrong. Please try again in a moment.', true); }
    btn.disabled = false;
  });
}

document.querySelectorAll('[data-copy]').forEach(b => b.addEventListener('click', async () => { try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = 'Copied'; } catch { b.textContent = 'Select and copy'; } setTimeout(() => b.textContent = 'Copy', 2000); }));
