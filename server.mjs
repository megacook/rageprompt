// Rage Prompt: runs on this computer only. App on 4180, games on 4181 (kept apart so a game can't control the app).
import { VERSION, diagnostics } from './help.mjs'; // first, so it sees every error line
import http from 'node:http';
import { randomBytes } from 'node:crypto';
import { execFile } from 'node:child_process';
import { readFile, writeFile, mkdir, readdir, rename, mkdtemp, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ask, SEATS, ALIASES, COMPANIES, planRefused, checkAccounts, publicAccounts, account, usable, signIn, usageSnapshot, restoreUsage, readChatGPTUsage, readBalance, stopAll } from './ais.mjs';
import { saveKey, removeKey, KEY_SHAPE } from './keys.mjs';
import { checkTools, publicTools, toolRules, askedAssets, stripAssets, makeAssets, DEFAULT_BUDGET, toolReady } from './tools.mjs';
import { ROUNDS, BUILDER, CHECKER, TALKER, GOALS, TOOLS, TIDIER, ROLES, LEAD, HELPER, ROBLOX_BUILDER, ROBLOX_ROUNDS, ROBLOX_CHECKER, COVER, PHONE_CHECK, coverAsk, nextSteps, leadReply, leadBrief, talkBuild, wantsFolder } from './rules.mjs';
import { studio, playtest, mirror } from './roblox/studio.mjs';
import { canHear, listen } from './voice/ears.mjs';
import { library } from './library.mjs';
import { updater, noteMigration } from './updater.mjs';
import { migrate } from './migrate.mjs';
import { stats } from './stats.mjs';
import { OS, writeAtomic } from './os.mjs';
import { existsSync } from 'node:fs';
import { LIBRARY, folderName, freePath, safeFolder, copyChecked, zipGame, reveal, pickFolder, stash } from './places.mjs';

// CODE is this program's folder. ROOT holds games/ and data/: the same folder when run from source, and the folder above
// when installed (the program lives in Rage Prompt/app, so an update can swap it without going near anyone's games).
const CODE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = process.env.RAGE_DATA ? path.resolve(process.env.RAGE_DATA) : path.basename(CODE) === 'app' && existsSync(path.join(CODE, '..', 'node')) ? path.dirname(CODE) : CODE;
const APP = Number(process.env.PORT) || 4180, GAME = APP + 1;
const GAMES = path.join(ROOT, 'games'), DATA = path.join(ROOT, 'data');
const NOT_GAMES = new Set(['usage.json', 'settings.json', 'meta.json', 'update.json', 'stats.json']), isGame = f => f.endsWith('.json') && !NOT_GAMES.has(f);
const TOKEN = randomBytes(18).toString('base64url');
const lib = library(DATA), ASSET_DIR = path.join(CODE, 'vendor', 'assets');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.wav': 'audio/wav', '.mp3': 'audio/mpeg' };

/* ---------- the room ---------- */
const room = { game: null, busy: null, queue: [], notes: [], last: {} }; // last: each game's most recent build stream, so it is there when you come back

/* ---------- the team: chosen per game. One AI can hold several roles ---------- */
// room.game is the game you are looking at; room.work is the game being built. They can differ.
const W = () => room.work || room.game, here = () => !room.work || room.game === room.work;
const out = (type, data) => { if (here()) send(type, data); }; // live build events only reach the screen showing that game
const team = (g = W()) => (g?.team || []).map(m => ALIASES[m.seat] ? { ...m, seat: ALIASES[m.seat] } : m); // older saves used one seat per company
const holds = (role, list = team()) => list.filter(m => m.role === role).map(m => m.seat);
const onTeam = (g = W()) => [...new Set(team(g).map(m => m.seat))];
const roleOf = seat => team().filter(m => m.seat === seat).map(m => ROLES[m.role].name).join(' and ');
function suggestTeam() {
  const ok = s => SEATS[s] && usable(s), pick = list => list.find(ok);
  const best = acc => { const all = Object.keys(SEATS).filter(k => SEATS[k].account === acc && ok(k)); return all.find(k => SEATS[k].listed) || all[0]; }; // strongest the account's own tool offers, else strongest known
  const build = pick(['sonnet', best('chatgpt'), 'opus', best('gemini'), best('grok'), best('deepseek')].filter(Boolean)); if (!build) return [];
  const t = [{ seat: pick(['fable', 'opus', best('chatgpt'), 'sonnet', best('gemini'), best('grok'), best('deepseek')].filter(Boolean)), role: 'lead' }, { seat: build, role: 'builder' }];
  const other = [best('chatgpt'), 'opus', 'sonnet', best('grok'), best('deepseek')].filter(Boolean).find(s => ok(s) && SEATS[s].account !== SEATS[build].account);
  if (other) t.push({ seat: other, role: 'designer' });
  const art = best('gemini'); if (art) t.push({ seat: art, role: 'artist' }); // Gemini leans to looks
  const quick = pick(['haiku', 'gpt-6-luna', 'deepseek-flash', 'gemini-3-5-flash', 'sonnet', best('chatgpt'), best('grok')].filter(Boolean)); if (quick) t.push({ seat: quick, role: 'tester' });
  return t;
}
// A seat counts only if its account is connected right now. Plan refusals are still found out at run time.
const connected = seat => { const a = account(SEATS[seat]?.account); return !!(a?.installed && a.signedIn); };
function cleanTeam(list) {
  const t = (Array.isArray(list) ? list : []).map(m => ALIASES[m?.seat] ? { ...m, seat: ALIASES[m.seat] } : m).filter(m => Object.hasOwn(SEATS, m?.seat) && Object.hasOwn(ROLES, m?.role) && connected(m.seat)).map(m => ({ seat: m.seat, role: m.role }))
    .filter((m, i, a) => a.findIndex(x => x.seat === m.seat && x.role === m.role) === i).slice(0, 8);
  if (!holds('builder', t).length) throw new Error('The team needs a Builder');
  if (!holds('lead', t).length) t.unshift({ seat: holds('builder', t)[0], role: 'lead' });
  return t;
}
const STUDIO_SAYS = {
  'not-installed': `Roblox games are built inside Roblox Studio, and it isn’t on this ${OS.name === 'win' ? 'PC' : 'Mac'} yet. Install it free from roblox.com/create and sign in, then send this again.`,
  'not-connected': 'Roblox Studio isn’t connected. Open Studio with a place open, then in the Assistant panel choose … › Manage MCP Servers and switch on “Enable Studio as MCP server”. Then send this again.',
};
const lowOn = () => onTeam().some(s => (account(SEATS[s].account)?.energy ?? 100) < 15);
const clients = new Set();
// Windows: the window is an Edge app window, which can't tell the launcher when it closes. So the server stops itself once
// no window has been connected for 15 seconds (a reload takes about one), after any build has finished. The launcher then finishes up.
function windowGone() {
  if (process.env.RAGE_SHELL !== 'win') return;
  clearTimeout(windowGone.t); windowGone.t = setTimeout(async () => { if (clients.size) return; if (room.work) return windowGone(); await st.flush().catch(() => {}); process.exit(0); }, 15000);
}
const send = (type, data = {}) => { const m = `data: ${JSON.stringify({ type, ...data })}\n\n`; for (const c of clients) c.write(m); };
const view = () => ({
  game: room.game && { slug: room.game.slug, name: room.game.name, messages: room.game.messages, saves: room.game.saves, ready: room.game.ready, goal: room.game.goal, face: room.game.face, cover: room.game.cover || null, openFixes: room.game.ready ? stillOpen(room.game).split('\n').filter(Boolean).length && 1 : 0, coverNext: room.queue.some(q => q.cover && q.game === room.game) },
  busy: room.busy && here() && { who: room.busy.who, phase: room.busy.phase, since: room.busy.since, lines: room.busy.lines, act: room.busy.act, live: room.busy.live, round: room.busy.round },
  tools: room.tools || [], gameTools: room.game && { budget: room.game.tools?.budget ?? DEFAULT_BUDGET, spent: room.game.tools?.spent || 0, blender: !!room.game.tools?.blender },
  version: VERSION, system: OS.name, update: upd.state(), stats: st.on(), note: settings.libraryNote || null, ears: room.ears, queue: room.queue.map(q => q.text), building: room.work?.slug || null, studio: room.studio || null, last: room.busy && here() ? null : room.last[room.game?.slug] || null, team: team(room.game), suggest: suggestTeam(), roles: Object.fromEntries(Object.entries(ROLES).map(([k, r]) => [k, { name: r.name, does: r.does }])), accounts: publicAccounts(),
  seats: Object.fromEntries(Object.entries(SEATS).map(([k, s]) => [k, { name: s.name, about: s.about, account: s.account, usable: usable(k), plan: s.plan, order: s.order, refused: planRefused(k) }])), companies: COMPANIES,
});
const sync = () => { send('state', { state: view() }); st.accounts(publicAccounts().filter(a => a.installed && a.signedIn).map(a => a.id)); st.tools((room.tools || []).filter(t => t.ready).map(t => t.id)); };
const upd = updater({ code: CODE, root: ROOT, version: VERSION, onChange: () => sync() });
const st = stats({ root: ROOT, version: VERSION, installed: upd.installed }), track = st.track; // anonymous usage stats: see stats.mjs for exactly what
const file = slug => path.join(DATA, `${slug}.json`);
// Saves of one game run one after another, each written whole (writeAtomic), so two saves at once can't clash.
const saving = new Map();
async function keep(g = W()) {
  if (!g) return;
  const next = (saving.get(g.slug) || Promise.resolve()).catch(() => {}).then(() => writeAtomic(file(g.slug), JSON.stringify(g)));
  saving.set(g.slug, next); try { await next; } finally { if (saving.get(g.slug) === next) saving.delete(g.slug); }
}
async function say(who, text, extra = {}, g = W()) {
  const m = { who, text, at: Date.now(), ...extra };
  g.messages.push(m); if (g === room.game) send('say', { m }); await keep(g); return m;
}

