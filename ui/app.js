import { Lines } from './lines.js';
import { skies, splashes } from './paint.js';
import { bench } from './bench.js';
import { peek } from './peek.js';
import { aiFace, gameFace, kitFace, guess, SHAPES, COLOURS } from './pixels.js';
const TINT = { fable: '#f2c48d', sonnet: '#f3a883', haiku: '#93c5f0', opus: '#bda6ee', claude: '#f3a883', grok: '#ecd082', chatgpt: '#95d8bd', gemini: '#b9dc8c', deepseek: '#97a9f4' }, tint = id => TINT[id] || TINT[S?.seats?.[id]?.account] || '#ececea';
const $ = id => document.getElementById(id), root = document.documentElement;
const TOKEN = document.querySelector('meta[name=rage]').content, GAME = document.querySelector('meta[name=game]').content;
const h = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(k => k != null)); return e; };
let S = null, crew = null, kept = null, shown = 0, shownGame = null, errorSeen = '', shelfKey = '', goal = null, sideWish = null, frameUp = false, testId = null;

async function go(what, data = {}) {
  const r = await fetch('/do/' + what, { method: 'POST', headers: { 'x-rage': TOKEN, 'content-type': 'application/json' }, body: JSON.stringify(data) }).catch(() => null);
  if (!r) { toast('Rage Prompt has stopped. Open it again', 'plain'); return null; }
  const j = await r.json(); if (j.error) { toast(j.error, 'diag'); return null; } return j;
}
let noteShown = false, tt; function toast(t, report) { // report: 'diag' adds a Report it link with the scrubbed details, 'plain' the same link without them (the engine is down)
  $('toast').textContent = t; $('toast').className = 'on' + (report ? ' report' : ''); clearTimeout(tt); tt = setTimeout(() => { $('toast').className = ''; }, report ? 8000 : 4200);
  if (report) { const a = h('a', { href: HELP.bug, target: '_blank', rel: 'noopener', textContent: 'Report it' }); $('toast').append(' ', a); if (report === 'diag') bugUrl().then(u => { a.href = u; }); }
}
/* ---------- help: the site's help pages, and a bug report that can carry a scrubbed note about this Mac ---------- */
const SITE = 'https://rageprompt.si', HELP = { privacy: `${SITE}/help/privacy/`, center: `${SITE}/help/`, bug: `${SITE}/help/contact/?from=app&type=bug`, question: `${SITE}/help/contact/?from=app&type=question`, connect: `${SITE}/help/connect-your-ais/`, limits: `${SITE}/help/usage-and-limits/` };
const screenNow = () => S?.game ? `game · ${S.game.goal || 'browser'} · ${root.dataset.tab || 'game'}${S.busy ? ' · building' : ''}` : `start · ${root.dataset.step || 'home'}`;
const b64 = s => { let b = ''; for (const c of new TextEncoder().encode(s)) b += String.fromCharCode(c); return btoa(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
// The details ride in the #fragment, which a browser never sends to any server. The form shows them and lets the person untick them.
async function bugUrl() { const r = await fetch('/do/diag', { method: 'POST', headers: { 'x-rage': TOKEN, 'content-type': 'application/json' }, body: JSON.stringify({ screen: screenNow() }) }).then(x => x.json()).catch(() => null); return HELP.bug + (r?.d ? '#d=' + b64(JSON.stringify(r.d)) : ''); }
/* ---------- updates: a quiet note in the sidebar; the Mac app swaps the files ---------- */
let failTold = false;
// The Usage row's icon when no AI is connected yet, so the four rows under Your AIs line up.
function gauge() { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.classList.add('rowi'); s.innerHTML = '<path d="M4 16a8 8 0 0116 0M12 16l3.5-4.5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>'; return s; }
function updateNote() {
  const u = S?.update, o = u?.offer, b = $('updb'), ready = !!o?.ready;
  b.hidden = !ready; if (!ready) document.querySelector('.umenu')?.remove();
  if (ready) { b.querySelector('span').textContent = S.building ? 'Update ready' : 'Update ready · Restart'; b.title = [`Rage Prompt ${o.version}`, ...(o.notes || [])].join('\n'); }
  if (u?.failed && !failTold) { failTold = true; toast(`The update to ${u.failed.version} didn’t start, so Rage Prompt went back to ${u.failed.back || 'the version before'}.`); go('updateSeen'); }
  const m = document.querySelector('.umenu'); if (m) m.querySelector('.ugo').disabled = !!S.building, m.querySelector('.ugo').textContent = S.building ? 'Restart after this build' : 'Restart now';
}
// Words that differ on Windows. The page runs on the same machine as the app, so the browser's own system says which.
const WIN = /Windows/.test(navigator.userAgent);
const sys = t => !WIN ? t : String(t).replace(/this Mac’s Keychain/g, 'Windows Credential Manager').replace(/this Mac/g, 'this PC').replace(/Show in Finder/g, 'Show in Explorer');
async function updateNow() {
  const r = await go('updateNow'); if (!r) return;
  if (!r.ok) return toast(r.why);
  if (r.restarting) { toast('Updating Rage Prompt…'); return backSoon(); } // Windows: the launcher swaps the program and starts it again
  if (root.dataset.shell === 'mac') { toast('Updating Rage Prompt…'); window.webkit.messageHandlers.shell.postMessage('update'); }
  else toast('Quit Rage Prompt and open it again to update');
}
// Reload once the engine answers again (after a restart), for up to a minute.
function backSoon(t = 0) { setTimeout(() => fetch('/', { cache: 'no-store' }).then(r => r.ok ? location.reload() : backSoon(t + 1), () => t < 60 ? backSoon(t + 1) : toast('Rage Prompt didn’t come back. Open it again from the Start menu')), 1000); }
function updateMenu(at) {
  document.querySelector('.gmenu')?.remove();
  const o = S.update.offer, close = () => { m.remove(); at.setAttribute('aria-expanded', 'false'); removeEventListener('pointerdown', away, true); removeEventListener('keydown', esc, true); };
  const away = e => { if (!m.contains(e.target) && !at.contains(e.target)) close(); }, esc = e => { if (e.key === 'Escape') { close(); at.focus(); } };
  const auto = h('input', { type: 'checkbox', checked: S.update.auto, onchange: () => go('updateAuto', { on: auto.checked }) });
  const m = h('div', { className: 'gmenu umenu', role: 'dialog', ariaLabel: 'Update' },
    h('p', { className: 'uh', textContent: `Rage Prompt ${o.version} is ready` }),
    o.notes?.length ? h('ul', {}, ...o.notes.map(n => h('li', { textContent: n }))) : '',
    h('label', { className: 'uauto' }, auto, h('span', { textContent: 'Update automatically when I quit' })),
    h('div', { className: 'urow' }, h('button', { type: 'button', className: 'ghost', textContent: 'Later', onclick: close }), h('button', { type: 'button', className: 'pill ugo', onclick: () => { close(); updateNow(); } })),
    h('p', { className: 'hver', textContent: `You have ${S.update.current}. Your games and settings stay as they are.` }));
  document.body.append(m); at.setAttribute('aria-expanded', 'true'); updateNote();
  const r = at.getBoundingClientRect(); m.style.left = Math.max(8, Math.min(r.left, innerWidth - m.offsetWidth - 8)) + 'px'; m.style.top = Math.max(8, r.top - m.offsetHeight - 6) + 'px';
  addEventListener('pointerdown', away, true); addEventListener('keydown', esc, true); m.querySelector('.ugo:not(:disabled), .ghost')?.focus();
}
$('updb').onclick = e => { if (document.querySelector('.umenu')) return document.querySelector('.umenu').remove(), e.currentTarget.setAttribute('aria-expanded', 'false'); updateMenu(e.currentTarget); };
// The Mac app's "Check for Updates…" menu item.
window.rageUpdate = async () => {
  const r = await go('updateCheck'); if (!r) return;
  if (!r.on) return toast('This copy of Rage Prompt doesn’t update itself');
  if (r.offer?.ready) return setTimeout(() => updateMenu($('updb')), 50);
  if (r.problem) return toast('Couldn’t get the update. Rage Prompt will try again later');
  toast(r.offer ? `Getting Rage Prompt ${r.offer.version}…` : `Rage Prompt ${S?.version || ''} is up to date`);
};
// Which help page was opened (its name only), for the anonymous stats.
document.addEventListener('click', e => { const a = e.target.closest?.('a[href^="https://rageprompt.si/help"]'); if (!a) return; const page = new URL(a.href).pathname.split('/').filter(Boolean)[1] || 'help'; go('stat', { event: 'help_opened', page }); }, true);
window.rageHelpUrl = k => { go('stat', { event: 'help_opened', page: k === 'bug' || k === 'question' ? 'contact' : 'help' }); return k === 'bug' ? bugUrl() : HELP[k] || HELP.center; }; // the Mac app's Help menu asks for these
window.rageHelp = k => { if (k === 'keys') helpMenu($('helpb'), true); };
const extLink = (text, href, cls = '') => h('a', { role: 'menuitem', href, target: '_blank', rel: 'noopener', className: cls, textContent: text });
function helpMenu(at, keys = false) {
  document.querySelector('.gmenu')?.remove();
  const close = () => { m.remove(); at.setAttribute('aria-expanded', 'false'); removeEventListener('pointerdown', away, true); removeEventListener('keydown', esc, true); };
  const away = e => { if (!m.contains(e.target) && e.target !== at && !at.contains(e.target)) close(); }, esc = e => { if (e.key === 'Escape') { close(); at.focus(); } };
  const mac = root.dataset.shell === 'mac';
  const KEYS = [['Enter', 'Send'], ['Shift Enter', 'New line'], ['Esc', 'Close a menu or popup'], ...(mac ? [['⌘ R', 'Reload'], ['⌃ ⌘ F', 'Full screen'], ['⌘ Q', 'Quit']] : [])];
  const bug = extLink('Report a bug', HELP.bug); bugUrl().then(u => { bug.href = u; });
  const list = h('div', { className: 'hkeys' }, ...KEYS.map(([k, t]) => h('div', {}, h('span', { textContent: t }), h('kbd', { textContent: k })))); list.hidden = !keys;
  const kb = h('button', { type: 'button', role: 'menuitem', className: 'hkb', textContent: 'Keyboard shortcuts', onclick: () => { list.hidden = !list.hidden; kb.setAttribute('aria-expanded', !list.hidden); place(); } }); kb.setAttribute('aria-expanded', keys);
  const share = h('input', { type: 'checkbox', checked: S?.stats !== false, onchange: () => go('statsSet', { on: share.checked }) });
  const stats = h('div', { className: 'hstats' }, h('label', {}, share, h('span', { textContent: 'Share anonymous usage stats' })),
    h('p', {}, 'Counts like app opens and builds, never your prompts, games or accounts. ', h('a', { href: HELP.privacy, target: '_blank', rel: 'noopener', textContent: 'What’s sent' })));
  const m = h('div', { className: 'gmenu hmenu', role: 'menu' }, extLink('Help centre', HELP.center), bug, extLink('Ask a question or send feedback', HELP.question), h('i', { className: 'hsep' }), kb, list, stats, h('p', { className: 'hver', textContent: `Rage Prompt ${S?.version || ''} beta`.replace('  ', ' ') }));
  m.addEventListener('click', e => { if (e.target.closest('a')) setTimeout(close, 0); });
  document.body.append(m); at.setAttribute('aria-expanded', 'true');
  const place = () => { const r = at.getBoundingClientRect(), above = r.top - m.offsetHeight - 6; m.style.left = Math.max(8, Math.min(r.left, innerWidth - m.offsetWidth - 8)) + 'px'; m.style.top = (above > 8 ? above : Math.min(r.bottom + 6, innerHeight - m.offsetHeight - 8)) + 'px'; };
  place(); addEventListener('pointerdown', away, true); addEventListener('keydown', esc, true); (keys ? kb : m.querySelector('a'))?.focus();
}

/* ---------- rage: how angry is this sentence ---------- */
function measure(t) {
  const l = t.replace(/[^a-z]/gi, ''), caps = l.length > 4 ? l.replace(/[^A-Z]/g, '').length / l.length : 0;
  const n = re => (t.match(re) || []).length;
  return Math.min(1, (caps > .4 ? caps * .5 : 0) + n(/\b\w*(fuck|shit|bollocks|cunt|arse|damn|bastard|crap)\w*\b/gi) * .2 + n(/!/g) * .07 + n(/\b(now|again|wtf|still|broken|wrong|useless|why|rubbish|garbage|slop|worst|never|fired)\b/gi) * .08);
}
let rage = 0, vel = 0, want = 0, hang = 0, last = -1;
(function heat() {
  if (hang > 0) hang *= .993; const goal = Math.max(want, hang < .03 ? 0 : hang);
  vel = (vel + (goal - rage) * .05) * .78; rage = Math.max(0, Math.min(1.05, rage + vel)); const r = Math.min(1, rage);
  if (Math.abs(r - last) > .002) { last = r; root.style.setProperty('--rage', r.toFixed(3)); Lines.rage(r); root.classList.toggle('maxed', r > .82); }
  requestAnimationFrame(heat);
})();
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const move = (el, frames, ms, easing = 'cubic-bezier(.2,.8,.2,1)') => { if (!calm && el) el.animate(frames, { duration: ms, easing }); };
// The screen splits along a slash and opens onto the finished game.
function slash() { if (calm) return; const c = $('cut'); c.hidden = false; c.className = ''; void c.offsetWidth; c.className = 'on'; setTimeout(() => { c.hidden = true; }, 1000); }
const name = id => S.seats[id]?.name || { chatgpt: 'ChatGPT', grok: 'Grok' }[id] || id; // older chats name a company, not a model
function plan() {
  if (!S) return; const box = $('say'), t = box.value;
  box.placeholder = ear ? 'Listening' : S.busy ? 'Cut in whenever you like' : S.game ? 'Tell them what to change' : 'Describe your game in your own words. Your job is to prompt, our job is to build.'; box.style.height = 'auto'; box.style.height = box.scrollHeight + 'px';
  want = measure(t);
}
$('say').addEventListener('input', () => { plan(); Lines.hit(.05 + want * .25); });
$('say').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('yell').requestSubmit(); } });
async function yell(text, r = Math.max(measure(text), loud)) {
  if (!text.trim()) { $('say').focus(); return; }
  hang = Math.min(1, r * 1.05); $('broke').hidden = true; Lines.hit(.3 + r); Lines.burst(); move(document.querySelector('.box'), [{ transform: 'none' }, { transform: `scale(${.985 - r * .02})`, offset: .25 }, { transform: 'none' }], 320); move(document.querySelector('#home .hood'), [{ scale: 1 }, { scale: 1.5, offset: .2 }, { scale: 1 }], 420);
  return go('yell', { text, rage: r, goal: goal?.key, ...(S?.game ? {} : crew || {}) });
}
$('yell').addEventListener('submit', async e => {
  e.preventDefault(); const t = $('say').value;
  if (S && !S.game && !crew?.team.some(m => S.seats[m.seat]?.usable)) { crew = null; return step(); }
  if (S?.game && !S.team.some(m => S.seats[m.seat]?.usable)) return openHire();
  if (!t.trim()) return $('say').focus();
  if (rage > .5) { const f = document.querySelector('#home .rf'); f.classList.remove('slam'); void f.getBoundingClientRect(); f.classList.add('slam'); setTimeout(() => f.classList.remove('slam'), 1500); }
  const away = S?.building && S.building !== S.game?.slug; // another game is mid-build: this waits its turn
  const sent = yell(t); hush(); $('say').value = ''; plan(); // the box is yours again straight away
  if (away) sent.then(r => r && toast('Queued. It starts when the other game is done'));
  if (!await sent && !$('say').value) { $('say').value = t; plan(); }
});

