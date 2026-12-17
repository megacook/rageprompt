// Clickable mock-ups only. Nothing here talks to an AI.
const $ = s => document.querySelector(s), B = document.body;
const GAME = `http://localhost:${Number(location.port) + 1}/little-fox-crossing-86ae/`;
const NAMES = { a: 'Graphite', b: 'Porcelain', c: 'Console', d: 'Atelier' };
const I = (d, w = 16) => `<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const ic = { up: 'M12 19V5M6 11l6-6 6 6', plus: 'M12 5v14M5 12h14', side: 'M4 5h16v14H4zM9.5 5v14', play: 'M7 5l12 7-12 7z', full: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', back: 'M4 9h11a5 5 0 010 10h-4M8 5L4 9l4 4', re: 'M20 12a8 8 0 11-2.5-5.8M20 4v4.5h-4.5', down: 'M7 10l5 5 5-5', share: 'M12 15V4M8 8l4-4 4 4M5 13v6h14v-6' };
const IDEAS = ['A fox collecting lost stars', 'Night street racing', 'Zombie survival', 'Build floating islands'];
const GOALS = [['Play with friends', 'In the browser, from a link. Nothing to install.', 'Browser', 'M4 5h16v14H4zM4 9h16'], ['Roblox', 'Inside Roblox. Needs a free Roblox account and Roblox Studio.', 'Roblox', 'M7 4l13 3-3 13-13-3zM11 10l3 .7-.7 3-3-.7z'], ['Sell on Steam', 'A PC game. Needs a Steam account and $100 per game.', 'Steam', 'M4 5h16v11H4zM9 20h6M12 16v4'], ['Phone app', 'iPhone and Android. Needs an Apple or Google developer account.', 'Phone', 'M8 3h8v18H8zM11 18h2'], ['Not sure yet', 'Start in the browser. Steam and phone can come later.', 'Browser', 'M9.5 9a2.5 2.5 0 114 2c-1 .8-1.500 1.200-1.500 2.500M12 17v.01']];
let goal = 'Browser';
const btn = (c, inner, l = '') => `<button type="button" class="${c}"${l ? ` aria-label="${l}"` : ''}>${inner}</button>`;
const dots = '<i class="dot s"></i><i class="dot h"></i>';
const box = ph => `<form class="box"><label class="vh" for="q">Describe your game</label><textarea id="q" rows="1" placeholder="${ph}"></textarea><div class="tools">${btn('ico', I(ic.plus), 'Add a picture')}${btn('team', `${dots}<span>Sonnet, Haiku</span>${I(ic.down, 13)}`)}${btn('team aim', `<span>${goal}</span>${I(ic.down, 13)}`)}<button class="send" aria-label="Send">${I(ic.up, 17)}</button></div></form>`;
const ideas = () => `<div class="ideas">${IDEAS.map(t => btn('idea', t)).join('')}</div>`;
const msg = (who, c, text, more) => `<div class="msg"><p class="by"><i class="dot ${c}"></i>${who}</p><p>${text}</p>${more ? `<details><summary>Details</summary><pre>${more}</pre></details>` : ''}</div>`;
const ask = () => `<div class="mid"><h1>Where will people play it?</h1><div class="goals">${GOALS.map(([t, n, k, d]) => `<button type="button" class="goal" data-g="${k}">${I(d, 20)}<span><b>${t}</b><small>${n}</small></span></button>`).join('')}</div></div>`;
const chat = `<div class="chat"><div class="me">A little fox crossing a glowing forest at night, collecting lost stars</div>
${msg('Sonnet', 's', 'A calm, floaty fox in deep indigo woods. Each star you collect lights up more of the forest.')}
${msg('Haiku', 'h', 'Let only the next star glow through the dark, so the light pulls you forward.')}
<div class="me">Make the fox leave a trail of light</div>
${msg('Sonnet', 's', 'Done. The fox now leaves a ribbon of golden light that fades after two seconds.', 'Edited the fox and trail drawing\nChecked by Haiku')}
<p class="pass">Passed 5 of 5 tests</p></div>`;
const play = '<iframe title="Foxglow, playable" src="' + GAME + '" sandbox="allow-scripts allow-same-origin"></iframe>';
const logo = '<b class="logo">Rage Prompt</b>';
const thumbs = () => `<img alt="" src="${shot}">`;
let shot = '';

const V = {
  a: { start: () => `<aside><div class="row">${logo}${btn('ico', I(ic.side), 'Hide sidebar')}</div>${btn('new', `${I(ic.plus)}New game`)}<h2>Your games</h2>${btn('item go', 'Foxglow')}<div class="foot"><h2>Your AIs</h2><p><i class="dot s"></i>Sonnet</p><p><i class="dot h"></i>Haiku</p>${btn('link', 'Add an AI')}</div></aside>
    <main><div class="mid"><h1>What do you want to build?</h1>${box('Describe your game')}${ideas()}</div></main>`,
    build: () => `<aside class="thin">${btn('ico', I(ic.side), 'Show sidebar')}${btn('ico', I(ic.plus), 'New game')}</aside><section class="talk"><div class="row"><b>Foxglow</b></div>${chat}${box('Ask for a change')}</section>
    <section class="stage"><div class="row"><span class="tabs"><b>Play</b><span>Versions</span></span>${btn('ico', I(ic.re), 'Restart')}${btn('ico', I(ic.full), 'Full screen')}${btn('cta', 'Share')}</div><div class="screen">${play}</div></section>` },
  b: { start: () => `<header>${logo}<nav>${btn('link go', 'My games')}${btn('link', 'My AIs')}</nav></header><main><div class="mid"><h1>Make the game in your head.</h1><p class="sub">Describe it. Your AIs build it together. No coding.</p>${box('A racing game through a city at night')}${ideas()}</div></main>`,
    build: () => `<header>${logo}<span class="crumb">Foxglow</span><nav>${btn('link', 'Versions')}${btn('cta', 'Share')}</nav></header><div class="split"><section class="talk">${chat}${box('Ask for a change')}</section><section class="stage"><div class="screen">${play}</div><div class="under">${btn('ico', I(ic.back), 'Go back')}${btn('ico', I(ic.re), 'Restart')}${btn('ico', I(ic.full), 'Full screen')}</div></section></div>` },
  c: { start: () => `<div class="art">${thumbs()}</div><header>${logo}<nav>${btn('link', 'My AIs')}</nav></header><main><div class="hero"><h1>Foxglow</h1><p class="sub">Last played just now</p><div class="row">${btn('cta go', `${I(ic.play, 14)}Play`)}${btn('ghost go', 'Keep building')}</div></div><div class="rail">${btn('tile on go', thumbs() + '<span>Foxglow</span>')}${IDEAS.slice(1).map((t, i) => btn(`tile t${i} idea`, `<span>${t}</span>`)).join('')}</div>${box('Or describe a new game')}</main>`,
    build: () => `<div class="full">${play}</div><header>${logo}<span class="crumb">Foxglow</span><nav>${btn('ico', I(ic.back), 'Go back')}${btn('ico', I(ic.re), 'Restart')}${btn('ico', I(ic.full), 'Full screen')}${btn('ghost', 'Share')}</nav></header><section class="talk">${chat}${box('Ask for a change')}</section>` },
  d: { start: () => `<header>${logo}<nav>${btn('link go', 'My games')}${btn('link', 'My AIs')}</nav></header><main><div class="mid"><h1>Imagine it.<br>Then play it.</h1>${box('Describe your game')}${ideas()}</div><figure class="go">${thumbs()}<figcaption>Foxglow, made from one sentence</figcaption></figure></main>`,
    build: () => `<header>${logo}<span class="crumb">Foxglow</span><nav>${btn('link', 'Restart')}${btn('link', 'Full screen')}${btn('cta', 'Share')}</nav></header><div class="split"><section class="talk">${chat}${box('Ask for a change')}</section><section class="stage"><div class="screen">${play}</div><div class="time"><span>Versions</span>${btn('ver on', `${thumbs()}<span>Trail of light</span>`)}${btn('ver', `${thumbs()}<span>First version</span>`)}</div></section></div>` },
};
function draw() {
  const { d, s } = B.dataset;
  $('#which').innerHTML = Object.entries(NAMES).map(([k, n]) => `<button type="button" data-k="${k}" aria-pressed="${k === d}">${n}</button>`).join('');
  $('#state').innerHTML = [['goal', '1 Goal'], ['start', '2 Describe'], ['build', '3 Build']].map(([k, n]) => `<button type="button" data-v="${k}" aria-pressed="${k === s}">${n}</button>`).join('');
  $('#app').innerHTML = V[d][s === 'goal' ? 'start' : s]();
  if (s === 'goal') $('#app main').innerHTML = ask(); $('#app').classList.toggle('asking', s === 'goal'); const c = $('.chat'); if (c) c.scrollTop = c.scrollHeight;
  history.replaceState(null, '', `#${d}-${s}`);
}
function from() { const [d, s] = location.hash.slice(1).split('-'); if (NAMES[d]) B.dataset.d = d; if (['goal', 'start', 'build'].includes(s)) B.dataset.s = s; }
document.addEventListener('click', e => {
  const t = e.target.closest('button, figure'); if (!t) return;
  if (t.dataset.k) { B.dataset.d = t.dataset.k; draw(); } else if (t.dataset.v) { B.dataset.s = t.dataset.v; draw(); }
  else if (t.dataset.g) { goal = t.dataset.g; B.dataset.s = 'start'; draw(); $('#q').focus(); }
  else if (t.classList.contains('aim')) { B.dataset.s = 'goal'; draw(); }
  else if (t.classList.contains('go')) { B.dataset.s = 'build'; draw(); }
  else if (t.classList.contains('idea')) { $('#q').value = t.textContent.trim(); $('#q').focus(); }
  else if (t.classList.contains('new')) { B.dataset.s = 'goal'; draw(); }
});
document.addEventListener('submit', e => { e.preventDefault(); if (B.dataset.s === 'start') { B.dataset.s = 'build'; draw(); } });
document.addEventListener('keydown', e => { if (e.target.id === 'q' && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.target.form.requestSubmit(); } });
addEventListener('hashchange', () => { from(); draw(); });
from(); shot = '/designs/foxglow.jpg'; draw();