/* ---------- save points: git, kept outside the game folder so no AI can touch the history ---------- */
// Each game's files live in a folder the player can find (g.folder, by default ~/Documents/Rage Prompt/<Game Name>).
const folders = new Map(); // slug -> folder, checked when loaded
const dir = slug => folders.get(slug) || path.join(GAMES, slug);
const inLibrary = p => path.dirname(p) === path.resolve(LIBRARY);
async function setFolder(g, to) { // the game now lives at `to`: saved conversations were tied to the old folder, so they start fresh
  g.folder = to; folders.set(g.slug, to); g.sessions = {}; await keep(g);
}
async function refolder(g) { // after the game gets its real name, its folder in the library follows (never while an AI is in it)
  const now = dir(g.slug); if (!g.folder || !inLibrary(now) || path.basename(now) === folderName(g.name)) return;
  try { const to = await freePath(LIBRARY, g.name, [...folders.values()]); await rename(now, to); await setFolder(g, to); } catch (e) { console.error('Could not rename the game folder:', e.message); }
}
async function settleFolders() { // on start: know where every game is, and bring old ones out of the hidden app folder
  await mkdir(LIBRARY, { recursive: true }); let moved = 0;
  for (const f of await readdir(DATA)) if (isGame(f)) {
    let g; try { g = JSON.parse(await readFile(path.join(DATA, f), 'utf8')); if (!g.slug || f !== g.slug + '.json') continue; } catch { continue; }
    if (g.folder) { const ok = await safeFolder(g.folder, ROOT); if (ok) { folders.set(g.slug, ok); continue; } }
    const old = path.join(GAMES, g.slug); try { if (!(await stat(old)).isDirectory()) continue; } catch { continue; }
    try {
      const to = await freePath(LIBRARY, g.name, [...folders.values()]);
      if (!(await copyChecked(old, to))) { console.error('Copy of', g.slug, 'did not check out; it stays where it was'); continue; }
      await setFolder(g, to); moved++;
      await stash(old, path.join(TRASH, `${g.slug}-${Date.now()}`, g.slug + '.before-move')); // kept 30 days, like a deleted game
    } catch (e) { console.error('Could not move', g.slug, e.message); }
  }
  if (moved && !settings.libraryTold) settings.libraryNote = `Your games now live in Documents › ${path.basename(LIBRARY)}.`;
}
const git = (slug, ...a) => new Promise((ok, no) => execFile(OS.git, ['-c', 'user.name=Rage Prompt', '-c', 'user.email=saves@localhost', '-c', 'core.hooksPath=/dev/null', '-c', 'commit.gpgsign=false',
  `--git-dir=${path.join(DATA, slug + '.git')}`, `--work-tree=${dir(slug)}`, ...a], { cwd: dir(slug), maxBuffer: 1e7 }, (e, out, er) => e ? no(new Error(er || e.message)) : ok(out.trim())));
async function snapshot(note, g = W()) {
  const s = g.slug;
  await git(s, 'add', '-A'); await git(s, 'commit', '--allow-empty', '-q', '-m', note.slice(0, 200) || 'save');
  return git(s, 'rev-parse', 'HEAD');
}

async function newGame(text, goal, crew) {
  const words = text.toLowerCase().replace(/[^a-z0-9 ]/g, '').split(/\s+/).filter(w => w.length > 2 && !/^(make|build|want|the|fuck\w*|shit\w*|damn|bloody|game|and|with|for|that|some|you|please|now|just|get|where)$/.test(w)).slice(0, 3);
  const slug = `${words.join('-') || 'game'}-${randomBytes(2).toString('hex')}`;
  const name = words.map(w => w[0].toUpperCase() + w.slice(1)).join(' ') || 'Untitled game', folder = await freePath(LIBRARY, name, [...folders.values()]);
  await mkdir(folder, { recursive: true }); folders.set(slug, folder);
  room.game = { slug, folder, name: words.map(w => w[0].toUpperCase() + w.slice(1)).join(' ') || 'Untitled game', messages: [], saves: [], next: [], sessions: {}, ready: false, goal: Object.hasOwn(GOALS, goal) ? goal : 'browser', team: [], made: Date.now() };
  try { room.game.team = cleanTeam(crew); } catch { room.game.team = suggestTeam(); }
  track('game_created', { platform: room.game.goal, team_size: room.game.team.length });
  await git(slug, 'init', '-q'); await keep(room.game);
}
async function openGame(slug) {
  if (!/^[a-z0-9-]+$/.test(slug)) throw new Error('bad name');
  room.game = room.work?.slug === slug ? room.work : JSON.parse(await readFile(file(slug), 'utf8'));
  if (!room.game.team?.length) { room.game.team = suggestTeam(); } // games made before teams
  // The app closed (or crashed) while the team was working on this game: the player's last message never got its answer.
  // Say so once, quietly, with a way to carry on, instead of leaving it hanging.
  const g = room.game;
  if (g.working && room.work?.slug !== slug && !room.queue.some(q => q.game?.slug === slug)) {
    const job = typeof g.working === 'object' ? g.working : { cover: false, text: g.messages.findLast(m => m.who === 'you')?.text || '' };
    delete g.working; for (const m of g.messages) if (m.wait === true) delete m.wait;
    if (!g.messages.at(-1)?.resume) g.messages.push({ who: 'room', text: job.cover ? 'The app closed while the cover was being made, so it stopped part way.' : 'The app closed while your team was working on this, so it stopped part way.', at: Date.now(), resume: { cover: !!job.cover, text: job.text } }); await keep(g);
  }
}
/* ---------- rename, archive, delete: only ever paths inside games/ and data/ ---------- */
const TRASH = path.join(DATA, 'trash');
async function real(slug) { // a slug from the page is only trusted once it names a saved game
  if (typeof slug !== 'string' || !/^[a-z0-9][a-z0-9-]{0,80}$/.test(slug)) return null;
  try { const g = room.game?.slug === slug ? room.game : room.work?.slug === slug ? room.work : JSON.parse(await readFile(file(slug), 'utf8')); return g.slug === slug ? g : null; } catch { return null; }
}
const inside = (root, p) => { const r = path.resolve(p); return r.startsWith(path.resolve(root) + path.sep) ? r : null; };
async function trash(slug) {
  const bin = inside(TRASH, path.join(TRASH, `${slug}-${Date.now()}`)); await mkdir(bin, { recursive: true });
  const thumbs = (await readdir(DATA)).filter(f => f.startsWith(slug + '-') && f.endsWith('.jpg'));
  for (const p of [file(slug), path.join(DATA, slug + '.git'), ...thumbs.map(f => path.join(DATA, f))]) {
    const ok = inside(DATA, p); if (!ok) continue;
    try { await rename(ok, path.join(bin, path.basename(ok))); } catch {}
  }
  const own = folders.get(slug) || inside(GAMES, path.join(GAMES, slug)); // the game's own folder, wherever it lives
  if (own) try { await stash(own, path.join(bin, slug + '.game')); } catch {}
  folders.delete(slug);
}
async function emptyTrash() { // the silent safety net: deleted games stay 30 days, then go
  try { for (const f of await readdir(TRASH)) { const p = inside(TRASH, path.join(TRASH, f)); if (p && Date.now() - (await stat(p)).mtimeMs > 30 * 864e5) await rm(p, { recursive: true, force: true }); } } catch {}
}
async function listGames() {
  const all = [];
  for (const f of await readdir(DATA)) if (isGame(f)) try {
    const g = JSON.parse(await readFile(path.join(DATA, f), 'utf8')); const last = g.saves.at(-1);
    all.push({ slug: g.slug, name: g.name, face: g.face, thumb: g.cover?.wide || last?.thumb || null, cover: g.cover || null, saves: g.saves.length, at: last?.at || g.made, archived: !!g.archived });
  } catch {}
  return all.sort((a, b) => b.at - a.at);
}

/* ---------- the real test: the app loads the game, plays it and reports ---------- */
let waiting = null;
function testGame() {
  if (W()?.goal === 'roblox') return playtest(); // no browser for Roblox: Studio plays it and the output is read
  if (!clients.size) return Promise.resolve({ skipped: 'The app window was closed' });
  if (!here()) return Promise.resolve({ skipped: 'You were looking at another game, so it was not play-tested' });
  return new Promise(ok => {
    const id = randomBytes(6).toString('hex');
    const t = setTimeout(() => { waiting = null; ok({ skipped: 'The test ran out of time' }); }, 55000);
    waiting = { id, done: r => { clearTimeout(t); waiting = null; ok(r); } };
    send('test', { id });
  });
}
// The play test runs in the window you are looking at, so leaving the game mid-test ends it honestly.
function leaving(slug) { if (waiting && room.work && room.game === room.work && slug !== room.work.slug) waiting.done({ skipped: 'You switched games during the play test' }); }
const failed = r => (r.checks || []).filter(c => c.ok === false);
const errorText = r => [...failed(r).map(c => `FAILED: ${c.name}${c.why ? ` (${c.why})` : ''}`), ...(r.errors || []).map(e => `ERROR: ${e}`)].join('\n').slice(0, 3000);