/* ---------- talking instead of typing. Shouting counts as rage ---------- */
const Hear = window.SpeechRecognition || window.webkitSpeechRecognition; let ear = null, loud = 0;
function hush() { const e = ear; ear = null; loud = 0; if (!e) return; if (e.server) go('hear', { on: false }); if (e.rec) { e.rec.onend = null; try { e.rec.stop(); } catch {} } e.stream?.getTracks().forEach(t => t.stop()); e.ctx?.close(); $('mic').setAttribute('aria-pressed', 'false'); $('mic').ariaLabel = 'Speak'; root.classList.remove('listening'); plan(); }
// The app's own ears: this computer turns speech into words, then the player's first AI tidies them.
let said = null;
const EAR_ERR = { 'dictation-off': 'Speaking needs Dictation switched on. Open System Settings, Keyboard, and turn on Dictation', 'mic-blocked': 'Rage Prompt isn\u2019t allowed to use the microphone. Turn it on in System Settings, Privacy & Security, Microphone', 'speech-blocked': 'Rage Prompt isn\u2019t allowed to turn speech into words. Turn it on in System Settings, Privacy & Security, Speech Recognition', 'no-mic': 'No microphone found', 'on-device': 'This Mac can\u2019t turn speech into words by itself yet. Turn on Dictation in System Settings, Keyboard', language: 'Speaking isn\u2019t available in your language yet' };
function earOn() {
  const box = $('say'), me = ear = { server: true }; said = { base: box.value.trim() ? box.value.trim() + ' ' : '', heard: '' }; root.classList.remove('tidying');
  $('mic').setAttribute('aria-pressed', 'true'); $('mic').ariaLabel = 'Stop listening'; root.classList.add('listening'); plan();
  go('hear', { on: true, lang: navigator.language }).then(r => { if (!r && ear === me) hush(); });
}
function hearing(d) {
  const box = $('say');
  if (d.level !== undefined) { if (!ear?.server) return; $('mic').style.setProperty('--lvl', d.level.toFixed(2)); loud = Math.max(loud * .9, Math.min(1, Math.max(0, d.level - .45) * 2)); want = Math.max(measure(box.value), loud); return; }
  if (d.text !== undefined && said) { said.heard = d.text; box.value = said.base + d.text; plan(); Lines.hit(.06); }
  if (d.error) toast(EAR_ERR[d.error] || 'Couldn\u2019t hear that. Try again');
  if (d.end && ear?.server) hush();
  if (d.tidying && said?.heard) root.classList.add('tidying');
  if (d.tidied !== undefined) { root.classList.remove('tidying'); if (said && box.value === said.base + d.heard && d.tidied !== d.heard) { box.value = said.base + d.tidied; plan(); box.classList.remove('fresh'); void box.offsetWidth; box.classList.add('fresh'); } said = null; }
}
async function listen() {
  if (ear) return hush();
  if (S?.ears) return earOn();
  if (!Hear) return toast('Speaking works in Chrome, Edge and Safari. Open Rage Prompt there');
  const rec = new Hear(), me = ear = { rec }, box = $('say'); let base = box.value.trim(), heard = false; if (base) base += ' ';
  rec.lang = navigator.language; rec.continuous = true; rec.interimResults = true;
  try { if (Hear.available && await Hear.available({ langs: [rec.lang], processLocally: true }) === 'available') rec.processLocally = true; } catch {}
  if (ear !== me) return;
  rec.onresult = e => { if (ear !== me) return; heard = true; let live = ''; for (let i = e.resultIndex; i < e.results.length; i++) { const t = e.results[i][0].transcript.trim(); if (e.results[i].isFinal) base += t + ' '; else live += t + ' '; } box.value = (base + live).trimStart(); plan(); Lines.hit(.06); };
  rec.onerror = e => { if (e.error === 'no-speech' || e.error === 'aborted') return; hush(); toast(e.error === 'not-allowed' ? 'The microphone is blocked here. Allow it, or open Rage Prompt in Chrome' : e.error === 'audio-capture' ? 'No microphone found' : e.error === 'network' || e.error === 'service-not-allowed' ? "This window can't turn speech into text. Open Rage Prompt in Chrome or Safari" : "Couldn't hear that. Try again"); };
  rec.onend = () => { if (ear === me) { try { rec.start(); } catch { hush(); } } }; // pauses for breath are fine
  $('mic').setAttribute('aria-pressed', 'true'); $('mic').ariaLabel = 'Stop listening'; root.classList.add('listening'); plan();
  try { rec.start(); } catch { hush(); return; }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true }); if (ear !== me) return stream.getTracks().forEach(t => t.stop());
    me.stream = stream; const ctx = me.ctx = new AudioContext(), an = ctx.createAnalyser(), d = new Uint8Array(256); an.fftSize = 512; ctx.createMediaStreamSource(stream).connect(an);
    (function level() { if (ear !== me) return; an.getByteTimeDomainData(d); const v = Math.sqrt(d.reduce((s, x) => s + (x - 128) ** 2, 0) / d.length) / 128; $('mic').style.setProperty('--lvl', Math.min(1, v * 5).toFixed(2)); loud = Math.max(loud * .985, Math.min(1, Math.max(0, v - .14) * 3.2)); want = Math.max(measure(box.value), loud); requestAnimationFrame(level); })();
  } catch {}
}
$('mic').onclick = listen;
if (WIN) $('mic').classList.add('off'); // the microphone comes later on Windows

/* ---------- the table ---------- */
const JOB = { plan: 'Planning', think: 'Thinking it over', talk: 'Answering', build: 'Building', fix: 'Fixing', test: 'Waiting', check: 'Checking' };
function row(id, text) {
  const w = h('div', { className: 'who' }, aiFace(id, tint(id), 16), h('b', { textContent: name(id) }), h('span', { textContent: text }));
  w.style.setProperty('--c', tint(id)); w.classList.toggle('off', !S.seats[id].usable); return w;
}
const roleName = r => S.roles[r]?.name || r;
const myTeam = () => S.game ? S.team : crew?.team || [];
function drawTable() {
  fuel(S.accounts);
  const t = myTeam(), seats = [...new Set(t.map(m => m.seat))];
  const lost = id => !S.accounts.find(a => a.id === S.seats[id]?.account)?.signedIn;
  $('team').replaceChildren(...seats.map(id => { const f = aiFace(id, tint(id), 16); if (lost(id)) f.classList.add('lost'); return f; }), h('span', { className: 'tlabel', textContent: seats.length ? `Team of ${seats.length}` : 'Team' })); $('team').ariaLabel = seats.length ? `Team of ${seats.length}` : 'Team'; // the words hide when the row is narrow; the faces stay
  $('team').title = t.map(m => `${roleName(m.role)}: ${name(m.seat)}${lost(m.seat) ? ' (reconnect ' + (S.accounts.find(a => a.id === S.seats[m.seat]?.account)?.name || 'it') + ')' : ''}`).join('\n');
  const b = S.busy, l = $('live'); l.hidden = !b;
  if (b) { l.replaceChildren(aiFace(b.who, tint(b.who), 16), `${name(b.who)} · ${b.act || JOB[b.phase] || 'Working'}`); }
}
const acct = id => S.accounts.find(a => a.id === S.seats[id].account);
/* ---------- usage: what each AI's own tool reports, never a guess ---------- */
const when = ms => { const d = new Date(ms), now = Date.now(), t = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }).replace(/\s/g, '').toLowerCase(); return ms - now < 20 * 3600e3 ? t : ms - now < 6 * 864e5 ? `${d.toLocaleDateString([], { weekday: 'short' })} ${t}` : d.toLocaleDateString([], { month: 'short', day: 'numeric' }); };
const left = l => Math.max(0, Math.round((1 - l.used) * 100)), worst = a => a.limits?.length ? a.limits.reduce((x, y) => y.used > x.used ? y : x) : null;
const level = p => p < 15 ? 'red' : p < 30 ? 'amber' : '';
function bar(l) { const p = left(l), i = h('i'), b = h('span', { className: 'bar ' + level(p) }, i); i.style.width = p + '%'; return b; }
// The sidebar: one calm row per connected AI, like the games list. A ring shows what is left of its tightest limit.
// Test view only: open the app with #fake-usage to see every account connected, with made-up figures.
const FAKE = () => { const H = 3600e3, n = Date.now(); return [
  { id: 'claude', name: 'Claude', installed: true, signedIn: true, tier: 'Max 5x', limits: [{ name: '5-hour', used: .91, resetsAt: n + 2 * H }, { name: 'Weekly', used: .22, resetsAt: n + 80 * H }, { name: 'Weekly, Opus', used: .47, resetsAt: n + 80 * H }, { name: 'seven day overage included', used: .1, resetsAt: n + 80 * H }], limitsAt: n },
  { id: 'chatgpt', name: 'ChatGPT', installed: true, signedIn: true, tier: 'Free', limits: [{ name: 'Monthly', used: .04, resetsAt: n + 700 * H }], limitsAt: n - 40 * 60e3 },
  { id: 'grok', name: 'Grok', installed: true, signedIn: true, limits: [] },
  { id: 'gemini', name: 'Gemini', installed: true, signedIn: true, key: true, limits: [] },
  { id: 'deepseek', name: 'DeepSeek', installed: true, signedIn: true, key: true, balance: '$4.21 credit left', limits: [] }]; };
// Test and marketing views. Flags join with +, e.g. #demo+fake-build. #demo: Claude on a paid plan and ChatGPT on a free one, both with plenty left; the rest not connected yet.
const HASH = new Set(location.hash.slice(1).split('+'));
const fakeUsage = HASH.has('fake-usage') || HASH.has('demo');
const DEMO = () => { const H = 3600e3, n = Date.now(); return [
  { id: 'claude', name: 'Claude', installed: true, signedIn: true, tier: 'Max 5x', limits: [{ name: '5-hour', used: .29, resetsAt: n + 3 * H }, { name: 'Weekly', used: .34, resetsAt: n + 80 * H }, { name: 'Weekly, Opus', used: .22, resetsAt: n + 80 * H }], limitsAt: n },
  { id: 'chatgpt', name: 'ChatGPT', installed: true, signedIn: true, tier: 'Free', limits: [{ name: 'Monthly', used: .31, resetsAt: n + 400 * H }], limitsAt: n - 20 * 60e3 },
  { id: 'grok', name: 'Grok', installed: true, signedIn: false, join: 'https://accounts.x.ai/', limits: [] },
  { id: 'gemini', name: 'Gemini', installed: true, signedIn: false, key: true, join: 'https://aistudio.google.com/apikey', limits: [] },
  { id: 'deepseek', name: 'DeepSeek', installed: true, signedIn: false, key: true, join: 'https://platform.deepseek.com/', limits: [] }]; };
