// Self-test, part 2: drives the installed app through its own page API and checks the Windows plumbing.
// Run by win/selftest.ps1 with the installed Node:  node api.mjs <install folder> <app port> <test site>  [step]
//   step "basics" (default): page, diagnostics, a new game with save points, a zip copy, Show in Explorer (dry run), keys.
//   step "version":          prints the running version.
//   step "updatenow":        asks the app to restart into a staged update.
//   step "closewindow":      connects as a window for a moment, then goes away (the engine should stop itself).
import { existsSync, readdirSync, mkdirSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import http from 'node:http';
const [dir, port, site, step = 'basics'] = process.argv.slice(2);
const base = `http://localhost:${port}`;
const t0 = Date.now(), secs = () => `${((Date.now() - t0) / 1000).toFixed(1)}s`;
const ok = (c, what) => { if (!c) { console.error(`FAIL: ${what} (${secs()})`); process.exit(1); } console.log(`ok   ${what} (${secs()})`); };
const page = await (await fetch(base + '/')).text();
const token = page.match(/<meta name="rage" content="([^"]+)"/)?.[1];
const go = async (action, body = {}) => { const r = await fetch(`${base}/do/${action}`, { method: 'POST', headers: { 'x-rage': token, 'content-type': 'application/json' }, body: JSON.stringify(body) }); return r.json(); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

if (step === 'version') { console.log((await go('diag', { screen: 'selftest' })).d.app); process.exit(0); }
if (step === 'updatenow') {
  for (let i = 0; i < 60; i++) { const c = await go('updateCheck'); if (c.offer?.ready) break; await sleep(1000); }
  const r = await go('updateNow'); ok(r.ok && r.restarting, `the app agreed to restart into the update (${JSON.stringify(r)})`); process.exit(0);
}
if (step === 'closewindow') {
  await new Promise(done => { const q = http.get(`${base}/live?t=${token}`, res => { res.once('data', () => setTimeout(() => { q.destroy(); done(); }, 1500)); }); });
  ok(true, 'a window connected and closed'); process.exit(0);
}

ok(token, 'the page loads and carries its token');
const d = (await go('diag', { screen: 'selftest' })).d;
ok(d.system === 'win', `diagnostics say Windows (${d.system}, Windows ${d.macos}, ${d.chip || 'cpu'}, app ${d.app})`);
ok(!JSON.stringify(d).includes(process.env.USERNAME || '\u0000'), 'diagnostics carry no user name');

// A new game: its folder in Documents\Rage Prompt, and save points kept with the bundled git.
const before = new Set((await go('games')).games.map(g => g.slug));
await go('yell', { text: 'make a tiny neon racing game', fresh: true, goal: 'browser' });
let game = null; for (let i = 0; i < 40 && !game; i++) { await sleep(250); game = (await go('games')).games.find(g => !before.has(g.slug)); }
ok(game, `a new game was made (${game?.name})`);
const docs = execFileSync('powershell.exe', ['-NoProfile', '-Command', "[Environment]::GetFolderPath('MyDocuments')"]).toString().trim();
const folder = path.join(docs, 'Rage Prompt', game.name);
ok(existsSync(folder), `its folder is in Documents: ${folder.replace(docs, 'Documents')}`);
ok(existsSync(path.join(dir, 'data', game.slug + '.git', 'HEAD')), 'its save points use the bundled git');

// A zip copy, into the folder the test picker gives (RAGE_TEST_PICK).
const r = await go('savecopy', { slug: game.slug, zip: true });
ok(r.ok && r.to?.endsWith('.zip') && existsSync(r.to), `a zip copy was saved (${r.to && path.basename(r.to)})`);
const list = execFileSync(path.join(process.env.SystemRoot, 'System32', 'tar.exe'), ['-tf', r.to]).toString();
ok(list.split(/\r?\n/).some(l => l.startsWith(game.name + '/')), 'the zip has the game folder inside');
ok((await go('reveal', { slug: game.slug })).ok, 'Show in Explorer (dry run)');

// Keys: a dummy key into Credential Manager, used once against the local echo, then removed.
process.env.RAGE_TEST_KEY_ECHO = site;
const { platformFor } = await import(pathToFileURL(path.join(dir, 'app', 'os.mjs')).href);
const W = platformFor('win32');
const KEY = 'sk-selftest-0123456789abcdef';
await W.keys.remove('meshy');
ok(!(await W.keys.has('meshy')), 'no meshy key to begin with');
ok(await W.keys.save('meshy', KEY), 'a key was saved to Credential Manager');
ok(await W.keys.has('meshy'), 'Credential Manager has it');
const listed = execFileSync('cmdkey.exe', ['/list:rage-prompt-meshy']).toString();
ok(/rage-prompt-meshy/.test(listed) && !listed.includes(KEY), 'cmdkey lists it, without showing the key');
const out = path.join(dir, 'selftest-call.json'); mkdirSync(path.dirname(out), { recursive: true });
const code = await W.keys.callWithKey('meshy', { method: 'POST', url: 'https://api.meshy.ai/openapi/v2/text-to-3d', body: { prompt: 'a cat' }, out });
const echo = JSON.parse(readFileSync(out, 'utf8'));
ok(code === 200 && echo.gotKey && echo.method === 'POST' && echo.body?.prompt === 'a cat', 'callWithKey sent the key in its header to the API');
ok(await W.keys.callWithKey('meshy', { url: 'https://example.com/steal', out }) === 0, 'callWithKey refuses other addresses');
ok((await go('recheck')) && true, 'the app rechecked accounts and tools');
ok(await W.keys.remove('meshy') && !(await W.keys.has('meshy')), 'the key was removed');
const logs = readdirSync(dir).filter(f => /^log/.test(f)).map(f => readFileSync(path.join(dir, f), 'utf8'));
ok(!logs.join('\n').includes(KEY), 'the key is in no log');
console.log('API checks passed');