/* ---------- one yell, start to finish ---------- */
const OLD_NAMES = { chatgpt: 'ChatGPT', grok: 'Grok' }; // seats from before every model had its own
const friend = who => SEATS[who]?.name || OLD_NAMES[who] || String(who);
function phase(who, name) { Object.assign(room.busy, { who, phase: name, act: '', lines: 0 }); out('phase', { who, phase: name }); }
// What the builder is typing right now, so the player can watch. Sent in small batches.
let spill = null;
const pour = (kind, text) => {
  if (spill && spill.kind !== kind) flush();
  if (spill) { spill.text += text; return; }
  spill = { kind, text, t: setTimeout(flush, 90) };
};
function flush() { if (!spill) return; clearTimeout(spill.t); const { kind, text } = spill; spill = null; out(kind, { text }); }
function watch(e) {
  const L = room.busy.live ||= { files: [], code: '', thought: '' };
  if (e.file) { flush(); L.files.push({ ...e.file, lines: 1 }); if (L.files.length > 60) L.files.shift(); L.code = ''; out('file', e.file); }
  if (e.code) { const f = L.files.at(-1); if (f) f.lines += (e.code.match(/\n/g) || []).length; L.code = (L.code + e.code).slice(-9000); pour('code', e.code); }
  if (e.thought) { L.thought = (L.thought + e.thought).slice(-2500); pour('thought', e.thought); }
}
const live = who => e => {
  if (!room.busy) return;
  if (e.file || e.code || e.thought) return watch(e);
  if (e.saved) { flush(); out('saved'); return; }
  if (e.act) { room.busy.act = e.act; out('act', { who, text: e.act }); }
  if (e.lines) { room.busy.lines = e.lines; out('lines', { who, n: e.lines }); }
  if (e.energy) send('accounts', { accounts: publicAccounts() });
};
// The Builder writes. If it can't work, the Lead or anyone else on the team takes over.
const turn = async (who, job, refused = null) => {
  const t0 = Date.now(), g = W();
  if (room.busy) { room.busy.turns = (room.busy.turns || 0) + 1; (room.busy.used ||= new Set()).add(SEATS[who].account); }
  if (g?.goal === 'phone' && job.role === 'tester') job = { ...job, system: String(job.system || '') + PHONE_CHECK };
  if (g?.goal === 'roblox') job = { ...job, studio: true, system: String(job.system || '').replace(BUILDER, ROBLOX_BUILDER).replace(CHECKER, ROBLOX_CHECKER) + (room.studio?.ok ? '\n\nRoblox Studio is open and connected right now: the app checked a moment ago. Any earlier message saying it was missing is out of date.' : '') };
  const r = await ask(who, job); tally(who, job.role || 'builder', Date.now() - t0, g);
  if (r.empty) { const a = SEATS[who].account; if (!(limitSaid[a] > Date.now() - 3600e3)) { limitSaid[a] = Date.now(); track('limit_hit', { vendor: a }); } }
  if (!r.ok && g && !job.signal?.aborted && !connected(who)) { // signed out mid-game: say so once, and a connected teammate carries on
    const acc = account(SEATS[who].account), alt = onTeam(g).find(k => k !== who && usable(k)) || Object.keys(SEATS).find(usable);
    if (!g.lostSaid?.includes(acc.id)) { (g.lostSaid ||= []).push(acc.id); await say('room', `${acc.name} is signed out, so ${alt ? friend(alt) + ' is carrying on' : 'nobody can carry on yet'}. Reconnect ${acc.name} in Connect AIs to bring it back.`, {}, g); }
    sync(); if (alt) return turn(alt, { ...job, session: g.sessions?.[alt] }, refused);
  }
  if (r.ok && g?.lostSaid?.includes(SEATS[who].account)) g.lostSaid = g.lostSaid.filter(x => x !== SEATS[who].account);
  if (r.noplan && !job.signal?.aborted && g) { // the plan said no: quietly move this job to the next best model, then say so once
    const alt = fallback(who, g);
    if (alt) { g.team = cleanTeam(team(g).map(m => m.seat === who ? { ...m, seat: alt } : m)); await keep(g); sync(); return turn(alt, { ...job, session: g.sessions?.[alt] }, refused || who); }
    await say('room', `Your plan doesn’t include ${friend(refused || who)}.${SEATS[refused || who].plan ? ` It needs ${SEATS[refused || who].plan}.` : ''} Pick another model for this job in the team.`, {}, g);
  } else if (refused && g) await say('room', `Your plan doesn’t include ${friend(refused)}.${SEATS[refused].plan ? ` It needs ${SEATS[refused].plan}.` : ''} ${friend(who)} is doing it instead.`, {}, g);
  return { ...r, who };
};
// After a plan refusal: the next model down from the same company, else the strongest one already on the team.
function fallback(who, g) {
  const same = Object.keys(SEATS).filter(k => SEATS[k].account === SEATS[who].account), below = same.slice(same.indexOf(who) + 1);
  return below.find(k => usable(k) && SEATS[k].listed) || below.find(usable) || onTeam(g).find(k => k !== who && usable(k)) || Object.keys(SEATS).find(usable) || null;
}
/* ---------- usage: a plain local tally of AI turns and minutes per account per day, plus this session by job and game ---------- */
const USAGE_FILE = path.join(DATA, 'usage.json'), session = { roles: {}, games: {} };
let usage = { days: {}, limits: {} }; const limitSaid = {};
const today = () => new Date().toLocaleDateString('en-CA');
function tally(seat, role, ms, g) {
  const a = SEATS[seat].account, x = (usage.days[today()] ||= {})[a] ||= { turns: 0, mins: 0 };
  x.turns++; x.mins = Math.round((x.mins + ms / 60000) * 10) / 10;
  session.roles[role] = (session.roles[role] || 0) + 1;
  if (g) { const k = session.games[g.slug] ||= { name: g.name, turns: 0 }; k.turns++; k.name = g.name; }
  for (const d of Object.keys(usage.days).sort().slice(0, -60)) delete usage.days[d];
  usage.limits = usageSnapshot(); writeAtomic(USAGE_FILE, JSON.stringify(usage)).catch(() => {});
  send('accounts', { accounts: publicAccounts() });
}
function pickBuilder() { return [...holds('builder'), ...holds('lead'), ...onTeam()].find(usable) || null; }
// Files a teammate asked an outside tool for: make them within the game's budget, then send the Builder back once to wire them in.
async function fetchAssets(g, r) {
  const asks = g.goal === 'roblox' ? [] : askedAssets(r.text); if (!asks.length || room.busy?.stop.signal.aborted) return;
  room.busy.act = 'Making files'; out('act', { who: room.busy.who, text: room.busy.act });
  const got = await makeAssets(g, dir(g.slug), asks, room.busy.stop.signal); await keep(g); sync();
  if (got.failed.length) await say('room', `${got.failed.length === 1 ? 'One file' : got.failed.length + ' files'} couldn’t be made. ${got.failed.join('. ')}.`, {}, g);
  if (!got.made.length || room.busy.stop.signal.aborted) return;
  const w = await build(`The files you asked for are ready in this folder: ${got.made.join(', ')}. Wire them into the game where you meant them to go, and keep everything else working. Don't ask for more files.`, 'low');
  if (w.ok) r.steps = [...(r.steps || []), ...(w.steps || [])];
}
async function build(prompt, effort) {
  for (;;) {
    const who = pickBuilder();
    if (!who) return { ok: false, none: true };
    const g = W(), fresh = !g.sessions[who] && g.ready;
    const handover = fresh ? `You are taking over this game from another AI. Read the files first. What the player has asked for so far:\n${g.messages.filter(m => m.who === 'you').slice(-8).map(m => '- ' + m.text.slice(0, 400)).join('\n')}\n\nTheir order now:\n` : '';
    if (room.busy.who !== who) phase(who, room.busy.phase);
    let r = await turn(who, { role: 'builder', prompt: handover + prompt, system: BUILDER + (GOALS[g.goal] || '') + (g.goal === 'roblox' ? '' : toolRules(g)), cwd: dir(g.slug), session: g.sessions[who], effort, on: live(who), signal: room.busy.stop.signal, addDir: ASSET_DIR }); // the CC0 library, readable
    if (!r.ok && g.sessions[who] && /session|conversation/i.test(r.error) && !room.busy.stop.signal.aborted) { delete g.sessions[who]; continue; }
    if (r.session) g.sessions[r.who] = r.session;
    if (r.empty) { sync(); await say('room', `${friend(who)} has used up its limit for now.${pickBuilder() ? ` ${friend(pickBuilder())} is taking over.` : ''}`); continue; }
    return r;
  }
}
const clean = t => t.replace(/```[\s\S]*?```/g, '').replace(/[*_`#]/g, '').trim();
function splitNext(t) {
  const tm = t.match(/^\W*TOOL:\s*([a-z]+)\s*\|\s*(.+)$/m), tool = tm && TOOLS.includes(tm[1]) ? { id: tm[1], why: tm[2].trim().slice(0, 160) } : null; t = stripAssets(t.replace(/^\W*TOOL:.*$/gm, ''));
  const [talk, more = ''] = t.replace(/^\W*NEXT:.*$/gm, '').split(/^\W*DETAILS:?\W*/mi); // an old habit line is dropped if a model still writes one
  return { tool, text: clean(talk), more: clean(more) };
}

// What the Lead needs to read a vague rant: the latest changes, what the last test and the Tester found, and a screenshot.
function recent(g) {
  const saves = g.saves.slice(-3).reverse().map(s => `- ${s.note}`).join('\n');
  const rec = [...g.messages].reverse().find(m => m.receipt)?.receipt, fix = [...g.messages].reverse().find(m => m.verdict === 'fix');
  const test = rec ? `Last play test: ${rec.checks.filter(c => c.ok).length} of ${rec.checks.length} checks passed${rec.checks.filter(c => !c.ok).map(c => `; failed: ${c.name}${c.why ? ' (' + c.why + ')' : ''}`).join('')}${rec.errors?.length ? `; errors: ${rec.errors.slice(0, 3).join(' | ').slice(0, 300)}` : ''}${rec.skipped ? `; skipped: ${rec.skipped}` : ''}.` : '';
  return `Latest changes, newest first:\n${saves || '- none yet'}\n${test}${fix ? `\nThe Tester last flagged: ${(fix.text + ' ' + (fix.more || '')).slice(0, 400)}` : ''}\n`;
}
async function lookAt(test) { // the play test's full-size screenshot, in a private folder only the Tester may read
  if (!/^data:image\/jpeg;base64,/.test(test?.full || '')) return null;
  try { const d = await mkdtemp(path.join(tmpdir(), 'rage-test-')); const f = path.join(d, 'game-at-play-size.jpg'); await writeFile(f, Buffer.from(test.full.split(',')[1], 'base64')); setTimeout(() => rm(d, { recursive: true, force: true }), 15 * 60e3); return { dir: d, file: f, size: test.size }; } catch { return null; }
}
async function lookNow(g) { // a copy of the latest screenshot in a private folder the Lead may read; never inside the game, so it is never saved
  const thumb = [...g.saves].reverse().find(s => s.thumb)?.thumb; if (!thumb || !/^[a-z0-9-]+\.jpg$/.test(thumb)) return null;
  try { const d = await mkdtemp(path.join(tmpdir(), 'rage-look-')); const f = path.join(d, 'game-now.jpg'); await writeFile(f, await readFile(path.join(DATA, thumb))); setTimeout(() => rm(d, { recursive: true, force: true }), 15 * 60e3); return { dir: d, file: f }; } catch { return null; }
}
// What the last build left unfixed: failed checks, or a Tester's fix nobody answered. Fixes come before covers.
function stillOpen(g) {
  const ms = g.messages, i = ms.findLastIndex(m => m.receipt); if (i < 0) return '';
  const r = ms[i].receipt, bad = (r.checks || []).filter(c => c.ok === false).map(c => `${c.name}: ${c.why || 'failed'}`);
  let fix = r.fix && !r.fix.done ? r.fix.what : '';
  if (!('fix' in r)) for (let j = i - 1; j >= 0 && ms[j].who !== 'you'; j--) if (ms[j].verdict === 'fix') { if (!ms.slice(j + 1, i).some(x => x.who !== 'room' && x.who !== 'you' && !x.verdict && !x.receipt)) fix = [ms[j].text, ms[j].more].filter(Boolean).join('\n'); break; }
  if (g.goal === 'phone' && /keyboard|\bkeys?\b|keydown/i.test(fix) && !/touch|tap|screen|cut off|overlap/i.test(fix.split('\n')[0])) fix = ''; // keyboard-only never blocks a phone game
  return [...bad, fix].filter(Boolean).join('\n');
}
/* ---------- covers: the Artist (else the Lead, else the Builder) draws key art in code; the open app window photographs it ---------- */
let shooting = null;
function photograph(slug) {
  if (!clients.size) return Promise.resolve(null);
  return new Promise(ok => {
    const id = randomBytes(6).toString('hex'), t = setTimeout(() => { shooting = null; ok(null); }, 70000);
    shooting = { id, done: r => { clearTimeout(t); shooting = null; ok(r); } }; send('cover', { id, slug });
  });
}
const JPEG = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/;
async function makeCover(q) {
  const g = W(), who = holds('artist').find(usable) || holds('lead').find(usable) || pickBuilder();
  if (!who) { await say('room', 'Nobody on this team can make a cover right now. Connect an AI or change the team.'); return; }
  room.busy = { who, phase: 'cover', since: Date.now(), lines: 0, act: '', turns: 0, stop: new AbortController() }; sync();
  if (q.text && !q.said) await say('you', q.text);
  if (q.m?.wait) { delete q.m.wait; out('read', { at: q.m.at }); } // their ask waited behind a build; it is being read now
  let had = false; try { await stat(path.join(dir(g.slug), 'cover.html')); had = true; } catch {}
  const ask2 = q.text && had ? `The player's notes on the current cover: ${q.text}\nRead cover.html and change it to match. Keep what they did not mention.` : had ? 'Make a fresh, better cover: rewrite cover.html.' : q.text ? `Make the cover. The player asked: ${q.text}` : 'Make the cover.';
  const r = await turn(who, { role: 'artist', prompt: ask2, system: COVER, cwd: dir(g.slug), effort: 'medium', on: live(who), signal: room.busy.stop.signal });
  if (room.busy.stop.signal.aborted) { await say('room', 'Stopped.'); return; }
  if (!r.ok) { await say('room', `${friend(r.who || who)} couldn't make the cover: ${String(r.error).slice(0, 160)}`); return; }
  phase(r.who, 'shoot'); sync();
  const shots = await photograph(g.slug);
  if (!JPEG.test(shots?.wide || '') || !JPEG.test(shots?.tall || '')) { await say('room', 'The cover was drawn but couldn’t be photographed. Keep Rage Prompt open on this game and press Cover again.'); return; }
  const tag = `${g.slug}-cover-${randomBytes(4).toString('hex')}`, cover = { wide: `${tag}-wide.jpg`, tall: `${tag}-tall.jpg` };
  await writeFile(path.join(DATA, cover.wide), Buffer.from(shots.wide.split(',')[1], 'base64')); await writeFile(path.join(DATA, cover.tall), Buffer.from(shots.tall.split(',')[1], 'base64'));
  const plain = clean(splitNext(r.text).text).split(/(?<=[.!?])\s+/).filter(x => x && !/\.(html?|js|css|json|png|jpe?g)\b|\b(file|files|code|script|render(ed|ing)?|browser|written|wrote|changed|folder|canvas|html)\b/i.test(x)).slice(0, 2).join(' ');
  track('cover_made', { kept: true });
  await say(r.who, `Here’s a cover for ${g.name}.${plain ? ' ' + plain.slice(0, 200) : ''}`, { cover });
}
// Everyone reads the same chat.
// Which outside tools this computer has connected right now, for answers about sounds, models and saves.
const studioNow = g => { const on = ['elevenlabs', 'meshy', 'blender', 'supabase'].filter(toolReady).map(t => ({ elevenlabs: 'ElevenLabs', meshy: 'Meshy', blender: 'Blender', supabase: 'Supabase' })[t]); return `Outside tools connected on this computer: ${on.length ? on.join(', ') : 'none yet'}. This game plays on: ${g.goal || 'browser'}.`; };
const chat = n => W().messages.filter(m => m.text).slice(-(n + 8)) // every teammate speaks now, so look back a little further
  .map(m => `${m.who === 'you' ? 'Player' : m.who === 'room' ? 'App' : friend(m.who)}: ${m.text.slice(0, 600)}`).join('\n');
// Things the player said while they were working. Handed to whoever works next.
const readNotes = () => { const n = room.notes.splice(0); for (const x of n) if (x.m) { delete x.m.wait; out('read', { at: x.m.at }); } return n; };
const takeNotes = () => { const n = readNotes(); return n.length ? `The player cut in while you were working. This comes first:\n${n.map(x => '- ' + x.text).join('\n')}\n\n` : ''; };
async function chime(note) { // queued quietly; the Builder reads it at its next step
  const said = say('you', note.text, { rage: note.rage, wait: true }); note.m = W().messages.at(-1); room.notes.push(note); await said;
}
// Spoken to by name (Opus, ... or @designer): that AI answers.
const esc = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function mentioned(text) {
  const t = text.toLowerCase().trim();
  const bySeat = onTeam().find(s => usable(s) && new RegExp(`(^|@)${esc(SEATS[s].name.toLowerCase())}\\b`).test(t));
  return bySeat || Object.keys(ROLES).map(r => new RegExp(`@${r}\\b`).test(t) && holds(r).find(usable)).find(Boolean) || null;
}

const techy = (more, steps) => { const n = new Map(); for (const s of steps || []) n.set(s, (n.get(s) || 0) + 1); return [more, [...n].map(([s, k]) => k > 1 ? `${s}, ${k} times` : s).join('\n')].filter(Boolean).join('\n\n'); };

async function yell({ text, rage, said, m: queued }) {
  const started = Date.now(), first = !W().ready, g = W();
  room.busy = { who: pickBuilder(), phase: 'build', since: started, lines: 0, act: '', turns: 0, stop: new AbortController() };
  const stopped = () => room.busy.stop.signal.aborted, signal = room.busy.stop.signal, goal = GOALS[g.goal] || '';
  if (queued?.wait) { delete queued.wait; out('read', { at: queued.at }); }
  if (!said) await say('you', text, { rage });
  if (!pickBuilder()) { await say('room', 'Nobody on this team can work right now. Connect an AI or change the team.'); return; }
  if (g.goal === 'roblox') {
    room.studio = await studio(); sync();
    if (!room.studio.ok) { await say('room', STUDIO_SAYS[room.studio.why]); return; }
  }
  // Allowance protection is automatic: when an account runs low the Lead keeps the team lean. One quiet note, once.
  const low = lowOn();
  if (low && !g.lowSaid) { g.lowSaid = true; await say('room', 'One of your AIs is close to its limit, so fewer teammates are working until it resets.'); }
  sync();
  let order = text, plan = { asks: [], jobs: [], next: [], lead: null, views: [] };

  // The team talks it through in the chat: every AI turn is its own message, with who said it and in what role.
  // The plain line shows; the technical part (file lists, code notes, the Builder's order) folds under its Details.
  const answer = (who, line, extra = {}) => say(who, line, { role: extra.role || team().find(m => m.seat === who)?.role, ...extra });

  // Spoken to by name: only that AI answers. A question to the room: only the Lead (or, if it can't, the Builder).
  // The answerer hands the Builder an order only if a change is needed.
  const asking = /\?\s*$/.test(text) || /^(what|why|how|is|are|can|could|does|do|did|should|would|will|which|who|where|when)\b/i.test(text.trim());
  const named = first ? null : mentioned(text) || (asking ? holds('lead').find(usable) || pickBuilder() : null);
  if (named) {
    phase(named, 'talk');
    const r = await turn(named, { role: team().find(m => m.seat === named)?.role || 'teammate', prompt: `${studioNow(g)}\n\nThe chat so far:\n${chat(14)}\n\nYou are ${friend(named)}, the ${roleOf(named) || 'teammate'} on this team.`, system: TALKER + goal, cwd: dir(g.slug), readOnly: true, effort: 'low', on: e => e.energy && live(named)(e), signal });
    if (stopped()) { await say('room', 'Stopped.'); return; }
    if (!r.ok) { await say('room', `${friend(named)} couldn't answer: ${String(r.error).slice(0, 160)}`); return; }
    const want = talkBuild(r.text), ideas = want ? [] : nextSteps(r.text.match(/^\W*NEXT:\s*(.+)$/m)?.[1]);
    await answer(r.who || named, clean(r.text.replace(/^\W*BUILD:[\s\S]*$/m, '').replace(/^\W*(?:NEXT|FOLDER):.*$/gm, '')).slice(0, 2400) || 'On it.', { role: team().find(m => m.seat === named)?.role, answer: true, ...(ideas.length ? { next: ideas } : {}), ...(wantsFolder(r.text) ? { folder: true } : {}) });
    if (!want) return;
    order = `${want}\n\nThe player's own words: ${text}`;
  }

  // The Lead turns the rant into an order and decides who else, if anyone, to bring in.
  // The Lead reads every order and brings in exactly who the work needs, up to the whole team.
  const lead = holds('lead').find(usable) || (holds('lead').length && !holds('lead').some(connected) ? holds('builder').find(usable) : undefined); // a signed-out Lead: the Builder plans instead
  if (!named && lead) {
    phase(lead, 'plan');
    const crew = team().filter(m => m.role !== 'lead' && m.role !== 'builder' && usable(m.seat)).map(m => `- ${m.role}: ${friend(m.seat)}`).join('\n') || '- nobody besides the Builder';
    const look = first ? null : await lookNow(g);
    const r = await turn(lead, { role: 'lead', prompt: `${studioNow(g)}\nTeammates you can ASK or give a JOB:\n${crew}\n${low ? 'An allowance is running low: keep it lean, the Builder alone unless a teammate is essential.\n' : ''}\nThe chat so far:\n${chat(12)}\n\n${first ? 'This is a new game, built from nothing.' : `The game already exists; read the files if you need to.\n${recent(g)}${look ? `\nA screenshot of the game as it looks now: ${look.file}` : ''}`}\nThe player's newest message:\n${text}`, system: LEAD + goal, cwd: dir(g.slug), addDir: look?.dir, readOnly: true, effort: 'low', on: e => e.energy && live(lead)(e), signal });
    if (stopped()) { await say('room', 'Stopped.'); return; }
    if (r.ok) {
      const one = k => r.text.match(new RegExp(`^\\W*${k}:\\s*(.+)$`, 'm'))?.[1].trim();
      plan.lead = r.who || lead; plan.next = nextSteps(one('NEXT'));
      const reply = !first && leadReply(r.text);
      if (reply) { await answer(r.who || lead, clean(reply).slice(0, 2400), { role: 'lead', answer: true, ...(plan.next.length ? { next: plan.next } : {}), ...(wantsFolder(r.text) ? { folder: true } : {}) }); return; } // a question or a chat: answered, nothing built
      const q = one('QUESTION'); if (q) { await answer(r.who || lead, clean(q), { role: 'lead' }); return; } // they answer, then it builds
      const brief = leadBrief(r.text); // stops at every other field, so NEXT ideas never reach the Builder
      const lines = k => [...r.text.matchAll(new RegExp(`^\\W*${k}:\\s*([a-z]+)\\s*\\|\\s*(.+)$`, 'gm'))].map(m => ({ role: m[1], text: m[2].trim() })).filter(x => !['lead', 'builder'].includes(x.role) && holds(x.role).some(usable));
      const most = team().length; // safety ceiling: everyone on the team, once
      plan.asks = lines('ASK').filter((x, i, a) => a.findIndex(y => y.role === x.role) === i).slice(0, most); plan.jobs = lines('JOB').filter(x => x.role === 'artist' || x.role === 'sound').filter((x, i, a) => a.findIndex(y => y.role === x.role) === i).slice(0, most);
      // The Lead's turn in the chat: what it took the player to mean, and who it hands the work to.
      const s = one('SAY'), handoff = [...plan.asks.map(x => ({ ...x, kind: 'ask' })), ...plan.jobs.map(x => ({ ...x, kind: 'job' }))]
        .map(x => ({ role: x.role, who: holds(x.role).find(usable), kind: x.kind, text: clean(x.text).slice(0, 220) })).filter(x => x.who);
      const builder = pickBuilder();
      // The Lead speaks only when it has something to tell the player (what it took them to mean). Who it asked shows in the status strip.
      if (s) await answer(r.who || lead, clean(s), { role: 'lead', more: brief ? `The plan for the Builder:\n${clean(brief)}` : '' });
      else if (brief) plan.views.push(`The Lead's plan:\n${clean(brief)}`);
      if (brief) order = `${brief}\n\nThe player's own words: ${text}`;
    }
  }

  // Teammates the Lead asked think at the same time; they only read, so they can't clash.
  if (plan.asks.length && !stopped()) {
    const people = plan.asks.map(a => ({ ...a, who: holds(a.role).find(usable) }));
    phase(people[0].who, 'think');
    const got = await Promise.all(people.map(a => turn(a.who, { role: a.role, prompt: `You are the ${ROLES[a.role].name}. ${ROLES[a.role].job}\n\nThe chat so far:\n${chat(10)}\n\nThe plan:\n${order}\n\nThe Lead asks you: ${a.text}`, system: HELPER + goal, cwd: dir(g.slug), readOnly: true, effort: 'low', on: e => e.energy && live(a.who)(e), signal })));
    const notes = [];
    for (const [i, r] of got.entries()) {
      if (!r.ok || stopped()) continue; const a = people[i], line = r.text.match(/SAY:\s*(.+)/)?.[1], n = r.text.split(/NOTES:\s*/)[1]?.trim() || '';
      if (line) plan.views.push(`${friend(a.who)}, ${ROLES[a.role].name}: ${clean(line)}`); // folded into the round's one message, under Details
      if (n) notes.push(`${friend(a.who)}, the ${ROLES[a.role].name}:\n${n}`);
    }
    if (notes.length) order += `\n\nYour teammates' notes. Use what helps:\n${notes.join('\n\n')}`;
  }
  if (stopped()) { await say('room', 'Stopped.'); return; }

  const before = await snapshot('before: ' + text);
  phase(pickBuilder(), 'build');
  room.busy.stat = { platform: g.goal, kind: first ? 'first' : 'change', t: started }; track('build_started', room.busy.stat);
  let r; const did = [];
  if (!first) r = await build(takeNotes() + order, 'low');
  else for (const [i, round] of (g.goal === 'roblox' ? ROBLOX_ROUNDS : ROUNDS).entries()) {
    room.busy.round = i + 1; out('round', { n: i + 1 });
    r = await build(takeNotes() + (i ? '' : `You are building the first playable of this game from nothing, in ${(g.goal === 'roblox' ? ROBLOX_ROUNDS : ROUNDS).length} short rounds. Do only the round you are given.\n\n${order}\n\n`) + round, 'low');
    did.push(...(r.steps || [])); if (!r.ok || stopped()) break;
  }
  if (first) r.steps = did;
  if (stopped()) { await say('room', 'Stopped. Whatever was half done is still there. Go back if it looks broken.'); return; }
  if (!r.ok) { await say('room', r.none ? 'Every AI on the team has reached its limit for now. Your game is saved.' : `${friend(r.who)} stopped: ${r.error.slice(0, 200)}`); return; }
  await fetchAssets(g, r);
  const a = splitNext(r.text);
  g.ready = true;
  const tool = a.tool && !g.messages.some(m => m.tool?.id === a.tool.id) ? a.tool : undefined; // each tool is suggested once per game
  const passes = [];
  // Writing passes the Lead handed out run one at a time, so nobody overwrites anyone.
  for (const j of plan.jobs) {
    const who = holds(j.role).find(usable); if (!who || stopped()) continue;
    phase(who, 'build');
    const w = await turn(who, { role: j.role, prompt: `You are the ${ROLES[j.role].name} on this team. ${ROLES[j.role].job} The Builder has finished; this is your pass. Change only your part and keep everything else working. Do not reply with only the word done.\n\nYour job: ${j.text}`, system: BUILDER + goal + (g.goal === 'roblox' ? '' : toolRules(g)), cwd: dir(g.slug), session: g.sessions[who], effort: 'low', on: live(who), signal, addDir: ASSET_DIR });
    if (w.ok) await fetchAssets(g, w);
    if (w.session) g.sessions[w.who] = w.session;
    if (w.ok) { const b = splitNext(w.text); if (b.text) passes.push([w.who, b.text, techy(b.more, w.steps), j.role]); }
  }
  // One message for the round: what was built, the teammates' passes as short lines under it, and how the team planned it under Details.
  const also = passes.map(([who, t, , role]) => ({ who, role, text: t.slice(0, 300) }));
  const more = [techy(a.more, r.steps), ...passes.map(([who, , m, role]) => m && `${friend(who)}, ${ROLES[role].name}:\n${m}`), plan.views.length && `How the team planned it:\n${plan.views.join('\n')}`].filter(Boolean).join('\n\n');
  await answer(r.who, a.text || 'Changed it.', { role: 'builder', more, tool, ...(also.length ? { also } : {}) });
  sync();


  phase(r.who, 'test');
  let test = await testGame();

  // Second opinion: on new games, angry orders and anything that broke. Skipped when allowance is low.
  const critic = holds('tester').find(usable) || (!low ? onTeam().find(s => s !== r.who && usable(s)) : null);
  let reviewed = null;
  if (critic && !stopped() && (first || (!low && (rage >= 0.45 || failed(test).length || plan.asks.length + plan.jobs.length > 0)))) {
    phase(critic, 'check');
    const seen = await lookAt(test);
    const c = await turn(critic, { role: 'tester', prompt: `The player asked: ${text}\n\n${friend(r.who)} says: ${a.text}\n\nWhat happened when the app ran it:\n${errorText(test) || (test.skipped ? `The app could not run it this time (${test.skipped}). You only read the code, so say that, and never say it plays or works.` : 'It loaded and ran with no errors.')}${seen ? `\n\nA screenshot of the game exactly as the player sees it, at ${seen.size?.join(' by ') || 'play'} pixels, a moment into play: ${seen.file}\nLook at it. Anything cut off, overlapping, unreadable, off-screen or plainly broken in the picture is a FIX, as is a picture that doesn't match what the Builder says.` : ''}`, system: CHECKER + (GOALS[g.goal] || ''), cwd: dir(g.slug), addDir: seen?.dir, readOnly: true, effort: 'low', on: live(critic), signal: room.busy.stop.signal });
    if (c.ok) {
      const line = c.text.match(/SAY:\s*(.+)/)?.[1]; reviewed = { who: c.who, say: line ? clean(line) : '', fix: /VERDICT:\s*FIX/.test(c.text), notes: c.text.split(/VERDICT:.*\n?/)[1]?.trim() || '' };
      // The Tester reports back either way. When the app couldn't run the game, the Tester only read the code: a model
      // still tends to say "it plays cleanly", so its happy line is replaced by a plain one, and the tag says what it did.
      const blind = !!test.skipped && !errorText(test);
      // It only takes a chat message when it wants a fix; a clean read is one quiet line in the round's result.
      reviewed.blind = blind;
      if (reviewed.fix && line) await say(c.who, clean(line), { role: 'tester', verdict: 'fix', more: clean(reviewed.notes) });
    }
  }
  for (let n = 0; (n < 2 || room.notes.length) && n < 6 && !stopped(); n++) {
    const broke = errorText(test), notes = n === 0 && reviewed?.fix ? reviewed.notes : '';
    if (!(failed(test).length || notes || room.notes.length)) break;
    const cut = takeNotes();
    phase(pickBuilder(), 'fix'); track('fix_round', { platform: g.goal, round: n + 1 });
    const f = await build(`${cut}${broke ? `The app ran the game and this happened:\n${broke}\n\n` : ''}${notes ? `${friend(reviewed.who)} read it and says:\n${notes}\n\n` : ''}${broke || notes ? 'Fix the ones that are real.' : ''}`, 'low');
    if (!f.ok) break; if (notes) reviewed.fixed = true;
    const b = splitNext(f.text); if (b.text) await answer(f.who, b.text, { role: 'builder', more: techy(b.more, f.steps) });
    phase(f.who, 'test'); test = await testGame();
  }

  if (g.goal === 'roblox') { try { await mirror(dir(g.slug)); } catch (e) { console.error('Could not copy the scripts out of Studio:', e.message); } }
  const hash = await snapshot(text);
  let thumb = null;
  if (/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(test.thumb || '')) { thumb = `${g.slug}-${hash.slice(0, 10)}.jpg`; await writeFile(path.join(DATA, thumb), Buffer.from(test.thumb.split(',')[1], 'base64')); }
  if (!g.saves.length) g.saves.push({ hash: before, note: 'Empty', at: started, thumb: null });
  g.saves.push({ hash, note: text.slice(0, 120), at: Date.now(), thumb: thumb || g.saves.at(-1)?.thumb || null });
  if (test.title && first) { g.name = String(test.title).slice(0, 40); await refolder(g); }
  if (room.busy.stat) { room.busy.stat.done = true; track('build_finished', { ...room.busy.stat, ok: !failed(test).length && !(test.errors || []).length, ms: Date.now() - started, turns: room.busy.turns, tests_passed: (test.checks || []).filter(c => c.ok !== false).length, tests_total: (test.checks || []).length }); }
  await say('room', '', { receipt: { checks: test.checks || [], skipped: test.skipped || null, errors: test.errors || [], secs: Math.round((Date.now() - started) / 1000), second: reviewed?.who || null, ok: reviewed && !reviewed.fix, read: !!reviewed?.blind, fix: reviewed?.fix ? { done: !!reviewed.fixed, what: reviewed.say || '' } : null, turns: room.busy.turns, left: [...(room.busy.used || [])].map(account).filter(a => a?.energy != null).map(a => ({ name: a.name, energy: a.energy })) } });
  // No cover is made unless the player asks for one (Cover tab, or in the chat): a game can take days, and the cover is theirs to call.
  // The Lead's next steps, as buttons the player can tap. Not while a fix is still open: that comes first.
  if (plan.next.length && plan.lead && !stopped() && !stillOpen(g)) await say(plan.lead, '', { role: 'lead', next: plan.next });
  if (g.goal === 'roblox' && first) await say('room', 'The place file in Roblox Studio is the real save, so save it there too (File › Save). A copy of every script is also kept here after each change, under Versions, but going back to one doesn’t change the place in Studio yet.');
}

async function work(job) {
  room.queue.push(job); sync();
  if (room.busy || room.working) return;
  room.working = true;
  while (room.queue.length) {
    const q = room.queue.shift(); room.work = q.game || room.game; if (!room.work) continue; sync(); // every screen learns which game is building
    const wg = room.work;
    // The game's folder was moved or deleted outside the app: say so plainly instead of an AI failing with a system error.
    if (!(await stat(dir(wg.slug)).then(x => x.isDirectory(), () => false))) { if (q.text && !q.said) await say('you', q.text, { rage: q.rage || 0 }, wg); await say('room', `Rage Prompt can’t find this game’s folder${wg.folder ? ` (it was at ${wg.folder})` : ''}. If you moved or renamed it, put it back where it was, then send your message again.`, {}, wg); room.work = null; sync(); continue; }
    wg.working = { at: Date.now(), cover: !!q.cover, text: String(q.text || '').slice(0, 4000) }; await keep(wg); // if the app closes now, opening the game says so, and Carry on knows what it was doing
    try { await (q.cover ? makeCover(q) : yell(q)); } catch (e) { console.error(e); if (W()) await say('room', 'Something went wrong in the app itself: ' + e.message.slice(0, 200)); }
    const b = room.busy?.stat; if (b && !b.done) track('build_finished', { ...b, ok: false, ms: Date.now() - b.t, turns: room.busy.turns }); // stopped or failed part-way
    if (!q.cover && room.notes.length) room.queue.unshift({ text: readNotes().map(n => n.text).join('\n'), rage: q.rage, said: true, game: q.game });
    if (room.busy?.live && room.work) room.last[room.work.slug] = { since: room.busy.since, live: room.busy.live };
    delete wg.working; room.busy = null; await keep(wg); await keep(); room.work = null; sync(); send('idle');
  }
  room.working = false;
}

/* ---------- what the buttons do ---------- */
const actions = {
  async yell({ text, rage, fresh, goal, team: crew }) {
    text = String(text || '').trim().slice(0, 4000); if (!text) throw new Error('Say something first');
    if (!room.game || fresh) await newGame(text, goal, crew); // a build elsewhere keeps going; this one waits its turn
    const g = room.game, ask = g.ready && g.goal !== 'roblox' && !fresh ? coverAsk(text, !!g.cover) : null;
    if (ask === 'only') { // the player asked for a cover in the chat: the Artist makes it, nobody builds
      const here = room.busy && room.work === g;
      const m = await say('you', text, { rage: Math.max(0, Math.min(1, Number(rage) || 0)), ...(room.busy ? { wait: true } : {}) }, g);
      const open = here ? '' : stillOpen(g);
      if (open) { await say('room', 'A fix is still open, so the team will finish that first, then make the cover.'); work({ text: `Before anything else, fix what is still open:\n${open}`, said: true, game: g }); }
      work({ cover: true, text: text.slice(0, 300), said: true, m, game: g }); return;
    }
    const job = { text, rage: Math.max(0, Math.min(1, Number(rage) || 0)), game: room.game };
    if (room.busy && room.work === room.game) chime(job).catch(e => console.error(e));
    else { if (room.busy) await say('you', text, { rage: job.rage, wait: true }, room.game).then(m => { job.said = true; job.m = m; }); work(job); }
    if (ask === 'after') work({ cover: true, text: text.slice(0, 300), said: true, game: g }); // they asked for a cover with other changes: the cover comes once those are built
  },
  async unsend({ at }) {
    const k = room.queue.findIndex(q => q.m?.at === at); // still waiting for another game's build to finish
    if (k >= 0) { const [q] = room.queue.splice(k, 1); q.game.messages = q.game.messages.filter(m => m !== q.m); await keep(q.game); if (q.game === room.game) send('unsent', { at }); return; }
    const i = room.notes.findIndex(n => n.m?.at === at); if (i < 0) throw new Error('They have already read that one');
    const [n] = room.notes.splice(i, 1), g = W(); g.messages = g.messages.filter(m => m !== n.m); await keep(g); out('unsent', { at });
  },
  async stop() { room.queue = []; for (const n of room.notes.splice(0)) if (n.m) { n.m.wait = 'off'; out('read', { at: n.m.at, off: true }); } room.busy?.stop.abort(); sync(); },
  async team({ team: crew }) {
    if (!room.game) return;
    if (room.busy && room.work === room.game) throw new Error('Wait for them to finish, then change the team');
    const was = onTeam(room.game); room.game.team = cleanTeam(crew); room.game.lowSaid = false;
    const added = onTeam(room.game).filter(s => !was.includes(s)); await keep(room.game);
    if (added.length && room.game.messages.length) await say('room', `${added.map(friend).join(' and ')} joined the team.`, {}, room.game);
    sync(); return { ok: true };
  },
  async back({ hash }) {
    const g = room.game, s = g?.saves.find(x => x.hash === hash);
    if (!s || (room.busy && room.work === g)) throw new Error('Wait for them to finish first');
    await snapshot('before going back', g); await git(g.slug, 'read-tree', '--reset', '-u', hash); const now = await snapshot('went back', g);
    g.sessions = {}; g.ready = s.note !== 'Empty' || s.thumb !== null;
    g.saves.push({ hash: now, note: `Back to: ${s.note}`.slice(0, 120), at: Date.now(), thumb: s.thumb });
    await say('room', `Went back to “${s.note}”. Nothing is lost: the newer version is still in your saves.`, {}, g); await keep(g); send('reload'); sync();
  },
  async open({ slug }) { leaving(slug); await openGame(slug); sync(); if (room.game.goal === 'roblox') studio().then(st => { room.studio = st; sync(); }); },
  async close() { leaving(null); room.game = null; sync(); },
  async resume() { // carry on with the message the app closed on
    const g = room.game, i = g?.messages.findLastIndex(m => m.resume); if (i == null || i < 0) return { ok: false };
    const [note] = g.messages.splice(i, 1), job = typeof note.resume === 'object' ? note.resume : { cover: false, text: g.messages.findLast(x => x.who === 'you')?.text || '' }; await keep(g); sync();
    if (room.work === g || room.queue.some(q => q.game === g)) return { ok: false };
    if (job.cover) { work({ cover: true, text: job.text, said: true, game: g }); return { ok: true }; } // the cover it was making, with the player's notes if any
    if (!job.text) return { ok: false };
    work({ text: job.text, said: true, game: g }); return { ok: true };
  },
  async face({ shape, colour }) {
    if (!room.game || !/^[a-z0-9-]{1,80}$/.test(shape) || !/^#[0-9a-f]{6}$/.test(colour)) return;
    room.game.face = { shape, colour }; await keep(room.game); sync();
  },
  async skiptool({ id }) { const m = room.game?.messages.find(m => m.tool?.id === id); if (m) { m.tool.off = true; await keep(room.game); } },
  async games() { return { games: await listGames() }; },
  // Updates: the page shows the note; the Mac app does the swap once the server says no build is running.
  async updateCheck() { return await upd.checkNow(); },
  async updateAuto({ on }) { await upd.setAuto(on); return { ok: true }; },
  async updateSeen() { await upd.seen(); return { ok: true }; },
  async updateNow() {
    if (room.work) return { ok: false, why: 'Rage Prompt will update when this build finishes' };
    if (!(await upd.ready())) return { ok: false, why: 'The update isn’t ready yet' };
    // Windows: win/launch.ps1 started this server and waits for it. Exit code 75 asks it to apply the update and start the new one.
    if (process.env.RAGE_SHELL === 'win') { setTimeout(async () => { await st.flush().catch(() => {}); process.exit(75); }, 300); return { ok: true, restarting: true }; }
    return { ok: true };
  },
  async statsSet({ on }) { await st.set(on); sync(); return { ok: true }; },
  async stat({ event, page }) { if (event === 'help_opened') track('help_opened', { page }); return { ok: true }; }, // the only event the page may send
  async diag({ screen }) { return { d: await diagnostics({ accounts: publicAccounts(), screen: String(screen || '') }) }; },
  async library() { return lib.get(); },
  async openlib({ slug }) { return { ok: await lib.open(String(slug || '')) }; },
  async rename({ slug, name }) {
    const g = await real(slug), n = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 40); if (!g || !n) return { ok: false };
    g.name = n; await keep(g); if (room.work?.slug !== slug) await refolder(g); sync(); return { ok: true };
  },
  async reveal({ slug }) { const g = await real(slug); if (!g) return { ok: false }; await reveal(dir(slug)); return { ok: true }; },
  async savecopy({ slug, zip }) { // a copy for the player to keep: the folder, or one .zip
    const g = await real(slug); if (!g) return { ok: false };
    const pick = await pickFolder(`Where should the copy of ${folderName(g.name)} go?`); if (!pick) return { ok: false, cancelled: true };
    const where = await safeFolder(pick, ROOT); if (!where) return { ok: false, why: 'Pick a folder inside your home folder' };
    if (zip) { const to = (await freePath(where, g.name + '.zip')); await zipGame(dir(slug), to); return { ok: true, to }; }
    const to = await freePath(where, g.name); if (!(await copyChecked(dir(slug), to))) return { ok: false, why: 'The copy did not check out' };
    return { ok: true, to };
  },
  async move({ slug }) { // change where the game lives: copy, check, switch, then set the old one aside
    const g = await real(slug); if (!g) return { ok: false }; if (room.work?.slug === slug || room.queue.some(q => q.game?.slug === slug)) return { ok: false, why: 'Stop the build first' };
    const pick = await pickFolder(`Where should ${folderName(g.name)} live?`); if (!pick) return { ok: false, cancelled: true };
    const where = await safeFolder(pick, ROOT), from = dir(slug); if (!where) return { ok: false, why: 'Pick a folder inside your home folder' };
    if (where === from || where.startsWith(from + path.sep)) return { ok: false, why: 'Pick a folder outside the game' };
    if (path.dirname(from) === where) return { ok: true, to: from };
    const to = await freePath(where, g.name, [...folders.values()]);
    if (!(await copyChecked(from, to))) return { ok: false, why: 'The copy did not check out, so nothing moved' };
    await setFolder(g, to); await stash(from, path.join(TRASH, `${slug}-${Date.now()}`, slug + '.moved'));
    sync(); return { ok: true, to };
  },
  async noted() { settings.libraryTold = true; delete settings.libraryNote; await writeAtomic(SETTINGS, JSON.stringify(settings)); },
  async archive({ slug, on }) {
    const g = await real(slug); if (!g) return { ok: false }; if (room.work?.slug === slug) return { ok: false, why: 'Stop the build first' };
    g.archived = !!on; await keep(g); if (on && room.game?.slug === slug) { leaving(null); room.game = null; } sync(); return { ok: true };
  },
  async remove({ slug }) {
    const g = await real(slug); if (!g) return { ok: false }; if (room.work?.slug === slug) return { ok: false, why: 'Stop the build first' };
    if (room.game?.slug === slug) { leaving(null); room.game = null; }
    room.queue = room.queue.filter(q => q.game?.slug !== slug); delete room.last[slug];
    await trash(slug); sync(); return { ok: true };
  },
  async usage() {
    const week = {}; for (const [d, accts] of Object.entries(usage.days)) if (Date.now() - new Date(d) < 7 * 864e5) for (const [a, x] of Object.entries(accts)) { const w = week[a] ||= { turns: 0, mins: 0 }; w.turns += x.turns; w.mins = Math.round((w.mins + x.mins) * 10) / 10; }
    return { today: usage.days[today()] || {}, week, roles: session.roles, games: Object.values(session.games).sort((a, b) => b.turns - a.turns) };
  },
  async tested({ id, result }) { if (waiting?.id === id) waiting.done(result); },
  async cover({ text }) { // Make cover, or another pass with the player's notes
    const g = room.game; if (!g?.ready || g.goal === 'roblox') return { ok: false };
    if (room.work?.slug === g.slug || room.queue.some(q => q.game === g)) return { ok: false, why: 'Wait for the build to finish' };
    const open = stillOpen(g);
    if (open) { await say('room', 'A fix is still open, so the team will finish that first, then make the cover.'); work({ text: `Before anything else, fix what is still open:\n${open}`, said: true, game: g }); }
    work({ cover: true, text: String(text || '').slice(0, 300), game: g }); return { ok: true };
  },
  async covered({ id, wide, tall }) { if (shooting?.id === id) shooting.done({ wide, tall }); },
  async keepcover({ at }) {
    const g = room.game, m = g?.messages.find(x => x.at === at && x.cover); if (!m) return { ok: false };
    g.cover = { wide: m.cover.wide, tall: m.cover.tall, at: Date.now() }; for (const x of g.messages) if (x.cover) x.cover.kept = x === m;
    await keep(g); sync(); return { ok: true };
  },
  async studio() { room.studio = await studio(); sync(); return room.studio; },
  async signin({ id }) { const ok = await signIn(id); await checkAccounts(); await firstAI(); sync(); return { ok }; },
  // The microphone. Listening happens on this computer; the words then go to the player's first AI for a tidy.
  async hear({ on, lang }) {
    if (!on) { room.ear?.stop(); return; }
    if (!room.ears) throw new Error('no ears'); if (room.ear) return;
    const ear = room.ear = { stop: () => {} }; let words = '';
    const live = await listen(lang, async d => {
      if (d.level !== undefined) return send('ear', { level: Math.min(1, d.level * 6) });
      if (d.ready) send('ear', { ready: true });
      if (d.text !== undefined) { words = d.text; send('ear', { text: d.text }); }
      if (d.error) send('ear', { error: /Dictation are disabled|kLSRErrorDomain 201/.test(d.error) ? 'dictation-off' : String(d.error).split(':')[0] });
      if (d.end) { if (room.ear === ear) room.ear = null; send('ear', { end: true }); if (words.trim()) tidy(words.trim()); }
    });
    ear.stop = live.stop; if (room.ear !== ear) live.stop();
  },
  async savekey({ id, key }) { // the key goes straight to the Keychain; it is never stored, logged or sent back
    if (!['deepseek', 'gemini', 'elevenlabs', 'meshy'].includes(id) || !KEY_SHAPE.test(String(key || ''))) return { ok: false, why: 'That doesn’t look like a key. Copy it again from the account page.' };
    const ok = await saveKey(id, String(key)); key = null; await checkAccounts(); room.tools = await checkTools(); sync(); return { ok };
  },
  async removekey({ id }) { if (!['deepseek', 'gemini', 'elevenlabs', 'meshy'].includes(id)) return { ok: false }; await removeKey(id); await checkAccounts(); room.tools = await checkTools(); sync(); return { ok: true }; },
  async recheck() { await checkAccounts(); room.tools = await checkTools(); readChatGPTUsage(); sync(); },
  async toolset({ budget, blender }) { // this game's limits for outside tools
    const g = room.game; if (!g) return { ok: false }; const t = (g.tools ||= {});
    if (budget !== undefined) { const n = Math.round(+budget); if (!(n >= 0 && n <= 200)) return { ok: false }; t.budget = n; }
    if (blender !== undefined) t.blender = !!blender && toolReady('blender');
    await keep(g); sync(); return { ok: true };
  },
};

/* ---------- the microphone's tidy-up ---------- */
const SETTINGS = path.join(DATA, 'settings.json'), TIDY_SEAT = { claude: 'haiku', chatgpt: 'chatgpt', grok: 'grok' };
let settings = {}, quiet = null;
// Remembers which AI the player connected first. That one tidies their spoken words.
async function firstAI() {
  if (settings.firstAI && account(settings.firstAI)?.signedIn) return;
  const now = publicAccounts().filter(a => a.signedIn && TIDY_SEAT[a.id]);
  // No record yet: the AI already on the team is the best guess for the one they connected first.
  const lead = SEATS[suggestTeam()[0]?.seat]?.account;
  const keep = now.find(a => a.id === settings.firstAI) || now.find(a => a.id === lead) || now[0];
  if (keep && keep.id !== settings.firstAI) { settings.firstAI = keep.id; await writeAtomic(SETTINGS, JSON.stringify(settings)); }
}
async function tidy(heard) {
  const seat = TIDY_SEAT[settings.firstAI] && usable(TIDY_SEAT[settings.firstAI]) ? TIDY_SEAT[settings.firstAI] : Object.values(TIDY_SEAT).find(usable);
  if (!seat) return;
  send('ear', { tidying: seat });
  quiet ||= await mkdtemp(path.join(tmpdir(), 'rp-tidy-'));
  const t0 = Date.now(), r = await ask(seat, { prompt: `${room.game ? `Their game is called ${room.game.name}.\n\n` : ''}What they said:\n${heard}`, system: TIDIER, cwd: quiet, readOnly: true, effort: 'low' });
  tally(seat, 'mic', Date.now() - t0, null);
  const t = r.ok ? clean(r.text).replace(/^["“]|["”]$/g, '').trim() : '';
  send('ear', { heard, tidied: t && t.length < heard.length * 2 + 40 ? t : heard, by: seat });
}

/* ---------- servers ---------- */
const okHost = (req, port) => [`localhost:${port}`, `127.0.0.1:${port}`].includes(req.headers.host);
const body = req => new Promise((ok, no) => { let b = ''; req.on('data', d => { b += d; if (b.length > 3e6) { no(new Error('too big')); req.destroy(); } }); req.on('end', () => { try { ok(JSON.parse(b || '{}')); } catch (e) { no(e); } }); });
async function serve(res, base, rel, headers = {}, change) {
  const p = path.normalize(path.join(base, rel));
  if (!p.startsWith(base + path.sep) || rel.split('/').some(x => x.startsWith('.'))) { res.writeHead(404).end(); return; }
  try {
    let b = await readFile(p); if (change) b = change(b.toString());
    res.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...headers }).end(b);
  } catch { res.writeHead(404, { 'content-type': 'text/plain' }).end('Not found'); }
}

// A request the server can't make sense of (a broken address, bad encoding) gets a plain 400. It never stops the app:
// any web page the player visits can send requests to localhost, so nothing in a request may crash the server.
const guard = handler => async (req, res) => {
  try { await handler(req, res); }
  catch (e) { console.warn(`Bad request ignored: ${String(e?.message || e).slice(0, 120)}`); if (!res.headersSent) res.writeHead(400, { 'content-type': 'text/plain' }).end('Bad request'); else res.destroy(); }
};
const listening = (server, port) => server.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `Port ${port} is already in use by another program, so Rage Prompt can't start. Close it and try again.` : `The server stopped: ${e.message}`); process.exit(1); }).listen(port, '127.0.0.1');