// The sidebar: one quiet Usage row however many AIs are connected. Only an AI near its limit is named.
function fuel(list) {
  S.accounts = list = HASH.has('demo') ? DEMO() : fakeUsage ? FAKE() : list;
  const on = list.filter(a => a.installed && a.signedIn), mine = a => a.emptyUntil > Date.now() ? 0 : worst(a) ? left(worst(a)) : null;
  const low = on.map(a => ({ a, p: mine(a) })).filter(x => x.p != null && level(x.p)).sort((x, y) => x.p - y.p), busy = S.busy && S.seats[S.busy.who]?.account;
  const tip = on.length ? on.map(a => `${a.name}: ${mine(a) == null ? (a.balance || '—') : mine(a) + '% left'}`).join(' · ') : 'No AIs connected';
  const faces = !on.length ? gauge() : h('i', { className: 'stack' }, ...on.slice(0, 4).map(a => h('i', { className: 'fc' + (a.id === busy ? ' busy' : '') }, aiFace(a.id, seatTint(a.id), 14))));
  const b = h('button', { type: 'button', className: 'item usage', ariaLabel: `Usage. ${tip}`, onclick: () => usagePanel() }, faces, h('span', { className: 'nm', textContent: 'Usage' }),
    low.length ? h('small', { className: 'pc ' + level(low[0].p), textContent: `${low[0].a.name} ${low[0].p}%` }) : null,
    low.length ? h('i', { className: 'low ' + level(low[0].p) }) : null);
  b.dataset.tip = low.length ? `${low.map(x => `${x.a.name}: ${x.p}% left`).join(' · ')}. Click for details.` : `Usage · ${tip}`;
  $('names').replaceChildren(b);
  if ($('use').open) usagePanel(true);
}
let openAcct = null; // which accounts are expanded in the Usage sheet (all start closed each time it opens)
const LABEL = n => /overage|extra/i.test(n) ? 'Extra usage' : /^[a-z_ ]+$/.test(n) ? n.replace(/_/g, ' ').replace(/^./, c => c.toUpperCase()) : n;
const tone = p => p < 10 ? 'red' : p < 25 ? 'amber' : '';
function slim(p) { const i = h('i'), b = h('span', { className: 'ubar ' + (p == null ? 'none' : tone(p)) }, i); i.style.width = (p ?? 0) + '%'; return b; }
async function usagePanel(again) {
  if (!again && !$('use').open) openAcct = null; // each opening starts with the tightest account open
  const r = await go('usage'); if (!r) return;
  const JOBN = { ...Object.fromEntries(Object.entries(S.roles).map(([k, v]) => [k, v.name])), mic: 'Tidying speech', teammate: 'Answering' };
  const accts = S.accounts.filter(a => a.installed && a.signedIn), pctOf = a => a.emptyUntil > Date.now() ? 0 : worst(a) ? left(worst(a)) : null;
  if (!openAcct) openAcct = new Set();
  const row = (label, p, right, sub) => h('div', { className: 'urow' }, h('span', { className: 'ul' }, h('span', { className: 'un', textContent: label, title: label }), sub ? h('small', { textContent: sub }) : ''), slim(p), h('b', { className: p == null ? 'dim' : tone(p), textContent: right }));
  const quiet = t => h('p', { className: 'uq', textContent: t });
  const turns = x => `${x?.turns || 0} AI turn${x?.turns === 1 ? '' : 's'}, ${Math.round(x?.mins || 0)} min`;
  const sections = accts.map(a => {
    const c = seatTint(a.id), p = pctOf(a), t = r.today[a.id], w = r.week[a.id], lim = a.limits || [];
    const own = lim.filter(l => l.name.includes(',')), shared = lim.filter(l => !l.name.includes(','));
    const models = Object.values(S.seats).filter(s => s.account === a.id).map(m => ({ m, l: own.find(l => new RegExp(`\\b${l.name.split(',')[1].trim()}\\b`, 'i').test(m.name)) })).filter(x => x.l);
    const hit = !a.key && (a.emptyUntil > Date.now() || shared.some(l => left(l) <= 0)), back = Math.min(...[a.emptyUntil > Date.now() ? a.emptyUntil : Infinity, ...shared.filter(l => left(l) <= 0 && l.resetsAt).map(l => l.resetsAt)]);
    const body = h('div', { className: 'ubody', id: 'u-' + a.id }, h('div', { className: 'uin' },
      hit ? h('p', { className: 'uhit', textContent: `You’ve hit this plan’s limit. ${isFinite(back) ? `It resets ${back - Date.now() < 20 * 3600e3 ? 'at' : 'on'} ${when(back)}, or connect` : 'Connect'} another AI to keep building.` }) : '',
      ...(a.key ? [row('Credit left', null, a.balance ? a.balance.replace(/ credit left$/, '') : '—'), ...(a.spent ? [row('Spent', null, a.spent)] : [])]
        : shared.length ? shared.map(l => row(LABEL(l.name), left(l), `${left(l)}% left`, l.resetsAt ? 'Resets ' + when(l.resetsAt) : '')) : [quiet('Not reported yet. It appears after this AI’s next turn.')]),
      h('p', { className: 'mh', textContent: 'Models' }),
      ...(models.length ? models.map(({ m, l }) => row(m.name, left(l), `${left(l)}% left`, l.resetsAt ? 'Resets ' + when(l.resetsAt) : '')) : []),
      models.length && models.length < Object.values(S.seats).filter(s => s.account === a.id).length ? quiet('Other models share the limits above.') : '',
      !models.length ? quiet(`${a.name} doesn’t report use per model.`) : '',
      h('div', { className: 'ut' }, ...((t?.turns || 0) === (w?.turns || 0) && Math.round(t?.mins || 0) === Math.round(w?.mins || 0) ? [h('p', { textContent: `Today and this week: ${turns(t)}` })] : [h('p', { textContent: `Today: ${turns(t)}` }), h('p', { textContent: `This week: ${turns(w)}` })]))));
    const isOpen = openAcct.has(a.id);
    const head = h('button', { type: 'button', className: 'uhead', ariaExpanded: String(isOpen), onclick: () => { const on = head.getAttribute('aria-expanded') !== 'true'; head.setAttribute('aria-expanded', on); sec.classList.toggle('open', on); on ? openAcct.add(a.id) : openAcct.delete(a.id); } },
      aiFace(a.id, c, 16), h('b', { textContent: a.name }), h('span', { className: 'plan', textContent: a.key ? 'Your key' : a.tier ? `${a.tier} plan` : '' }),
      a.key ? h('span', { className: 'ubar none' }) : slim(p), h('b', { className: 'hp ' + (p == null ? 'dim' : tone(p)), textContent: a.key ? (a.balance ? a.balance.replace(/ credit left$/, '') : '—') : p == null ? '—' : `${p}%` }), CHEV(1));
    head.setAttribute('aria-controls', 'u-' + a.id); head.style.setProperty('--c', c);
    const sec = h('section', { className: 'uacc' + (isOpen ? ' open' : '') }, head, body); return sec;
  });
  const times = accts.map(a => a.limitsAt).filter(Boolean), asof = times.length ? h('p', { className: 'asof2', textContent: `As of ${when(Math.min(...times))}` }) : '';
  const list = (o, name) => Object.entries(o).filter(([, n]) => n).sort((a, b) => b[1] - a[1]).map(([k, n]) => h('li', {}, h('span', { textContent: name(k) }), h('b', { textContent: n })));
  const roles = list(r.roles, k => JOBN[k] || k), games = r.games.map(g => h('li', {}, h('span', { textContent: g.name }), h('b', { textContent: g.turns })));
  $('usebody').replaceChildren(asof, h('div', { className: 'uaccs' }, ...sections),
    h('div', { className: 'split' }, h('section', {}, h('h3', { textContent: 'Used this session, by role' }), roles.length ? h('ul', { className: 'count' }, ...roles) : h('p', { className: 'hint', textContent: 'Nothing used yet' })),
      h('section', {}, h('h3', { textContent: 'Used this session, by game' }), games.length ? h('ul', { className: 'count' }, ...games) : h('p', { className: 'hint', textContent: 'Nothing used yet' }))),
    h('p', { className: 'hint fine' }, 'These numbers come from each AI’s own app, never guessed. A dash means it doesn’t say. ', h('a', { className: 'hlink', href: HELP.limits, target: '_blank', rel: 'noopener', textContent: 'About limits' })));
  if (!again && !$('use').open) $('use').showModal();
}
$('use').addEventListener('click', e => { if (e.target !== $('use')) return; const r = $('use').getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) $('use').close(); }); // a click outside closes it

// The top of every thread: which game this is, where it plays, when it started. Quiet, so a short chat doesn't look empty.
// For builds saved before receipts recorded fixes: a Tester's 'Wants a fix' since the player's last message
// counts as done only if a builder answered after it.
// A keyboard-only fix never blocks a phone game, so it shows as a quiet note, not 'Wants a fix'.
const keysOnly = m => m.verdict === 'fix' && S.game?.goal === 'phone' && /keyboard|\bkeys?\b/i.test(m.text) && !/touch|tap|screen|cut off|overlap/i.test(m.text);
function pastFix(m) {
  const ms = S.game?.messages || [], i = ms.indexOf(m); let ask = null, done = false;
  for (let j = i - 1; j >= 0 && ms[j].who !== 'you'; j--) { if (ms[j].verdict === 'fix') { ask = ms[j]; done = ms.slice(j + 1, i).some(x => x.who !== 'room' && x.who !== 'you' && !x.verdict && !x.receipt); break; } }
  if (ask && S.game?.goal === 'phone' && /keyboard|\bkeys?\b/i.test(ask.text) && !/touch|tap|screen|cut off|overlap/i.test(ask.text)) return null; // keyboard-only never blocks a phone game
  return ask ? { done, what: ask.text || '' } : null;
}
function threadHead(g) {
  const what = g.goal === 'phone' ? 'Built for phones: portrait, touch only' : g.goal === 'roblox' ? 'Built for Roblox' : 'Plays in any browser';
  return h('div', { className: 'thead', ariaHidden: 'true' }, h('small', { textContent: `${what} · started ${new Date(g.made || g.saves?.[0]?.at || Date.now()).toLocaleDateString([], { day: 'numeric', month: 'short' })}` }));
}
/* ---------- Phone game: the preview is a real phone-sized screen, scaled to fit ---------- */
let orient = 'portrait';
const PHONE = { portrait: [390, 844], landscape: [844, 390] };
// Phone mode is its own layout: the controls and the build status live in a dock under the phone, never over the game.
const DOCKED = ['strip', 'broke', 'orient', 'restart', 'full', 'pop'], home0 = {};
let docked = false;
function device() {
  floatApply(); // a floating game keeps its controls in its own small bar, never in the dock under the phone
  const on = S?.game?.goal === 'phone' && !phone.matches, dockOn = on && !root.dataset.float, was = docked;
  if (on) root.dataset.device = orient; else delete root.dataset.device; $('orient').hidden = !on; $('dock').hidden = !dockOn;
  if (dockOn && !was) { const tools = h('div', { className: 'dtools' }); DOCKED.forEach(id => { const e = $(id); home0[id] ??= [e.parentNode, e.nextSibling]; }); $('dock').replaceChildren($('strip'), $('broke'), tools); tools.append($('orient'), $('restart'), $('full'), $('pop')); }
  if (!dockOn && was) DOCKED.slice().reverse().forEach(id => { const [p, n] = home0[id]; p.insertBefore($(id), n && n.parentNode === p ? n : null); });
  docked = dockOn; fit(); if (root.dataset.float) place();
}
function fit() { // the iframe keeps its real phone size; only its picture is scaled
  if (!root.dataset.device) return;
  if (root.dataset.float) { // floating: the phone fills the small window
    const [w, hgt] = PHONE[orient], st = document.querySelector('.stage'), sw = parseFloat($('play').style.getPropertyValue('--fw')) || st.clientWidth, sh = (parseFloat($('play').style.getPropertyValue('--fh')) || st.clientHeight + FL.BAR) - FL.BAR;
    root.style.setProperty('--fit', Math.min((sh - 20) / hgt, (sw - 20) / w).toFixed(4)); return;
  }
  const [w, hgt] = PHONE[orient], main = document.querySelector('main').clientWidth, st = document.querySelector('.stage');
  const room = orient === 'portrait' ? null : Math.round(main * .62);
  const sh = st.clientHeight || innerHeight - 140, s = Math.min(2, (sh - 40) / hgt, room ? (room - 32) / w : 2, ((main - 360) * .5 - 48) / w);
  root.style.setProperty('--fit', s.toFixed(4)); root.style.setProperty('--pw', Math.round(w * s + 24) + 'px'); const sr = st.getBoundingClientRect(), mt = document.querySelector('main').getBoundingClientRect().top; root.style.setProperty('--ptop', Math.round(sr.top - mt + (sh - hgt * s) / 2) + 'px'); root.style.setProperty('--pbot', Math.round(innerHeight - (sr.top + (sh + hgt * s) / 2)) + 'px');
}
$('orient').onclick = () => {
  orient = orient === 'portrait' ? 'landscape' : 'portrait'; const next = orient === 'portrait' ? 'Landscape' : 'Portrait';
  $('orient').ariaLabel = $('orient').title = next; $('orient').setAttribute('aria-pressed', orient === 'landscape');
  $('orient').querySelector('rect').setAttribute('x', orient === 'portrait' ? 7 : 3); $('orient').querySelector('rect').setAttribute('y', orient === 'portrait' ? 3 : 7);
  $('orient').querySelector('rect').setAttribute('width', orient === 'portrait' ? 10 : 18); $('orient').querySelector('rect').setAttribute('height', orient === 'portrait' ? 18 : 10);
  device();
};
addEventListener('resize', fit); new ResizeObserver(() => fit()).observe(document.querySelector('.stage'));

