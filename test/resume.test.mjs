// The app closed mid-build: opening the game says so once, keeps the chat, and Carry on is offered.
// Uses a scratch data folder with one saved game marked as being worked on. No AI is needed.
// Run: node --test test/*.test.mjs
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
const PORT = 5100 + Math.floor(Math.random() * 200) * 2;
const root = mkdtempSync(path.join(tmpdir(), 'rage-resume-')), data = path.join(root, 'data');
const slug = 'half-built-0001', file = path.join(data, slug + '.json');
const game = { slug, name: 'Half Built', made: Date.now(), goal: 'browser', ready: false, saves: [], sessions: {}, next: [], working: { at: Date.now() - 60000, cover: false, text: 'a game about a frog' },
  team: [{ seat: 'sonnet', role: 'lead' }, { seat: 'sonnet', role: 'builder' }],
  messages: [{ who: 'you', text: 'a game about a frog', at: Date.now() - 70000 }, { who: 'fable', role: 'lead', text: 'Starting with the first playable.', at: Date.now() - 65000 }] };
let srv, log = '', token = '';
const url = p => `http://localhost:${PORT}${p}`;
const act = (a, b = {}) => fetch(url('/do/' + a), { method: 'POST', headers: { 'x-rage': token, host: `localhost:${PORT}` }, body: JSON.stringify(b) }).then(r => r.json());
before(async () => {
  mkdirSync(data, { recursive: true }); writeFileSync(file, JSON.stringify(game));
  mkdirSync(path.join(root, 'games', slug), { recursive: true }); writeFileSync(path.join(root, 'games', slug, 'index.html'), '<!doctype html><title>Half Built</title>');
  writeFileSync(path.join(data, 'no-folder-0001.json'), JSON.stringify({ ...game, slug: 'no-folder-0001', name: 'No Folder', working: undefined, messages: [] }));
  srv = spawn(process.execPath, [path.resolve(import.meta.dirname, '..', 'server.mjs')], { env: { ...process.env, PORT: String(PORT), RAGE_DATA: root, RAGE_NO_UPDATE: '1', RAGE_NO_STATS: '1', RAGE_TEST_ACCOUNTS: 'none', RAGE_LIBRARY: path.join(root, 'library') }, stdio: 'pipe' });
  srv.stdout.on('data', d => { log += d; }); srv.stderr.on('data', d => { log += d; });
  for (let i = 0; i < 120 && !token; i++) { try { token = (await (await fetch(url('/'))).text()).match(/name="rage" content="([^"]+)"/)?.[1] || ''; } catch {} if (!token) await new Promise(r => setTimeout(r, 250)); }
  assert.ok(token, 'the server started\n' + log);
});
after(() => { srv?.kill(); rmSync(root, { recursive: true, force: true }); });

test('opening a game the app closed on says so once, and keeps the chat', async () => {
  await act('open', { slug });
  let g = JSON.parse(readFileSync(file, 'utf8'));
  assert.equal(g.working, undefined);
  assert.equal(g.messages.length, 3); assert.equal(g.messages[0].text, 'a game about a frog');
  assert.ok(g.messages[2].resume); assert.match(g.messages[2].text, /closed while your team was working/);
  await act('close'); await act('open', { slug }); // opening it again adds nothing
  g = JSON.parse(readFileSync(file, 'utf8')); assert.equal(g.messages.filter(m => m.resume).length, 1);
});
test('Carry on takes the note away', async () => {
  await act('resume');
  const g = JSON.parse(readFileSync(file, 'utf8')); assert.equal(g.messages.filter(m => m.resume).length, 0);
  assert.equal((await act('resume')).ok, false); // nothing left to carry on
});
test('with no AI connected, carrying on says so plainly and the game is not left marked as working', async () => {
  for (let i = 0; i < 40; i++) { const g = JSON.parse(readFileSync(file, 'utf8')); if (!g.working && g.messages.length > 2) break; await new Promise(r => setTimeout(r, 250)); }
  const g = JSON.parse(readFileSync(file, 'utf8'));
  assert.match(g.messages.at(-1).text, /Nobody on this team can work right now\. Connect an AI/);
  assert.equal(g.working, undefined);
});
test('a game whose folder was moved away says so plainly, and keeps what the player said', async () => {
  await act('open', { slug: 'no-folder-0001' }); await act('yell', { text: 'make the frog green' });
  const f = path.join(data, 'no-folder-0001.json');
  for (let i = 0; i < 40 && JSON.parse(readFileSync(f, 'utf8')).messages.length < 2; i++) await new Promise(r => setTimeout(r, 250));
  const g = JSON.parse(readFileSync(f, 'utf8'));
  assert.equal(g.messages[0].text, 'make the frog green');
  assert.match(g.messages[1].text, /can’t find this game’s folder/); assert.equal(g.working, undefined);
});
test('a cover the app closed on carries on as a cover, not as a game change', async () => {
  const f = path.join(data, 'cover-cut-0001.json');
  mkdirSync(path.join(root, 'games', 'cover-cut-0001'), { recursive: true });
  writeFileSync(f, JSON.stringify({ ...game, slug: 'cover-cut-0001', name: 'Cover Cut', ready: true, working: { at: Date.now(), cover: true, text: '' }, messages: [{ who: 'you', text: 'add a boss', at: 1 }] }));
  await act('open', { slug: 'cover-cut-0001' });
  const g = JSON.parse(readFileSync(f, 'utf8')), note = g.messages.at(-1);
  assert.match(note.text, /while the cover was being made/); assert.deepEqual(note.resume, { cover: true, text: '' });
});