listening(http.createServer(guard(async (req, res) => {
  if (!okHost(req, APP)) return res.writeHead(403).end();
  const u = new URL(req.url, 'http://x');
  if (req.method === 'POST' && u.pathname.startsWith('/do/')) {
    if (req.headers['x-rage'] !== TOKEN) return res.writeHead(403).end();
    const f = Object.hasOwn(actions, u.pathname.slice(4)) && actions[u.pathname.slice(4)];
    if (!f) return res.writeHead(404).end();
    try { const r = await f(await body(req)); res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(r || {})); }
    catch (e) { res.writeHead(400, { 'content-type': 'application/json' }).end(JSON.stringify({ error: e.message })); }
    return;
  }
  if (u.pathname === '/live') {
    if (u.searchParams.get('t') !== TOKEN) return res.writeHead(403).end();
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
    res.write(`data: ${JSON.stringify({ type: 'state', state: view() })}\n\n`);
    if (waiting) res.write(`data: ${JSON.stringify({ type: 'test', id: waiting.id })}\n\n`); // a refreshed page picks the test back up
    clients.add(res); req.on('close', () => { clients.delete(res); if (!clients.size) windowGone(); }); return;
  }
  if (u.pathname.startsWith('/vendor/')) return serve(res, path.join(CODE, 'vendor'), u.pathname.slice(8));
  if (u.pathname.startsWith('/lib/')) return serve(res, lib.dir, (u.pathname.slice(5).match(/^[a-z0-9-]+-(poster|banner)\.jpg$/) || ['none'])[0]);
  if (u.pathname.startsWith('/thumb/')) return serve(res, DATA, (u.pathname.slice(7).match(/^[a-z0-9-]+\.jpg$/) || ['none'])[0]);
  const csp = { 'content-security-policy': `default-src 'self'; style-src 'self' 'unsafe-inline'; frame-src http://localhost:${GAME}; frame-ancestors 'none'; base-uri 'none'; form-action 'none'` };
  if (u.pathname === '/') return serve(res, path.join(CODE, 'ui'), 'index.html', csp, s => s.replace('{{TOKEN}}', TOKEN).replace('{{GAME}}', `http://localhost:${GAME}`));
  return serve(res, path.join(CODE, 'ui'), u.pathname.slice(1), csp);
})), APP);