/* ---------- the stage ---------- */
const frame = $('game');
// Coming back to a game: pick its build up exactly where it is, straight away, from what the server kept.
function rejoin() {
  const b = S.busy?.live ? S.busy : S.last; if (!b) return;
  bench.seed(b); if (!S.busy) bench.busy(null);
  if (S.game && !S.game.ready && S.busy.live.files.length && !peek.on()) peek.load(`${GAME}/${S.game.slug}/`, stage);
}
// The last saved picture of the game sits behind the preview, so the stage is never blank while it loads.
function poster() { const t = S?.game?.cover?.wide || S?.game?.saves.findLast(s => s.thumb)?.thumb; document.querySelector('.stage').style.backgroundImage = t ? `url("/thumb/${t}")` : ''; }
function load() { if (S?.game?.goal === 'roblox') { frame.removeAttribute('src'); document.querySelector('.stage').style.backgroundImage = ''; return; } poster(); if (!S?.game?.ready) { frame.removeAttribute('src'); return; } frameUp = false; errorSeen = ''; $('broke').hidden = true; frame.src = `${GAME}/${S.game.slug}/?${Date.now()}`; waitFrame(); }
// The preview stays hidden until the game has drawn, so there's no white flash. Instead the stage says, quietly, what is going on:
// loading, nothing to play yet, no AI connected, or a game that didn't start.
let frameWait = 0, frameFailed = false;
function waitFrame() { clearTimeout(frameWait); frameFailed = false; frameWait = setTimeout(() => { if (!frameUp) { frameFailed = true; stageNote(); } }, 15000); stageNote(); }
function frameShown() { clearTimeout(frameWait); frameUp = true; frameFailed = false; stageNote(); }
frame.addEventListener('load', () => { if (frame.getAttribute('src')) setTimeout(() => { if (!frameUp) frameShown(); }, 1500); }); // a game without the probe still shows
function stageNote() {
  const n = $('stagenote'), b = n.querySelector('button'), g = S?.game, st = document.querySelector('.stage');
  const say = (text, label, act) => { n.querySelector('p').textContent = text; b.hidden = !label; b.textContent = label || ''; b.onclick = act || null; n.hidden = false; };
  const loading = !!frame.getAttribute('src') && !frameUp; st.toggleAttribute('data-wait', loading);
  if (!g || g.goal === 'roblox' || !$('making').hidden) return void (n.hidden = true);
  if (frameFailed) return say('This game didn’t start. Try again, or ask your team to fix it.', 'Try again', () => load());
  if (loading) return st.style.backgroundImage ? void (n.hidden = true) : say('Loading your game…'); // its last picture already fills the stage
  if (g.ready) return void (n.hidden = true);
  if (!anyOn()) return say('Connect an AI to start building.', 'Connect AIs', openHire);
  say(S.busy ? 'Your team is working on the first version.' : 'Nothing to play yet. Tell your team what to make.');
}
const ROUND = [, 'Painting the world', 'Adding the player', 'Making it playable'];
// Roblox games have no browser preview: the stage shows the build streaming into Studio, and how to connect Studio if it isn't.
const STUDIO_HINT = { 'not-installed': [sys('Roblox Studio isn’t on this Mac'), 'Install it free from roblox.com/create and sign in. Then press Check again.'], 'not-connected': ['Studio isn’t connected', 'Open Studio with a place open. In the Assistant panel choose … › Manage MCP Servers and switch on “Enable Studio as MCP server”.'] };
function studioView(g, b, rbx) {
  const vers = !$('film').hidden; root.dataset.kind = rbx ? 'roblox' : ''; $('studio').hidden = !rbx || vers; if (!rbx) { $('tcode').textContent = 'Build'; return; }
  $('watch').hidden = vers; $('tplay').hidden = $('peek').hidden = true; $('tcode').hidden = false; $('tcode').textContent = 'Studio'; $('tcode').setAttribute('aria-pressed', !vers);
  const st = S.studio, bad = st && !st.ok ? STUDIO_HINT[st.why] : null;
  $('studio').replaceChildren(h('b', { textContent: bad ? bad[0] : b ? 'Building in Roblox Studio' : 'Your game lives in Roblox Studio' }),
    h('span', { textContent: bad ? bad[1] : b ? 'The code appears here as it lands. Press Play in Studio to try it any time.' : 'Press Play in Studio to try it. Save the place there too (File › Save).' }),
    st?.why === 'not-installed' ? h('button', { type: 'button', className: 'mini', textContent: 'Get Roblox Studio', onclick: () => window.open('https://create.roblox.com/', '_blank', 'noopener') }) : '',
    bad ? h('button', { type: 'button', className: 'mini', textContent: 'Check again', onclick: async e => { e.target.disabled = true; const r = await go('studio'); toast(r?.ok ? 'Studio is connected' : 'Still not connected'); } }) : '');
  $('studio').classList.toggle('bad', !!bad);
  if (!st && !studioView.asked) { studioView.asked = true; go('studio'); } // first look: ask the server once
}
function stage() {
  const g = S.game, b = S.busy, rbx = g?.goal === 'roblox', first = g && !g.ready && !rbx;
  const home = first ? $('making') : $('watch'); if ($('bench').parentNode !== home) home.append($('bench')); $('tcode').hidden = first || !bench.any(); $('peek').hidden = first || !bench.any(); bench.busy(b ? b.phase : null);
  $('making').hidden = !(first && b); if (!first || !b) peek.clear(); $('making').classList.toggle('seen', peek.on()); $('strip').hidden = !b; Lines.build(!!b); Lines.over(first ? document.querySelector('.stage') : $('talk'), !first); Lines.tone(b ? tint(b.who) : null); $('making').style.setProperty('--done', Math.min(1, (b?.lines || 0) / 700)); if (g?.ready) root.dataset.live = 1; else delete root.dataset.live;
  const pill = $('gpill'); pill.classList.toggle('busy', !!b); pill.lastChild.textContent = b ? `${{ plan: 'Planning', think: 'Talking', talk: 'Thinking', build: 'Building', fix: 'Fixing', test: 'Testing', check: 'Checking', cover: 'Cover', shoot: 'Cover' }[b.phase] || 'Working'} · ${(s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`)(Math.round((Date.now() - b.since) / 1000))}` : 'Game';
  studioView(g, b, rbx); $('coverb').hidden = !(g?.ready && !rbx); $('coverb').disabled = false; $('coverb').removeAttribute('title'); if (onPane === 'cover') coverView();
  if (!b) return;
  const n = name(b.who), secs = Math.round((Date.now() - b.since) / 1000), time = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
  const line = { plan: `${n} is planning it`, think: 'The team is talking it over', talk: `${n} is thinking about your idea`, build: first ? `${n} is building the first playable` : `${n} is changing it`, fix: `${n} is fixing it`, test: 'Testing it', check: `${n} is checking the work`, cover: `${n} is making the cover`, shoot: 'Photographing the cover' }[b.phase];
  $('stext').textContent = first || !line ? time : `${line} · ${time}`; // a phase with no words yet shows just the time
  if ($('mwho').textContent !== line) { $('mwho').textContent = line; Lines.hit(.6); move($('mwho'), [{ opacity: 0, transform: 'translateX(-26px) skewX(-14deg)' }, { opacity: 1, transform: 'none' }], 380); }
  $('mlines').textContent = b.lines ? `${ROUND[b.round] || 'Getting started'} · ${b.lines} lines` : b.act === 'Planning' ? 'Planning it out. The first playable usually takes a few minutes' : 'The first playable usually takes a few minutes. Keep chatting while they work';
}
setInterval(() => S?.busy && stage(), 1000);

/* ---------- The game in a small floating window, picture in picture ---------- */
// Pop out: the game floats over the app and the chat takes the full width. Drag it by its bar and it settles in the
// nearest corner; resize it from its inner corner; minimise it to a pill. Remembered per game on this computer.
// Below 900 px wide the normal layout stays.
const FL = { MIN: 280, MAX: 560, M: 16, BAR: 38, W: 380, PHONE_MIN: 200, PHONE_W: 300 }; // a phone game is tall, so it starts slimmer
const minW = () => root.dataset.device ? FL.PHONE_MIN : FL.MIN;
let fl = null, flSlug;
const flKey = () => 'rp-float-' + flSlug;
function flSave() { try { localStorage.setItem(flKey(), JSON.stringify(fl)); } catch {} }
const floating = () => root.dataset.float === 'float';
function floatApply() {
  const slug = root.dataset.view === 'room' && S?.game ? S.game.slug : null;
  if (slug !== flSlug) { flSlug = slug; fl = null; if (slug) try { fl = JSON.parse(localStorage.getItem(flKey()) || 'null'); } catch {} }
  const on = !!(slug && fl && fl.mode !== 'dock' && innerWidth >= 900);
  if (on) root.dataset.float = fl.mode; else delete root.dataset.float;
  $('pop').setAttribute('aria-pressed', String(on)); $('pop').title = on ? 'Dock back' : 'Pop out'; $('pop').ariaLabel = on ? 'Put the game back beside the chat' : 'Pop out the game';
  $('gpill').hidden = !(on && fl.mode === 'min');
}
const ratio = () => root.dataset.device ? PHONE[orient][1] / PHONE[orient][0] : 10 / 16;
// Where it may go: inside the game area, under the chat's header, and never over the box you type in.
function place(x, y) {
  if (!root.dataset.float || !fl) return;
  const m = document.querySelector('main').getBoundingClientRect(), b = { l: m.left + FL.M, r: m.right - FL.M, t: m.top + 54, b: m.bottom - FL.M };
  // The chat keeps clear of the window's side, so nothing in it hides underneath (a pill takes no room).
  const side = fl.corner?.includes('l') ? 'l' : 'r', keep = floating() ? Math.round(Math.max(minW(), Math.min(FL.MAX, fl.w || FL.W))) + FL.M : 0;
  root.style.setProperty('--fkl', (side === 'l' ? keep : 0) + 'px'); root.style.setProperty('--fkr', (side === 'r' ? keep : 0) + 'px');
  const c = $('yell').getBoundingClientRect(), over = (L, w) => c.height && L < c.right && L + w > c.left; // the box you type in
  let w = Math.round(Math.max(minW(), Math.min(FL.MAX, fl.w || FL.W, b.r - b.l))), h = Math.round(w * ratio() + FL.BAR);
  const room = (L, w) => (over(L, w) ? c.top - FL.M : b.b) - b.t; // the height it may take without covering the composer
  const at = w => x == null ? (fl.corner?.includes('l') ? b.l : b.r - w) : Math.max(b.l, Math.min(b.r - w, x));
  if (h > room(at(w), w)) { h = room(at(w), w); if (root.dataset.device) w = Math.max(200, Math.round((h - FL.BAR - 20) / ratio() + 20)); } // a tall phone: shorter, and slimmer to match
  let L = at(w), T;
  if (x == null) T = fl.corner?.includes('t') ? b.t : (over(L, w) ? c.top - FL.M : b.b) - h;
  else T = Math.max(b.t, Math.min(b.b - h, y));
  if (over(L, w) && T + h > c.top - FL.M) T = Math.max(b.t, c.top - FL.M - h); // nudge it up off the composer
  if (floating() && w + FL.M !== keep) root.style.setProperty(side === 'l' ? '--fkl' : '--fkr', w + FL.M + 'px'); // a slimmed phone needs less room
  const p = $('play'); p.style.setProperty('--fx', L + 'px'); p.style.setProperty('--fy', T + 'px'); p.style.setProperty('--fw', w + 'px'); p.style.setProperty('--fh', h + 'px'); p.dataset.corner = fl.corner || 'br';
  const g = $('gpill'), pw = g.offsetWidth || 140; g.style.left = (fl.corner?.includes('l') ? b.l : b.r - pw) + 'px'; g.style.top = (fl.corner?.includes('t') ? b.t : Math.min(b.b, c.height && c.left < b.r && c.right > b.r - pw ? c.top - FL.M : b.b) - 34) + 'px';
  fit();
}
function setFloat(mode) { fl = { corner: 'br', w: S?.game?.goal === 'phone' ? FL.PHONE_W : FL.W, ...(fl || {}), mode }; flSave(); device(); if (mode === 'float') frame.focus(); }
$('pop').onclick = () => setFloat(root.dataset.float ? 'dock' : 'float');
$('mini').onclick = () => setFloat('min');
$('gpill').onclick = () => setFloat('float');
// Drag by the bar; let go and it settles in the nearest corner. A plain click on the bar hands the keys to the game.
$('play').querySelector('header').addEventListener('pointerdown', e => {
  if (!floating() || e.button !== 0 || e.target.closest('button')) return;
  const p = $('play'), r = p.getBoundingClientRect(), ox = e.clientX - r.left, oy = e.clientY - r.top, x0 = e.clientX, y0 = e.clientY; let moved = false;
  e.currentTarget.setPointerCapture(e.pointerId); p.classList.add('drag');
  const move = ev => { if (Math.abs(ev.clientX - x0) + Math.abs(ev.clientY - y0) > 4) moved = true; if (moved) place(ev.clientX - ox, ev.clientY - oy); };
  const up = ev => {
    p.classList.remove('drag'); removeEventListener('pointerup', up, true); p.querySelector('header').removeEventListener('pointermove', move);
    if (!moved) { frame.focus(); return; }
    const q = p.getBoundingClientRect(), m = document.querySelector('main').getBoundingClientRect();
    fl.corner = (q.top + q.height / 2 < m.top + m.height / 2 ? 't' : 'b') + (q.left + q.width / 2 < m.left + m.width / 2 ? 'l' : 'r'); flSave(); place();
  };
  p.querySelector('header').addEventListener('pointermove', move); addEventListener('pointerup', up, true);
});
// Resize from the corner that faces the middle; the other corner stays put.
$('grip').addEventListener('pointerdown', e => {
  if (!floating()) return; e.preventDefault(); e.stopPropagation();
  const p = $('play'), w0 = p.getBoundingClientRect().width, x0 = e.clientX, right = !(fl.corner || 'br').includes('l');
  $('grip').setPointerCapture(e.pointerId); p.classList.add('drag');
  const move = ev => { fl.w = Math.max(minW(), Math.min(FL.MAX, w0 + (right ? x0 - ev.clientX : ev.clientX - x0))); place(); };
  const up = () => { $('grip').removeEventListener('pointermove', move); $('grip').removeEventListener('pointerup', up); p.classList.remove('drag'); flSave(); };
  $('grip').addEventListener('pointermove', move); $('grip').addEventListener('pointerup', up);
});
addEventListener('resize', () => device());
new ResizeObserver(() => root.dataset.float && place()).observe($('yell'));
$('restart').onclick = () => { load(); frame.focus(); };
$('full').onclick = () => { document.querySelector('.stage').requestFullscreen?.(); frame.focus(); };
$('stop').onclick = () => go('stop');
addEventListener('message', e => {
  if (e.source !== frame.contentWindow || e.origin !== GAME || e.data?.rage !== 1) return; const m = e.data;
  if (m.type === 'loaded') { frameShown(); if (testId) startTest(); }
  if (m.type === 'tested') { go('tested', { id: m.id, result: m.result }); testId = null; }
  if (m.type === 'error' && !S?.busy && !testId) { errorSeen = m.text; $('broke').hidden = false; }
});
function startTest() { if (!testId) return; frame.contentWindow.postMessage({ rage: 'test', id: testId, phone: S.game?.goal === 'phone' }, GAME); testId = null; }
$('fixit').onclick = () => yell(`It broke while I was playing. Fix it.\n\nERROR: ${errorSeen}`, .3);
$('ignore').onclick = () => { $('broke').hidden = true; };

/* ---------- the conversation ---------- */
// One calm line first. Everything technical folds away underneath.
// A teammate's words with any https link made clickable (it opens in the browser). Built from text nodes, never HTML.
function rich(t) {
  t = String(t ?? ''); const out = []; let at = 0;
  for (const m of t.matchAll(/https:\/\/[^\s<>"'()]+/g)) { const url = m[0].replace(/[.,;:!?]+$/, ''); out.push(t.slice(at, m.index), h('a', { href: url, target: '_blank', rel: 'noopener', className: 'tlink', textContent: url.replace(/^https:\/\/(www\.)?/, '').replace(/\/$/, '') })); at = m.index + url.length; }
  out.push(t.slice(at)); return out.filter(x => x !== '');
}
function brief(t) {
  if (t.length < 320) return [t, '']; let cut = 0; for (const m of t.matchAll(/[.!?](?=\s)/g)) { if (m.index > 280 && cut) break; cut = m.index + 1; if (cut > 280) break; }
  return cut ? [t.slice(0, cut), t.slice(cut).trim()] : [t, ''];
}
const fold = (label, ...kids) => h('details', {}, h('summary', { textContent: label }), ...kids);
// Each AI speaks in its own role on the team. The Lead's message also shows who it hands the work to.
const ROLE = { lead: 'Lead', builder: 'Builder', designer: 'Designer', artist: 'Artist', sound: 'Sound', tester: 'Tester' };
const roleTag = r => ROLE[r] ? h('span', { className: 'role', textContent: ROLE[r] }) : null;
const handoff = list => h('ul', { className: 'handoff' }, ...list.map(x => h('li', {}, aiFace(x.who, tint(x.who), 12), h('span', {}, h('b', { textContent: ROLE[x.role] || x.role }), ' ', x.text))));
// Said while they were busy: it sits in the chat and goes in at the next step.
function waiting(m) {
  if (m.wait === 'off') return h('small', { className: 'wait', textContent: 'Not sent. You pressed stop' });
  return h('small', { className: 'wait' }, h('i'), `${S.busy ? name(S.busy.who) : 'Your AI'} reads this next`, h('button', { type: 'button', textContent: 'Remove', onclick: () => go('unsend', { at: m.at }) }));
}
function bit(m) {
  if (m.receipt) {
    if (!('fix' in m.receipt)) m.receipt.fix = pastFix(m);
    const r = m.receipt, cost = r.turns ? [`${r.turns} AI turn${r.turns > 1 ? 's' : ''}`, ...(r.left || []).map(a => `${a.name} ${a.energy}% left`)].join(' · ') : '', mins = r.secs > 90 ? `${Math.round(r.secs / 60)} min` : `${r.secs} sec`, bad = r.checks.filter(c => c.ok === false).length, good = r.checks.filter(c => c.ok).length;
    const open = r.fix && !r.fix.done, head = r.skipped ? 'Not tested' : bad ? `${bad} of ${r.checks.length} tests failed` : open ? `${r.checks.length} tests · 1 fix open` : `Passed ${good} of ${r.checks.length} tests`;
    const list = h('ul', {}, ...r.checks.map(c => h('li', { className: c.ok === false ? 'bad' : '' }, h('span', { textContent: c.ok === false ? '✕' : c.ok ? '✓' : '–' }), c.ok === null ? `${c.name}: couldn't tell` : c.name + (c.ok === false && c.why ? `: ${c.why}` : ''))));
    const box = h('div', { className: 'm receipt' }, fold(`${head} · saved · ${mins}`, cost ? h('p', { className: 'cost', textContent: cost + (r.ok ? `. ${name(r.second)} ${r.read ? 'only read the code' : 'checked it'}` : '') }) : null, r.skipped ? h('p', { textContent: r.skipped }) : list, r.skipped ? null : h('p', { textContent: 'The app plays it for a few seconds. How it feels is yours to judge.' }))); if (bad) box.classList.add('bad'); const state = r.skipped || open ? 'wait' : bad ? 'no' : 'yes', dot = h('span', { className: 'rdot ' + state, ariaHidden: 'true' }); if (state === 'yes') dot.innerHTML = '<svg viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6.2l2 2 4-4.4"/></svg>';
    box.querySelector('summary').prepend(dot); if (open) box.classList.add('open-fix');
    return box;
  }
  if (m.who === 'you') { const e = h('div', { className: 'm you' }, h('p', { textContent: m.text }), m.wait ? waiting(m) : null); e.dataset.at = m.at; e.style.setProperty('--r', m.rage || 0); return e; }
  if (m.who === 'room') return h('div', { className: 'm room-says' + (m.resume ? ' resume' : '') }, h('p', { textContent: m.text }), m.resume ? h('div', { className: 'steps' }, h('button', { type: 'button', textContent: 'Carry on', onclick: async e => { e.currentTarget.closest('.m').remove(); if (!(await go('resume'))?.ok) toast('Couldn’t pick it up again. Send it once more.'); } })) : null);
  const steps = l => h('div', { className: 'steps' }, ...l.map(t => h('button', { type: 'button', textContent: t, onclick: () => yell(t, 0) })));
  if (m.next?.length && !m.text) { // the Lead's next steps: tap one to send it. They fold away once the player says anything.
    const b = h('b', { textContent: name(m.who) }); b.style.setProperty('--c', tint(m.who));
    return h('div', { className: 'm ai nextup' }, aiFace(m.who, tint(m.who), 16), h('p', {}, b, roleTag(m.role), h('span', { className: 'tag quiet', textContent: 'Next up' })),
      steps(m.next));
  }
  const b = h('b', { textContent: name(m.who) }), [line, rest] = m.cover ? [plainCover(m.text, S.game), ''] : m.answer ? [m.text, ''] : brief(m.text), more = [rest, m.more].filter(Boolean).join('\n\n'); b.style.setProperty('--c', tint(m.who));
  const e = h('div', { className: 'm ai' + (m.role ? ' r-' + m.role : '') }, aiFace(m.who, tint(m.who), 16), h('p', {}, b, roleTag(m.role), m.verdict ? (keysOnly(m) ? h('span', { className: 'tag quiet', textContent: 'Note' }) : h('span', { className: 'tag', textContent: m.verdict === 'fix' ? 'Wants a fix' : m.verdict === 'read' ? 'Only read the code' : 'Happy with it' })) : null), h('p', { className: 'say' + (m.answer ? ' answer' : '') }, ...rich(line)), m.folder && S.game ? h('div', { className: 'steps keep' }, h('button', { type: 'button', textContent: sys('Show in Finder'), onclick: () => go('reveal', { slug: S.game.slug }) })) : null, m.handoff?.length ? handoff(m.handoff) : null, m.also?.length ? handoff(m.also) : null, m.next?.length ? steps(m.next) : null, more ? fold('Details', h('p', { className: 'techy', textContent: more })) : null, m.tool && !m.tool.off ? powerup(m.tool) : null, m.cover ? coverCard(m) : null); e.dataset.ai = m.at; return e;
}
// A cover in the chat: both shapes, Keep, or say what to change for another pass.
// Older cover replies talked about files; the player only ever sees plain sentences about the picture.
const NOTECH = /\.(html?|js|css|json|png|jpe?g)\b|\b(file|files|code|script|render(ed|ing)?|browser|written|wrote|changed|folder|canvas|html)\b/i;
const plainCover = (t, g) => { const s = String(t || '').split(/(?<=[.!?])\s+/).filter(x => x && !NOTECH.test(x) && !/^Here.s a cover/i.test(x)).slice(0, 2).join(' '); return `Here’s a cover for ${g?.name || 'your game'}.${s ? ' ' + s : ''}`; };
function coverCard(m) {
  const c = m.cover, kept = S.game?.cover?.wide === c.wide;
  const art = h('button', { type: 'button', className: 'covers', ariaLabel: 'Look closer at the cover', onclick: () => coverBox(m) }, h('img', { src: '/thumb/' + c.wide, alt: 'Wide cover', className: 'cw' }), h('img', { src: '/thumb/' + c.tall, alt: 'Tall cover', className: 'ct' }));
  const card = h('div', { className: 'covercard' }, art, h('div', { className: 'acts' }, kept ? h('span', { className: 'tag', textContent: 'Your cover' }) : h('button', { type: 'button', className: 'pill', textContent: 'Keep', onclick: async e => { e.target.disabled = true; if ((await go('keepcover', { at: m.at }))?.ok) { S.game.cover = { ...c }; for (const el of document.querySelectorAll('#log .covercard')) el.replaceWith(coverCard(el.m)); poster(); toast('Cover kept'); } } }),
    h('button', { type: 'button', className: 'ghost', textContent: 'Change it', onclick: () => coverBox(m) })));
  card.m = m; return card;
}
function coverBox(m) {
  const d = $('confirm'), input = h('input', { placeholder: 'Darker, show the boss, bigger title…', maxLength: 300, ariaLabel: 'What to change' });
  const again = async () => { const t = input.value.trim(); if (!t) return input.focus(); d.close(); const r = await go('cover', { text: t }); if (!r?.ok) toast(r?.why || 'Couldn’t start that'); };
  input.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); again(); } };
  d.replaceChildren(h('h2', { id: 'confirm-h', textContent: 'Cover' }), h('div', { className: 'coverbig' }, h('img', { src: '/thumb/' + m.cover.wide, alt: 'Wide cover, 1920 by 1080' }), h('img', { src: '/thumb/' + m.cover.tall, alt: 'Tall cover, 1000 by 1500' })), input,
    h('div', { className: 'row2' }, h('button', { type: 'button', className: 'ghost', textContent: 'Close', onclick: () => d.close() }), h('button', { type: 'button', className: 'pill', textContent: 'Try again', onclick: again })));
  d.classList.add('big'); d.onclose = () => d.classList.remove('big'); d.showModal(); input.focus();
}
// The app photographs a cover: cover.html in a hidden frame at each size, the game's own probe takes the picture.
async function shoot({ id, slug }) {
  const one = (w, hgt) => new Promise(done => {
    const f = h('iframe', { src: `${GAME}/${slug}/cover.html?shot=${Date.now()}`, title: 'Cover being photographed', tabIndex: -1, ariaHidden: 'true' });
    Object.assign(f.style, { position: 'fixed', left: '0', top: '0', width: w + 'px', height: hgt + 'px', border: '0', transform: 'scale(.02)', transformOrigin: '0 0', opacity: '.01', pointerEvents: 'none', zIndex: '-1' });
    const t = setTimeout(() => end(null), 30000), end = v => { clearTimeout(t); removeEventListener('message', on); f.remove(); done(v); };
    const on = e => { if (e.source !== f.contentWindow || e.origin !== GAME || e.data?.rage !== 1) return; if (e.data.type === 'loaded') f.contentWindow.postMessage({ rage: 'cover', id }, GAME); if (e.data.type === 'covered') end(e.data.data); };
    addEventListener('message', on); document.body.append(f);
  });
  const wide = await one(1920, 1080), tall = await one(1000, 1500); go('covered', { id, wide, tall });
}
// An outside tool the AI thinks would lift this game, shown like an item you can equip.
const KIT = {
  elevenlabs: { n: 'ElevenLabs', c: '#c4b5ee', adds: ['Voices', 'Sound effects', 'Music'], fx: () => h('div', { className: 'fx wave' }, ...Array.from({ length: 34 }, (_, i) => { const b = h('i'); b.style.setProperty('--t', (Math.abs(Math.sin(i * 1.7) * .6 + Math.sin(i * .6) * .4)).toFixed(2)); b.style.setProperty('--i', i); return b; })) },
  meshy: { n: 'Meshy', c: '#aee0cf', adds: ['3D characters', '3D props'], fx: () => h('div', { className: 'fx mesh' }) },
  supabase: { n: 'Supabase', c: '#a9cfee', adds: ['Online scores', 'Saved players'], fx: () => h('div', { className: 'fx ranks' }, ...[92, 74, 61, 40].map((w, i) => { const b = h('i'); b.style.setProperty('--w', w + '%'); b.style.setProperty('--i', i); return b; })) },
};
function powerup(t) {
  const k = KIT[t.id]; if (!k) return null;
  const card = h('section', { className: 'power', ariaLabel: `Suggested tool: ${k.n}` }, h('div', { className: 'art' }, k.fx(), kitFace(t.id, k.c, 48)),
    h('div', { className: 'body' }, h('b', { textContent: k.n }), h('p', { textContent: t.why }), h('ul', {}, ...k.adds.map(a => h('li', { textContent: '+ ' + a }))),
      h('div', { className: 'acts' }, (S.tools || []).some(x => x.id === t.id) ? ((S.tools.find(x => x.id === t.id).ready) ? h('button', { type: 'button', className: 'pill', disabled: true, textContent: 'Ready' }) : h('button', { type: 'button', className: 'pill', textContent: 'Set up', onclick: openTools })) : h('button', { type: 'button', className: 'pill', disabled: true, textContent: 'Coming next' }), h('button', { type: 'button', className: 'ghost', textContent: 'No thanks', onclick: () => { card.remove(); t.off = true; go('skiptool', { id: t.id }); } }))));
  card.style.setProperty('--c', k.c); return card;
}
function talk() {
  let fresh = true; const g = S.game, log = $('log'); if (!g) { shownGame = null; return; }
  if (shownGame !== g.slug) { log.replaceChildren(threadHead(g)); shown = 0; shownGame = g.slug; bench.clear(); peek.clear(); pane('play'); load(); fresh = false; }
  for (; shown < g.messages.length; shown++) { const m = g.messages[shown], e = bit(m); e.style.setProperty('--c', tint(m.who)); if (fresh) e.classList.add('new'); if (fresh && m.receipt?.checks.length && m.receipt.checks.every(c => c.ok !== false)) Lines.burst(); log.append(e); }
  log.scrollTop = log.scrollHeight;
}

/* ---------- saves, hiring, shelf ---------- */
const ago = t => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'Just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} hour${Math.round(m / 60) === 1 ? '' : 's'} ago` : new Date(t).toLocaleDateString(); };
const pic = t => t ? h('img', { className: 'pic', src: '/thumb/' + t, alt: '' }) : h('span', { className: 'pic' });
// Play, Build (the code being written) and Versions share one space
let onPane = 'play';
function pane(p) { onPane = p; $('watch').hidden = p !== 'code'; $('film').hidden = p !== 'film'; $('coverv').hidden = p !== 'cover'; if (p === 'cover') coverView(); for (const [id, k] of [['tplay', 'play'], ['tcode', 'code'], ['saves', 'film'], ['coverb', 'cover']]) $(id).setAttribute('aria-pressed', p === k); if (p === 'code') bench.end(); if (S?.game?.goal === 'roblox') studioView(S.game, S.busy, true); }
function film(open) {
  pane(open ? 'film' : 'play'); if (!open) return;
  const saves = [...S.game.saves].filter(s => s.note !== 'Empty').reverse();
  $('film').firstElementChild.replaceChildren(...(saves.length ? saves.map((s, i) => h('li', {}, h('button', { type: 'button', className: 'frame', onclick: async () => { if (i && await go('back', { hash: s.hash })) film(false); else if (!i) film(false); } }, pic(!i && S.game.cover ? S.game.cover.wide : s.thumb), h('b', { textContent: s.note }), h('small', { textContent: `Save ${String(saves.length - i).padStart(2, '0')} · ${i ? ago(s.at) : 'you are here'}` })))) : [h('li', { textContent: 'Nothing saved yet. Every change gets saved here by itself.' })]));
}
$('coverb').onclick = () => pane('cover'); // a tab: it only shows the view. Only the button inside starts a cover.
// The Cover tab: the cover as it is, how to make one, and the making itself, all in place.
function coverView() {
  const g = S?.game; if (!g || onPane !== 'cover') return;
  const b = S.busy, mine = b && (b.slug ? b.slug === g.slug : true), making = mine && (b.phase === 'cover' || b.phase === 'shoot'), fixing = mine && !making && g.coverNext;
  const props = g.messages.filter(m => m.cover), kept = props.find(m => g.cover && m.cover.wide === g.cover.wide), latest = props[props.length - 1], show = kept || latest;
  const start = async () => { const r = await go('cover', {}); if (!r?.ok) toast(r?.why || 'Couldn’t start that'); };
  const pair = (c, big) => h('div', { className: 'cpair' + (big ? ' big' : '') }, h('img', { src: '/thumb/' + c.wide, alt: 'Wide cover', className: 'cw' }), h('img', { src: '/thumb/' + c.tall, alt: 'Tall cover', className: 'ct' }));
  const btn = (label, cls, fn) => h('button', { type: 'button', className: cls, textContent: label, onclick: e => { e.target.disabled = true; fn(); } });
  const fixNote = g.openFixes ? h('p', { className: 'cnote', textContent: 'There’s 1 open fix. We’ll fix it first.' }) : '';
  let body;
  if (making || fixing) body = h('div', { className: 'cempty' }, h('div', { className: 'cmaking', ariaHidden: 'true' }, h('i'), h('i'), h('i')),
    h('p', { className: 'clead', textContent: fixing ? 'Fixing the open problem first, then making your cover…' : b.phase === 'shoot' ? 'Photographing your cover…' : 'Making your cover…' }),
    h('p', { className: 'cnote', textContent: `${name(b.who)} is on it.` }), btn('Cancel', 'ghost', () => go('stop')));
  else if (!show) body = h('div', { className: 'cempty' }, h('p', { className: 'clead', textContent: 'Your game’s cover shows in the Library and when you share it.' }),
    btn(g.openFixes ? 'Fix and make a cover' : 'Make a cover', 'pill main', start), g.openFixes ? fixNote : h('p', { className: 'cnote', textContent: 'Uses one AI turn, about 1 min. You can also ask for one in the chat.' }));
  else {
    const isKept = show === kept, others = props.filter(m => m !== show).reverse();
    body = h('div', { className: 'cfull' }, pair(show.cover, true),
      h('div', { className: 'cacts' }, isKept ? h('span', { className: 'tag', textContent: 'Your cover' }) : btn('Keep', 'pill', async () => { if ((await go('keepcover', { at: show.at }))?.ok) { S.game.cover = { ...show.cover }; coverView(); poster(); } }),
        btn(g.openFixes ? 'Fix and make a new cover' : 'Make a new cover', 'ghost', start),
        h('span', { className: 'cnote', textContent: `${isKept ? 'Last made' : 'Made'} ${ago(show.at).toLowerCase()} · by ${name(show.who)}` })), fixNote,
      others.length ? h('div', { className: 'cearlier' }, h('p', { className: 'mh', textContent: 'Earlier covers' }), h('div', { className: 'cstrip' }, ...others.slice(0, 8).map(m => h('button', { type: 'button', className: 'cthumb', title: 'Use this cover', ariaLabel: `Use the cover made ${ago(m.at).toLowerCase()}`, onclick: async () => { if ((await go('keepcover', { at: m.at }))?.ok) { S.game.cover = { ...m.cover }; coverView(); poster(); toast('Cover changed'); } } }, h('img', { src: '/thumb/' + m.cover.wide, alt: '' }))))) : '');
  }
  $('coverv').replaceChildren(body);
}
$('saves').onclick = () => film(true); $('tplay').onclick = () => pane('play'); $('tcode').onclick = $('peek').onclick = () => pane('code');
function openHire() { people(); if (!$('hire').open) $('hire').showModal(); go('recheck'); }
function people() {
  const g = !!S.game; $('hire-h').textContent = g ? "This game's team" : 'Connect AIs';
  $('hire').querySelector('.note').textContent = g ? 'Pick who does what on this game. One AI can hold more than one job.' : 'Connect the AI accounts you already pay for. You choose who does what on each game.';
  if (g) editor($('people'), { team: S.team.map(m => ({ ...m })) }, async d => { if (await go('team', d)) { toast('Team saved'); $('hire').close(); } }, 'Save');
  else $('people').replaceChildren(accounts());
}
// Every AI account and what you can do about it.
// Paste a key: it goes straight to this Mac's Keychain through the app, and is never shown again.
function keyForm(a, tool = false) {
  const input = h('input', { type: 'password', autocomplete: 'off', spellcheck: false, placeholder: `Paste your ${a.name} key`, ariaLabel: `${a.name} key` });
  const what = h('small', { className: 'keynote', textContent: `A key is a long code you copy from ${a.name}’s website. It works like a password for your account.` });
  const save = h('button', { type: 'button', className: 'pill', textContent: 'Save key' }), status = h('small', { className: 'keynote', textContent: tool ? sys(`${a.what.split('. ').pop()} Stored only in this Mac’s Keychain.`) : a.id === 'deepseek' ? sys('Paid per use from your DeepSeek credit. Stored only in this Mac’s Keychain.') : sys('Stored only in this Mac’s Keychain.') });
  save.onclick = async () => { save.disabled = true; const r = await go('savekey', { id: a.id, key: input.value.trim() }); input.value = ''; if (r?.ok) toast(`${a.name} is connected`); else { save.disabled = false; status.textContent = r?.why || 'That key didn’t save. Try again.'; status.classList.add('bad'); } };
  input.onkeydown = e => { if (e.key === 'Enter') save.click(); };
  const row = h('div', { className: 'keyform' }, h('div', { className: 'who' }, tool ? kitFace(a.id, KIT[a.id]?.c || '#c9c4d6', 16) : aiFace(a.id, seatTint(a.id), 16), h('b', { textContent: a.name }), h('a', { href: a.join, target: '_blank', rel: 'noopener', className: 'join', textContent: 'Get a key' })), what, h('div', { className: 'keyrow' }, input, save), status);
  row.querySelector('.who').style.setProperty('--c', tool ? KIT[a.id]?.c || '#c9c4d6' : seatTint(a.id)); row.onclick = e => e.stopPropagation(); setTimeout(() => input.focus(), 0); return row;
}
// Tools: outside helpers the team can use while building. Keys go to the Keychain; each game has its own spending limit.
function openTools() { if (WIN) $('keyhome').textContent = 'Keys stay in Windows Credential Manager'; $('toolsbody').replaceChildren(); drawTools(); if (!$('toolsd').open) $('toolsd').showModal(); go('recheck'); }
function drawTools() {
  const box = $('toolsbody'); if (box.querySelector('.keyform')) return; // never wipe a key being pasted
  const rows = h('div', { className: 'accts' }, ...(S.tools || []).map(t => {
    const b = h('button', { type: 'button', className: 'pill' }), c = KIT[t.id]?.c || '#c9c4d6';
    if (t.kind === 'app') { if (t.ready) { b.textContent = 'Found'; b.disabled = true; } else { b.textContent = 'Get it'; b.onclick = () => window.open(t.get, '_blank', 'noopener'); } }
    else if (t.ready) { b.textContent = 'Remove key'; b.className = 'mini quiet'; b.onclick = () => askBox({ title: `Remove your ${t.name} key?`, text: sys('It is deleted from this Mac’s Keychain. You can add it again any time.'), ok: 'Remove', danger: true, done: async () => { await go('removekey', { id: t.id }); toast(`${t.name} key removed`); } }); }
    else { b.textContent = 'Add key'; b.onclick = () => b.closest('.person').replaceWith(keyForm(t, true)); }
    const note = t.kind === 'app' ? (t.ready ? sys(`On this Mac${t.version ? ' · version ' + t.version : ''}. Free.`) : sys('Not on this Mac. Install it free, then reopen Tools.')) : t.ready ? 'Connected. Paid per file from your own credits.' : t.what;
    const w = h('div', { className: 'who' }, kitFace(t.id, c, 16), h('b', { textContent: t.name }), h('span', { textContent: note })); w.style.setProperty('--c', c);
    return h('div', { className: 'person' }, w, b);
  }));
  const parts = [rows], gt = S.gameTools;
  if (S.game && gt && S.game.goal !== 'roblox') {
    const n = h('b', { textContent: `${gt.spent} of ${gt.budget}` }), set = d => go('toolset', { budget: Math.max(0, Math.min(200, gt.budget + d)) });
    const minus = h('button', { type: 'button', className: 'mini quiet', textContent: '−', ariaLabel: 'Lower the limit', disabled: gt.budget <= 0, onclick: () => set(-5) });
    const plus = h('button', { type: 'button', className: 'mini quiet', textContent: '+', ariaLabel: 'Raise the limit', disabled: gt.budget >= 200, onclick: () => set(5) });
    const game = h('div', { className: 'tgame' }, h('h3', { textContent: S.game.name }),
      h('div', { className: 'trow' }, h('span', { textContent: 'Paid files used' }), h('div', { className: 'tstep' }, minus, n, plus)),
      h('small', { className: 'keynote', textContent: 'The team stops asking ElevenLabs or Meshy once this game reaches its limit. Every file made is listed in the game’s credits.' }));
    const bl = (S.tools || []).find(t => t.id === 'blender');
    if (bl?.ready) { const cb = h('input', { type: 'checkbox', checked: gt.blender, onchange: () => go('toolset', { blender: cb.checked }) }); game.append(h('label', { className: 'trow tcheck' }, h('span', { textContent: sys('Let the team run Blender on this Mac') }), cb), h('small', { className: 'keynote', textContent: sys('Blender runs Python scripts your AI team writes. Unlike the rest of their work, these scripts are not kept inside the game: they can read and change any of your files, like any app you open on this Mac. Turn it on only for games you trust. Off until you turn it on.') })); }
    parts.push(game);
  }
  box.replaceChildren(...parts);
}
function accounts() {
  return h('div', { className: 'accts' }, ...S.accounts.map(a => {
    const b = h('button', { type: 'button', className: 'pill' }), join = !a.signedIn && a.installed && a.join ? h('a', { href: a.join, target: '_blank', rel: 'noopener', className: 'join', textContent: 'No account? Create one' }) : null;
    if (!a.installed) { b.textContent = 'Get it'; b.onclick = () => window.open(a.get, '_blank', 'noopener'); }
    else if (a.key && !a.signedIn) { b.textContent = 'Add key'; b.onclick = () => b.closest('.person').replaceWith(keyForm(a)); }
    else if (a.key) { b.textContent = 'Remove key'; b.className = 'mini quiet'; b.onclick = () => askBox({ title: `Remove your ${a.name} key?`, text: sys('It is deleted from this Mac’s Keychain. You can add it again any time.'), ok: 'Remove', danger: true, done: async () => { await go('removekey', { id: a.id }); toast(`${a.name} key removed`); } }); }
    else if (!a.signedIn) { b.textContent = 'Connect'; b.onclick = async () => { b.disabled = true; b.textContent = 'Check your browser'; const r = await go('signin', { id: a.id }); toast(r?.ok ? `${a.name} is connected` : `${a.name} didn't connect. Try again`); }; }
    else { b.textContent = 'Connected'; b.disabled = true; }
    const c = tint(a.id === 'claude' ? 'sonnet' : a.id), w = h('div', { className: 'who' }, aiFace(a.id, c, 16), h('b', { textContent: a.name }), h('span', { textContent: a.signedIn ? (a.key ? `Connected${a.balance ? ' · ' + a.balance : ''}. Paid per use` : 'Uses your own account') : a.plan })); w.style.setProperty('--c', c);
    return h('div', { className: 'person' }, w, join, b);
  }));
}
const JOBS = ['lead', 'builder', 'designer', 'artist', 'sound', 'tester'], NEEDED = new Set(['lead', 'builder']);
const seatTint = id => tint(id === 'claude' ? 'sonnet' : id);
let closePick = null; // one picker open at a time, closed by a click elsewhere or Escape
addEventListener('pointerdown', e => { if (closePick && !e.target.closest('.pick, .slot > .goal')) closePick(); });
addEventListener('keydown', e => { if (e.key === 'Escape' && closePick) { e.stopPropagation(); closePick(); } }, true);
// The team editor: one row per job, like the goal picker. On the start screen for a new game, and in the dialog for an open game.
function editor(box, d, done, label, extra) {
  const holder = r => d.team.find(m => m.role === r)?.seat || null;
  const put = (r, seat) => { d.team = d.team.filter(m => m.role !== r); if (seat) d.team.push({ seat, role: r }); };
  let open = null;
  const shut = (then) => { const p = box.querySelector('.pick'); closePick = null; open = null; if (!p || calm) return then ? then() : draw(); p.classList.add('out'); setTimeout(() => then ? then() : draw(), 140); };
  function picker(r) {
    const now = holder(r), list = h('div', { className: 'pick', role: 'listbox', ariaLabel: `Who is the ${S.roles[r].name}` });
    const choose = seat => { put(r, seat); shut(); };
    const on = new Set(S.accounts.filter(a => a.signedIn).map(a => a.id));
    for (const [acc, company] of Object.entries(S.companies || {})) {
      const seats = Object.entries(S.seats).filter(([, s]) => s.account === acc).sort((a, b) => a[1].order - b[1].order); if (!on.has(acc) || !seats.length) continue;
      list.append(h('p', { className: 'grp', textContent: company }));
      for (const [id, s] of seats) {
        const note = s.refused ? `Your plan doesn’t include it${s.plan ? `. Needs ${s.plan}` : ''}` : s.about;
        const o = h('button', { type: 'button', role: 'option', className: s.refused ? 'refused' : '', onclick: () => choose(id) }, aiFace(id, tint(id), 16), h('span', {}, h('b', { textContent: s.name }), h('small', { textContent: note })));
        o.style.setProperty('--c', tint(id)); o.setAttribute('aria-selected', id === now); list.append(o);
      }
    }
    if (!NEEDED.has(r)) { const o = h('button', { type: 'button', role: 'option', className: 'none', onclick: () => choose(null) }, h('i', { className: 'nobody' }), h('span', {}, h('b', { textContent: 'Nobody' }), h('small', { textContent: 'Skip this job on this game' }))); o.setAttribute('aria-selected', !now); list.append(o); }
    list.append(h('button', { type: 'button', className: 'more-ais', textContent: 'Connect more AIs', onclick: e => { e.stopPropagation(); closePick?.(); if (S.game) { $('people').replaceChildren(accounts(), h('button', { type: 'button', className: 'mini quiet back', textContent: 'Back to the team', onclick: people })); } else { linking = true; step(); } } }));
    return list;
  }
  function draw() {
    const card = h('div', { className: 'card' }, ...JOBS.map((r, i) => {
      const seat = holder(r), s = seat && S.seats[seat], off = seat && !s?.usable;
      const b = h('button', { type: 'button', className: 'goal', onclick: () => { if (open === r) return shut(); open = r; draw(); } },
        seat ? aiFace(seat, tint(seat), 20) : h('i', { className: 'nobody' }),
        h('span', { className: 'txt' }, h('b', { textContent: S.roles[r].name }), h('small', { textContent: S.roles[r].does })),
        h('span', { className: 'who2', textContent: seat ? (seat && !S.accounts.find(a => a.id === s?.account)?.signedIn ? `Reconnect ${S.accounts.find(a => a.id === s?.account)?.name || s.name}` : s.name + (off ? ' · unavailable' : '')) : NEEDED.has(r) ? 'Choose' : 'Nobody' }),
        h('svg', { innerHTML: '' }));
      b.lastChild.replaceWith(Object.assign(document.createElementNS('http://www.w3.org/2000/svg', 'svg'), { innerHTML: '<path d="M9 6l6 6-6 6"/>' })); const chev = b.lastChild; chev.setAttribute('viewBox', '0 0 24 24'); chev.setAttribute('class', 'chev'); chev.setAttribute('aria-hidden', 'true');
      b.style.setProperty('--c', seat ? tint(seat) : '#8b8d92'); b.setAttribute('aria-haspopup', 'listbox'); b.setAttribute('aria-expanded', open === r);
      const slot = h('div', { className: 'slot' + (seat ? '' : ' empty') + (off ? ' off' : '') + (open === r ? ' on' : '') }, b);
      if (open === r) { const p = picker(r); if (i >= 3) p.classList.add('up'); slot.append(p); }
      return slot;
    }));
    const ok = ['lead', 'builder'].every(r => S.seats[holder(r)]?.usable);
    box.replaceChildren(card, h('div', { className: 'crewfoot' }, ok ? null : h('p', { className: 'hint', textContent: 'Choose a connected AI to lead the team (it plans the work) and one to build (it writes the game).' }),
      h('button', { type: 'button', className: 'pill', textContent: label, disabled: !ok, onclick: () => done({ team: d.team.map(({ seat, role }) => ({ seat, role })) }) })), extra?.() || '');
    closePick = open ? () => shut() : null;
    const f = box.querySelector('.pick [aria-selected=true]') || box.querySelector('.pick button'); f?.focus({ preventScroll: true });
  }
  draw();
}
let openArch = false;
async function shelf(force) {
  const k = `${S.building}|${S.game?.slug}|${S.game?.saves.length}|${S.game?.name}|${JSON.stringify(S.game?.face)}`; if (k === shelfKey && !force) return; shelfKey = k; const r = await go('games'); if (!r) return;
  const seen = new Set(), faceOf = g => { // two games never wear the same face in the list: a clash gets the next free colour
    let f = g.face || guess(g.name + ' ' + g.slug.replace(/-/g, ' '));
    if (!g.face && [...seen].some(k => k.startsWith(f.shape + '|'))) f = { shape: 'x' + g.slug.replace(/[^a-z0-9]/g, '').slice(-24), colour: COLOURS[(Math.max(0, COLOURS.indexOf(f.colour)) + 3) % COLOURS.length] }; // same picture as one above: its own creature, in a clearly different colour
    seen.add(f.shape + '|' + f.colour); return f; };
  const row = g => {
    const b = h('button', { type: 'button', className: 'item', ariaLabel: g.name, onclick: () => go('open', { slug: g.slug }) }, gameFace({ ...g, face: faceOf(g) }, 16), h('span', { textContent: g.name })); b.dataset.tip = g.name;
    if (g.slug === S.game?.slug) b.setAttribute('aria-current', 'true');
    if (g.slug === S.building) { b.classList.add('building'); b.dataset.tip = `${g.name} · building now`; b.append(h('i', { className: 'beat', ariaHidden: 'true' })); }
    const more = h('button', { type: 'button', className: 'more', ariaLabel: `More for ${g.name}`, ariaHasPopup: 'menu', onclick: e => { e.stopPropagation(); gameMenu(more, g); } }, '⋯');
    return h('div', { className: 'gr' + (g.archived ? ' arch' : '') }, b, more);
  };
  const live = r.games.filter(g => !g.archived), arch = r.games.filter(g => g.archived);
  $('shelf').replaceChildren(...(live.length ? live.map(row) : [h('p', { textContent: 'Nothing yet' })]),
    ...(arch.length ? [h('button', { type: 'button', className: 'archh', ariaExpanded: String(openArch), onclick: () => { openArch = !openArch; shelf(true); } }, h('span', { textContent: `Archived · ${arch.length}` }), h('i', { ariaHidden: 'true' })),
      ...(openArch ? arch.map(row) : [])] : []));
  if (force) home(true);
}
// The ⋯ menu on a game row: Rename, Archive or Restore, Delete. Nothing that touches a building game.
function gameMenu(at, g) {
  document.querySelector('.gmenu')?.remove();
  const busy = g.slug === S.building, stopFirst = busy ? { disabled: true, title: 'Stop the build first' } : {};
  const close = () => { m.remove(); at.setAttribute('aria-expanded', 'false'); removeEventListener('pointerdown', away, true); removeEventListener('keydown', esc, true); };
  const away = e => { if (!m.contains(e.target) && e.target !== at) close(); }, esc = e => { if (e.key === 'Escape') { close(); at.focus(); } };
  const item = (t, fn, extra = {}) => h('button', { type: 'button', role: 'menuitem', textContent: t, onclick: () => { close(); fn(); }, ...extra });
  const m = h('div', { className: 'gmenu', role: 'menu' },
    item('Rename', () => askBox({ title: 'Rename game', value: g.name, ok: 'Save', done: async n => { await go('rename', { slug: g.slug, name: n }); shelf(true); } })),
    g.archived ? item('Restore', async () => { await go('archive', { slug: g.slug, on: false }); shelf(true); toast(`${g.name} is back in Your games`); })
      : item('Archive', async () => { const r = await go('archive', { slug: g.slug, on: true }); if (r?.ok) { shelf(true); toast(`${g.name} archived`); } }, stopFirst),
    item(sys('Show in Finder'), () => go('reveal', { slug: g.slug })),
    item('Save a copy…', () => keepCopy(g, false)),
    item('Save as zip…', () => keepCopy(g, true)),
    item('Move…', async () => { const r = await go('move', { slug: g.slug }); if (r?.ok) toast(`${g.name} now lives in ${short(r.to)}`); else if (r?.why) toast(r.why); }, stopFirst),
    item('Delete', () => askBox({ title: `Delete ${g.name}?`, text: 'Its versions go too. This can’t be undone.', ok: 'Delete', danger: true, done: async () => { const r = await go('remove', { slug: g.slug }); if (r?.ok) { shelf(true); toast(`${g.name} deleted`); } } }), { className: 'danger', ...stopFirst }));
  document.body.append(m); at.setAttribute('aria-expanded', 'true');
  const r = at.getBoundingClientRect(), top = Math.min(r.bottom + 4, innerHeight - m.offsetHeight - 8);
  m.style.left = Math.min(r.left - 6, innerWidth - m.offsetWidth - 8) + 'px'; m.style.top = top + 'px';
  addEventListener('pointerdown', away, true); addEventListener('keydown', esc, true); m.querySelector('button:not(:disabled)')?.focus();
}
const short = p => String(p || '').replace(/^\/Users\/[^/]+/, '~').replace(/\//g, ' › ').replace(/^~ › /, '');
async function keepCopy(g, zip) { const r = await go('savecopy', { slug: g.slug, zip }); if (r?.ok) toast(`Saved to ${short(r.to)}`); else if (r?.why) toast(r.why); }
// A small confirm or one-line question in the app's own style
function askBox({ title, text, value, ok, danger, done }) {
  const d = $('confirm'), input = value != null ? h('input', { value, maxLength: 40, ariaLabel: title }) : null;
  const go2 = async () => { const v = input ? input.value.trim() : true; if (!v) return input.focus(); d.close(); await done(v); };
  if (input) input.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); go2(); } };
  d.replaceChildren(h('h2', { id: 'confirm-h', textContent: title }), text ? h('p', { textContent: text }) : '', input || '',
    h('div', { className: 'row2' }, h('button', { type: 'button', className: 'ghost', textContent: 'Cancel', onclick: () => d.close() }), h('button', { type: 'button', className: 'pill' + (danger ? ' danger' : ''), textContent: ok, onclick: go2 })));
  d.showModal(); (input || d.querySelector('.ghost')).focus(); input?.select();
}
const fresh = async () => { atHome = false; if (S?.game && !await go('close') && S.game) return; goal = null; crew = kept = null; step(); };
const goHome = async () => { atHome = true; if (S?.game && !await go('close') && S.game) return; goal = null; crew = kept = null; step(); home(true); };
$('home').onclick = goHome; $('new').onclick = fresh; $('hireb').onclick = openHire; $('toolsb').onclick = openTools; $('helpb').onclick = e => { if (document.querySelector('.hmenu')) return document.querySelector('.hmenu').remove(), e.currentTarget.setAttribute('aria-expanded', 'false'); helpMenu(e.currentTarget); }; $('team').onclick = () => { if (S?.game) return openHire(); crew = null; step(); };
// phones: a top bar, a slide-in menu, and chat and game as two full screens
const phone = matchMedia('(max-width: 720px)'); phone.addEventListener('change', () => device());
const menu = on => { if (on) root.dataset.menu = 'open'; else delete root.dataset.menu; $('menu').setAttribute('aria-expanded', !!on); $('side').inert = phone.matches && !on; document.querySelector('main').inert = phone.matches && !!on; };
const tab = t => { root.dataset.tab = t; $('tochat').setAttribute('aria-pressed', t === 'chat'); $('togame').setAttribute('aria-pressed', t === 'game'); $('talk').inert = phone.matches && !!S?.game && t === 'game'; $('play').inert = phone.matches && t === 'chat'; if (t === 'chat') $('log').scrollTop = $('log').scrollHeight; };
$('menu').onclick = () => menu(root.dataset.menu !== 'open'); $('scrim').onclick = () => menu(false); $('side').addEventListener('click', e => { if (phone.matches && e.target.closest('button')) menu(false); }); addEventListener('keydown', e => { if (e.key === 'Escape' && root.dataset.menu) { menu(false); $('menu').focus(); } });
$('tochat').onclick = () => tab('chat'); $('togame').onclick = () => tab('game'); phone.addEventListener('change', () => { menu(false); tab(root.dataset.tab || 'game'); });
const sidebar = () => { root.dataset.side = phone.matches ? 'open' : sideWish ?? (S?.game || innerWidth < 720 ? 'thin' : 'open'); };
$('fold').onclick = () => { if (phone.matches) return; sideWish = root.dataset.side === 'open' ? 'thin' : 'open'; sidebar(); }; addEventListener('resize', sidebar);