listening(http.createServer(guard(async (req, res) => {
  if (!okHost(req, GAME)) return res.writeHead(403).end();
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname); // a bad address or encoding throws: guard answers 400
  if (p.startsWith('/vendor/')) return serve(res, path.join(CODE, 'vendor'), p.slice(8));
  if (p === '/probe.js') return serve(res, path.join(CODE, 'ui'), 'probe.js');
  const [, slug, ...rest] = p.split('/');
  if (!/^[a-z0-9-]+$/.test(slug || '')) return res.writeHead(404).end();
  // Games cannot reach the internet or the app.
  const csp = { 'content-security-policy': `default-src 'self' data: blob: 'unsafe-inline' 'unsafe-eval'; connect-src 'self' data: blob:; form-action 'none'; frame-ancestors http://localhost:${APP}` };
  const rel = rest.join('/') || 'index.html';
  return serve(res, dir(slug), rel, csp, rel === 'index.html' || rel === 'cover.html' ? s => /<head[^>]*>/i.test(s) ? s.replace(/<head[^>]*>/i, '$&<script src="/probe.js"></script>') : '<script src="/probe.js"></script>' + s : undefined);
})), GAME);

// The last safety net: a mistake anywhere is written to the log, and the app keeps running (and the build with it).
process.on('unhandledRejection', e => console.error('Unexpected problem (the app kept running):', e));
process.on('uncaughtException', e => console.error('Unexpected problem (the app kept running):', e));
process.on('exit', () => stopAll()); // no AI keeps working on a game after the app has stopped

await mkdir(GAMES, { recursive: true }); await mkdir(DATA, { recursive: true });
await migrate(DATA, { onBackup: b => noteMigration(ROOT, b) }); // before anything reads saved data
await upd.start(); await st.start();
try { const m = JSON.parse(await readFile(path.join(ROOT, '.updated'), 'utf8')); if (m.from) track('update_installed', { from_version: m.from }); } catch {}
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => { Promise.race([st.flush(), new Promise(ok => setTimeout(ok, 1500))]).finally(() => process.exit(0)); }); // last stats out, then stop
await checkAccounts(); room.tools = await checkTools();
try { usage = { days: {}, limits: {}, ...JSON.parse(await readFile(USAGE_FILE, 'utf8')) }; } catch {}
emptyTrash(); restoreUsage(usage.limits); readChatGPTUsage(); // free: last known Claude figures, ChatGPT's own log
room.ears = await canHear();
try { settings = JSON.parse(await readFile(SETTINGS, 'utf8')); } catch {}
await settleFolders(); lib.get();
await firstAI();
console.log(`Rage Prompt is running: http://localhost:${APP}`);