/* ---------- the game's pixel avatar ---------- */
let face = null;
function wardrobe() {
  const swatch = (f, label) => { const b = h('button', { type: 'button', ariaLabel: label, onclick: () => wear(f) }, gameFace({ face: f }, 32)); b.setAttribute('aria-pressed', face.shape === f.shape); return b; };
  $('shapes').replaceChildren(...SHAPES.map(s => swatch({ ...face, shape: s }, s)), ...['a', 'b'].map((n, i) => swatch({ ...face, shape: `x${S.game.slug}${n}` }, `Creature ${i + 1}`)));
  $('colours').replaceChildren(...COLOURS.map((c, i) => { const b = h('button', { type: 'button', ariaLabel: `Colour ${i + 1}`, onclick: () => wear({ ...face, colour: c }) }); b.style.background = c; b.setAttribute('aria-pressed', face.colour === c); return b; }));
}
function wear(f) { face = f; wardrobe(); go('face', f); }
$('avatar').onclick = () => { face = S.game.face || guess(S.game.name + ' ' + S.game.slug.replace(/-/g, ' ')); wardrobe(); $('wardrobe').showModal(); };

/* ---------- Home: your games to continue, the Library, the Pass ---------- */
let atHome = true, homeKey = '';
const CHEV = d => { const b = h('span'); b.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'}"/></svg>`; return b.firstChild; };
function drag(t) { // mouse drag scrolls a row; a drag never counts as a click
  let x0 = null, s0 = 0, moved = false;
  t.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || e.button) return; x0 = e.clientX; s0 = t.scrollLeft; moved = false; });
  t.addEventListener('pointermove', e => { if (x0 == null) return; const d = e.clientX - x0; if (!moved && Math.abs(d) > 6) { moved = true; t.setPointerCapture(e.pointerId); t.classList.add('dragging'); } if (moved) t.scrollLeft = s0 - d; });
  const end = () => { x0 = null; t.classList.remove('dragging'); }; t.addEventListener('pointerup', end); t.addEventListener('pointercancel', end);
  t.addEventListener('click', e => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);
}
function rail(title, cards, kind) {
  if (!cards.length) return '';
  const track = h('div', { className: 'track ' + kind }, ...cards), ends = () => { l.disabled = track.scrollLeft < 4; r.disabled = track.scrollLeft + track.clientWidth > track.scrollWidth - 4; };
  const arrow = d => h('button', { type: 'button', className: 'arr ' + (d < 0 ? 'l' : 'r'), ariaLabel: d < 0 ? `Back through ${title}` : `More of ${title}`, onclick: () => track.scrollBy({ left: d * track.clientWidth * .8, behavior: 'smooth' }) }, CHEV(d));
  const l = arrow(-1), r = arrow(1); track.addEventListener('scroll', ends, { passive: true }); requestAnimationFrame(ends); drag(track);
  return h('section', { className: 'hrow', ariaLabel: title }, h('h2', { textContent: title }), h('div', { className: 'rail' }, l, track, r));
}
async function home(force) {
  if (root.dataset.step !== 'home' || !S) return;
  const k = `${S.building}|${shelfKey}`; if (!force && k === homeKey) return; homeKey = k;
  const libP = go('library'), [r, lib] = await Promise.all([go('games'), Promise.race([libP, new Promise(ok => setTimeout(ok, 400, null))])]); if (root.dataset.step !== 'home') return;
  if (!lib) libP.then(() => home(true)); // first run: Home shows at once, and the Library joins it when it has downloaded
  const mine = (r?.games || []).filter(g => !g.archived), byId = Object.fromEntries((lib?.games || []).map(x => [x.slug, x]));
  const yours = g => {
    const pic = g.cover?.wide, art = h('div', { className: 'hart' }), now = g.slug === S.building;
    if (pic) art.style.backgroundImage = `url("/thumb/${pic}")`; else { const f = g.face || guess(g.name + ' ' + g.slug.replace(/-/g, ' ')); art.classList.add('blank'); art.style.setProperty('--c', f.colour); art.append(gameFace({ ...g, face: f }, 64)); }
    const b = h('button', { type: 'button', className: 'hcard' + (now ? ' building' : ''), onclick: () => go('open', { slug: g.slug }) }, art,
      h('span', { className: 'hmeta' }, h('b', { textContent: g.name }), h('small', {}, now ? h('i', { className: 'beat', ariaHidden: 'true' }) : '', now ? 'Building now' : `Edited ${ago(g.at).replace(/^J/, 'j')}`)));
    const more = h('button', { type: 'button', className: 'more', ariaLabel: `More for ${g.name}`, ariaHasPopup: 'menu', onclick: e => { e.stopPropagation(); gameMenu(more, g); } }, '⋯');
    return h('div', { className: 'cc' }, b, more);
  };
  const poster = x => { const art = h('div', { className: 'hart' }); if (x.poster) art.style.backgroundImage = `url("/lib/${x.poster}")`;
    return h('button', { type: 'button', className: 'hposter', title: x.pitch, onclick: () => go('openlib', { slug: x.slug }) }, art, h('span', { className: 'hmeta' }, h('b', { textContent: x.title }), h('small', { textContent: x.genre }))); };
  const pass = h('button', { type: 'button', className: 'passcard', onclick: () => { atHome = false; goal = GOALS.find(g => g.key === 'pass'); crew = null; step(); } });
  pass.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${GOALS.find(g => g.key === 'pass').d}"/></svg>`;
  pass.append(h('span', {}, h('b', { textContent: 'Rage Prompt Pass: coming soon' }), h('small', { textContent: 'Make a game for it.' })));
  const first = h('button', { type: 'button', className: 'hhero', onclick: fresh }, h('b', { textContent: 'Make your first game' }), h('small', { textContent: 'Say what you want in your own words. Your AIs build it while you watch.' }));
  $('homev').replaceChildren(
    mine.length ? rail('Continue', mine.slice(0, 20).map(yours), 'wide') : first,
    rail('Staff picks', (lib?.picks || []).map(s => byId[s]).filter(Boolean).map(poster), 'tall'),
    rail('New in the Library', (lib?.fresh || []).map(s => byId[s]).filter(Boolean).map(poster), 'tall'),
    h('div', { className: 'passrow' }, pass));
}

/* ---------- the first question: the goal decides what gets built ---------- */
const GOALS = [
  { key: 'browser', chip: 'Play with friends', t: 'Play with friends', n: 'Runs in any browser. Nothing to install.', c: '#f2b5c7', d: 'M4 5h16v14H4zM4 9h16' },
  { key: 'steam', chip: 'Steam', t: 'Sell on Steam', n: 'A PC game with controller support. $100 Steam fee per game.', c: '#a9cfee', d: 'M4 5h16v11H4zM9 20h6M12 16v4' },
  { key: 'pass', chip: 'Pass', t: 'Rage Prompt Pass', n: 'Earn when people play it. Earning starts when the Pass launches.', c: '#f2c48d', d: 'M4 8h16v3a2 2 0 000 4v3H4v-3a2 2 0 000-4zM10 8v10' },
  { key: 'phone', chip: 'Phone game', t: 'Phone game', n: 'Touch controls, made for one hand.', c: '#aee0cf', d: 'M8 3h8v18H8zM11 18h2' },
  { key: 'roblox', chip: 'Roblox', t: 'Roblox', n: sys('Built inside Roblox Studio on this Mac.'), c: '#c4b5ee', d: 'M7 4l13 3-3 13-13-3zM11 10l3 .7-.7 3-3-.7z' },
  { key: 'browser', chip: 'Browser for now', t: 'Not sure yet', n: 'Start in the browser and decide later.', c: '#e9dba8', d: 'M9.500 9a2.500 2.500 0 114 2c-1 .8-1.500 1.200-1.500 2.500M12 17v.01' },
];
$('goals').replaceChildren(...GOALS.map(g => { const b = h('button', { type: 'button', className: 'goal', disabled: !!g.soon, onclick: () => { goal = g; crew = null; step(); } }); b.style.setProperty('--c', g.c); b.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${g.d}"/></svg>`; b.append(h('span', {}, h('b', { textContent: g.t }), h('small', { textContent: g.n }))); return b; }));
// one painted sky each: deep, shadow, body, light, spark
const SKIES = [['#1b1233', '#3a2060', '#7c3f86', '#e58fb0', '#ffd3c4'], ['#0c1630', '#1f2d66', '#3658a0', '#6fb4e0', '#8fe6e0'], ['#0b1d2a', '#12404f', '#1f7a7c', '#7fd0b4', '#e4f5b8'], ['#171522', '#2a2740', '#4a4470', '#8f86b8', '#d8d0f0'], ['#1d1430', '#47264f', '#97494f', '#eda565', '#ffe2a0']];
const drain = skies($('goals'), [...document.querySelectorAll('.goal')], SKIES);
splashes('#go', SKIES.filter((_, i) => i !== 3)); // the paint splash is the build button's alone
// Step 1 for anyone with no AI connected (and whenever they ask to connect more): link accounts, then pick a team.
let linking = false;
const anyOn = () => !!S?.accounts?.some(a => a.signedIn);
const NEEDS = { claude: 'Uses your Claude subscription', chatgpt: 'Uses your ChatGPT account', grok: 'Uses SuperGrok, or a key from xAI', gemini: 'Needs a key from Google (a long code you copy from its site)', deepseek: 'Needs a key from DeepSeek. Paid per use' };
function drawConnect() {
  const on = anyOn();
  const box = $('conn'), typing = box.querySelector('.keyform input'); if (typing && (typing.value || document.activeElement === typing)) return; // never wipe a key being pasted
  const keep = box.querySelector('.ctiles')?.scrollLeft || 0;
  const ORDER = ['claude', 'chatgpt', 'grok', 'gemini', 'deepseek'], at = a => (ORDER.indexOf(a.id) + 1) || 99;
  const keySlot = h('div', { className: 'ckey' });
  const tiles = [...S.accounts].sort((x, y) => at(x) - at(y)).map(a => {
    const c = seatTint(a.id), free = a.signedIn && !a.key && /free/i.test(a.tier || ''); let act;
    if (a.signedIn) act = h('span', { className: 'cok', textContent: a.key ? 'Connected' : a.tier ? `${free ? 'Free' : a.tier} plan` : 'Connected' });
    else if (!a.installed) act = h('a', { className: 'cact', href: a.get, target: '_blank', rel: 'noopener', textContent: 'Install' });
    else if (a.key) act = h('button', { type: 'button', className: 'cact', textContent: 'Add key', onclick: () => { keySlot.replaceChildren(keyForm(a)); } });
    else act = h('button', { type: 'button', className: 'cact', textContent: 'Sign in', onclick: async e => { e.target.disabled = true; e.target.textContent = 'Check your browser'; const r = await go('signin', { id: a.id }); toast(r?.ok ? `${a.name} is connected` : `${a.name} didn’t connect. Try again`); } });
    const note = free ? `Free plan: tight limits and smaller models. Sign in with a paid ${a.name} account for its bigger ones.`
      : !a.signedIn && !a.installed ? (a.id === 'deepseek' ? 'Runs through Claude’s free app, so install that first.' : sys('Its free app isn’t on this Mac yet.')) : '';
    const join = !a.signedIn && a.installed && a.join ? h('a', { href: a.join, target: '_blank', rel: 'noopener', className: 'cjoin', textContent: a.key ? 'Get a key' : 'Create an account' }) : h('span', { className: 'cjoin', ariaHidden: 'true' }); // same space on every tile, so the buttons line up
    const t = h('div', { className: 'ctile' + (a.signedIn ? ' on' : '') + (free ? ' free' : '') },
      h('div', { className: 'ctop' }, aiFace(a.id, c, 28), a.signedIn ? h('i', { className: 'cdot', title: 'Connected' }) : ''),
      h('b', { textContent: a.name }), h('span', { className: 'cneed', textContent: NEEDS[a.id] || a.plan }),
      note ? h('small', { textContent: note }) : '', h('div', { className: 'cbot' }, act, join));
    t.style.setProperty('--c', c); return t;
  });
  const row = h('div', { className: 'ctiles' }, ...tiles);
  const nav = d => h('button', { type: 'button', className: 'cnav ' + (d < 0 ? 'l' : 'r'), ariaLabel: d < 0 ? 'Previous' : 'More AIs', onclick: () => row.scrollBy({ left: d * 400, behavior: calm ? 'auto' : 'smooth' }) }, h('span', { textContent: d < 0 ? '‹' : '›' }));
  const strip = h('div', { className: 'cstrip' }, row, nav(-1), nav(1));
  const edges = () => { const max = row.scrollWidth - row.clientWidth - 2; strip.classList.toggle('atl', row.scrollLeft <= 2); strip.classList.toggle('atr', row.scrollLeft >= max); };
  row.addEventListener('scroll', edges, { passive: true }); new ResizeObserver(edges).observe(row);
  row.addEventListener('wheel', e => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && row.scrollWidth > row.clientWidth) { e.preventDefault(); row.scrollLeft += e.deltaY; } }, { passive: false });
  const facts = h('div', { className: 'cfacts' }, ...[
    ['Plans', 'The Lead turns what you ask for into a plan and hands out the jobs.'],
    ['Checks', 'The others build, design and test, and check each other’s work.'],
    ['Keeps going', 'If one AI reaches its plan’s limit, the rest carry on.']].map(([b, t]) => h('div', {}, h('b', { textContent: b }), h('span', { textContent: t }))));
  box.replaceChildren(h('p', { className: 'clead', textContent: 'Each AI you connect joins your team. More AIs usually means better games.' }), strip, keySlot, facts,
    h('div', { className: 'crewfoot' }, h('p', { className: 'hint', textContent: on ? '' : 'Connect at least one AI to continue.' }),
      h('button', { type: 'button', className: 'pill', textContent: 'Continue', disabled: !on, onclick: () => { linking = false; step(); } }),
      h('a', { className: 'hlink', href: HELP.connect, target: '_blank', rel: 'noopener', textContent: 'Help with connecting' })));
  row.scrollLeft = keep; requestAnimationFrame(edges);
}
// Back from installing or signing in elsewhere: look again, so Install turns into Sign in (and Sign in into Connected) without a restart.
let lastCheck = 0;
const recheckSoon = () => { if (Date.now() - lastCheck < 4000) return; lastCheck = Date.now(); go('recheck'); };
addEventListener('focus', () => { if (root.dataset.step === 'connect') recheckSoon(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && root.dataset.step === 'connect') recheckSoon(); });
function step() {
  drain?.(); root.dataset.step = atHome ? 'home' : S && (linking || !anyOn()) ? 'connect' : !goal ? 'goal' : !crew ? 'team' : 'describe';
  if (root.dataset.step === 'connect') { drawConnect(); recheckSoon(); }
  $('ask').textContent = root.dataset.step === 'connect' ? 'Connect your AIs' : !goal ? 'Where will people play it?' : !crew ? "Who's on the team?" : 'What do you want to build?';
  $('goalchip').textContent = goal?.chip || '';
  if (goal && !crew && S && root.dataset.step === 'team') { editor($('crew'), kept ? { team: kept.team.map(m => ({ ...m })) } : { team: S.suggest.map(m => ({ ...m })) }, d => { crew = kept = d; step(); $('say').focus(); }, 'Looks good',
    () => h('p', { className: 'bigger' }, 'Want bigger models? ', h('button', { type: 'button', textContent: 'Connect a paid account', onclick: () => { closePick?.(); linking = true; step(); } }))); }
  if (S) drawTable(); plan();
}
$('goalchip').onclick = () => { goal = null; crew = null; step(); };

/* ---------- keeping up with the engine ---------- */
// Test view only: #fake-build shows the open game as if Fable were building it, so the build layout can be checked without an AI turn.
function paint(next) {
  if ((HASH.has('fake-build') || HASH.has('fake-cover')) && next?.game && !next.busy) next = { ...next, busy: { slug: next.game.slug, who: Object.keys(next.seats || {}).find(k => /fable/.test(k)) || Object.keys(next.seats || {})[0], phase: HASH.has('fake-cover') ? 'cover' : 'fix', since: Date.now() - 34e3 } };
  const v = next.game ? 'room' : 'start';
  const apply = () => {
    const was = S; S = next; root.dataset.view = v; $('gname').textContent = S.game?.name || ''; $('barname').textContent = S.game?.name || 'Rage Prompt'; if (was?.game?.slug !== S.game?.slug || !root.dataset.tab) { tab('game'); menu(false); } $('aim').textContent = S.game ? GOALS.find(g => g.key === (S.game.goal || 'browser')).chip.replace('Play with friends', 'Browser') : ''; if (S.game) { goal = null; $('avatar').replaceChildren(gameFace(S.game, 16)); } step(); sidebar(); shelf();
    drawTable(); talk(); rejoin(); stage(); stageNote(); plan(); updateNote(); $('hv').textContent = S.version ? `${S.version} beta` : ''; $('go').ariaLabel = S.game ? 'Send' : 'Build it';
    if (was?.game && was.game.slug === S.game?.slug && !was.game.ready && S.game.ready) { tab('game'); load(); slash(); }
    if (S.busy && S.queue.length) toast(`${S.queue.length} more to do after this`);
    device();
    if (S.game) atHome = true; else if (atHome && root.dataset.step !== 'home') step(); // leaving a game lands on Home
    if (!S.game && root.dataset.step === 'connect') drawConnect(); // fresh install or sign-in news
    if (!S.game && atHome) home();
    if ($('hire').open && !S.game) people(); if ($('toolsd').open) drawTools(); if (!$('film').hidden) film(!!S.game);
  };
  apply();
}
function connect() {
  const es = new EventSource('/live?t=' + TOKEN);
  es.onmessage = e => {
    const d = JSON.parse(e.data); if (d.type === 'state') { if (d.state.note && !noteShown) { noteShown = true; toast(d.state.note); go('noted'); } return paint(d.state); } if (!S) return;
    if (d.type === 'edit' && S.game) { const i = S.game.messages.findIndex(m => m.at === d.m.at && m.who === d.m.who); if (i >= 0) { S.game.messages[i] = d.m; const old = $('log').querySelector(`[data-ai="${d.m.at}"]`), open = old?.querySelector('details')?.open; if (old) { const e = bit(d.m); e.style.setProperty('--c', tint(d.m.who)); if (open) e.querySelector('details')?.setAttribute('open', ''); old.replaceWith(e); } } }
    if (d.type === 'say') { if (S.game && !S.game.messages.some(m => m.at === d.m.at && m.who === d.m.who)) S.game.messages.push(d.m); talk(); }
    if (d.type === 'phase') { S.busy = { ...(S.busy || { since: Date.now() }), who: d.who, phase: d.phase, act: '', lines: 0 }; drawTable(); stage(); }
    if (d.type === 'act' && S.busy) { S.busy.act = d.text; drawTable(); }
    if (d.type === 'round' && S.busy) { S.busy.round = d.n; stage(); }
    if (d.type === 'lines' && S.busy) { S.busy.lines = d.n; stage(); }
    if (d.type === 'file' || d.type === 'code' || d.type === 'thought') { const had = bench.any(); bench[d.type](d.type === 'file' ? d : d.text); if (!had) stage(); }
    if (d.type === 'saved' && S.game && !S.game.ready && S.game.goal !== 'roblox') peek.load(`${GAME}/${S.game.slug}/`, () => { stage(); Lines.hit(.5); });
    if (d.type === 'read') { const m = S.game?.messages.find(m => m.at === d.at), el = $('log').querySelector(`[data-at="${d.at}"] .wait`); if (m) { if (d.off) m.wait = 'off'; else delete m.wait; } if (el) d.off ? el.replaceWith(waiting({ wait: 'off' })) : el.remove(); }
    if (d.type === 'unsent') { S.game.messages = S.game.messages.filter(m => m.at !== d.at); $('log').querySelector(`[data-at="${d.at}"]`)?.remove(); shown = S.game.messages.length; }
    if (d.type === 'accounts') { fuel(d.accounts); if (root.dataset.step === 'connect') drawConnect(); else if (!S.game && !atHome && !anyOn()) step(); }
    if (d.type === 'ear') hearing(d);
    if (d.type === 'cover') shoot(d);
    if (d.type === 'test') { if (!S.game.ready) slash(); S.game.ready = true; stage(); load(); testId = d.id; setTimeout(() => { if (testId === d.id) startTest(); }, 5000); }
    if (d.type === 'reload') load();
  };
  es.onerror = () => { es.close(); toast('Lost the engine. Reconnecting'); backSoon(); };
}
connect();
// The newest message never hides under the input box: while the chat is at its end, it stays at its end as things around it change size.
{ const l = $('log'); let pinned = true; l.addEventListener('scroll', () => { pinned = l.scrollHeight - l.scrollTop - l.clientHeight < 24; }, { passive: true }); new ResizeObserver(() => { if (pinned) l.scrollTop = l.scrollHeight; }).observe(l); }

// Quick tooltips for the thin sidebar, where names are hidden (the sidebar clips anything drawn inside it).
{ const tip = h('div', { id: 'tip', role: 'tooltip' }); document.body.append(tip); let on = null;
  const hide = () => { tip.classList.remove('on'); on = null; };
  $('side').addEventListener('pointerover', e => { const t = e.target.closest('[data-tip]'); if (!t || root.dataset.side !== 'thin' || phone.matches) return hide(); if (t === on) return; on = t; tip.textContent = t.dataset.tip; const r = t.getBoundingClientRect(); tip.style.left = r.right + 10 + 'px'; tip.style.top = r.top + r.height / 2 + 'px'; tip.classList.add('on'); });
  $('side').addEventListener('pointerleave', hide); $('side').addEventListener('pointerdown', hide); addEventListener('scroll', hide, true); }
// Opening a Details or a receipt near the bottom of the thread: scroll so all of it shows above the composer.
$('log').addEventListener('toggle', e => { const d = e.target; if (d.tagName === 'DETAILS' && d.open) requestAnimationFrame(() => d.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' })); }, true);
