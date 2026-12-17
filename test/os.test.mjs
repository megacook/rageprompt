// os.mjs on both systems, run on any machine: node --test test/*.test.mjs
// The Windows side is built with a fake process runner, so every command it would start is checked without Windows.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { platformFor } from '../os.mjs';

// A fake child process. reply(script, stdin) decides what the "program" prints and its exit code.
function fakeRunner(reply = () => ({ code: 0, out: '' })) {
  const calls = [];
  const spawn = (file, args, opts) => {
    const p = new EventEmitter(); p.stdin = new PassThrough(); p.stdout = new PassThrough(); p.stderr = new PassThrough(); p.kill = () => {};
    const call = { file, args, opts, stdin: '' }; calls.push(call);
    p.stdin.on('data', d => { call.stdin += d; });
    p.stdin.on('finish', () => setImmediate(() => {
      const enc = args[args.indexOf('-EncodedCommand') + 1]; call.script = enc ? Buffer.from(enc, 'base64').toString('utf16le') : '';
      const r = reply(call); if (r.out) p.stdout.write(r.out); p.stdout.end(); p.stderr.end(); setImmediate(() => p.emit('close', r.code));
    }));
    return p;
  };
  const execFile = (file, args, opts, cb) => { calls.push({ file, args, opts }); (cb || opts)(null, '', ''); };
  return { calls, spawn, execFile };
}
const KEY = 'sk-test-ABCDEFGHIJKLMNOP1234';
const winEnv = { SystemRoot: 'C:\\Windows', APPDATA: 'C:\\Users\\a\\AppData\\Roaming', LOCALAPPDATA: 'C:\\Users\\a\\AppData\\Local', ProgramFiles: 'C:\\Program Files' };

test('Windows: a saved key travels only on stdin, never in a command line', async () => {
  const store = {};
  const f = fakeRunner(c => {
    if (/::Write\('rage-prompt-meshy'/.test(c.script)) { store.meshy = c.stdin.trim(); return { code: 0 }; }
    if (/::Read\('rage-prompt-meshy'\)/.test(c.script)) return store.meshy ? { code: 0, out: /Out\.Write/.test(c.script) ? store.meshy : '' } : { code: 41 };
    if (/::Delete\('rage-prompt-meshy'\)/.test(c.script)) { const had = !!store.meshy; delete store.meshy; return { code: had ? 0 : 41 }; }
    return { code: 41 };
  });
  const W = platformFor('win32', { env: winEnv, home: 'C:\\Users\\a', ...f });
  assert.equal(await W.keys.has('meshy'), false);
  assert.equal(await W.keys.save('meshy', KEY), true);
  assert.equal(store.meshy, KEY);
  assert.equal(await W.keys.has('meshy'), true);
  for (const c of f.calls) { assert.equal(c.file, 'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe'); assert.ok(!JSON.stringify(c.args).includes(KEY), 'key in a command line'); assert.ok(!(c.script || '').includes(KEY), 'key inside the script'); }
  assert.equal(await W.keys.save('meshy', 'short'), false, 'a key of the wrong shape is refused');
  assert.equal(await W.keys.save('Meshy; rm', KEY), false, 'odd names are refused');
  assert.equal(await W.keys.remove('meshy'), true); assert.equal(await W.keys.has('meshy'), false);
});

test('Windows: callWithKey sends the key in one header to the allowed API only (echo server)', async () => {
  const seen = []; const srv = http.createServer((q, r) => { seen.push({ url: q.url, method: q.method, headers: q.headers }); r.end('{"ok":true}'); });
  await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
  const f = fakeRunner(c => /::Read\('rage-prompt-meshy'\)/.test(c.script) ? { code: 0, out: KEY } : { code: 41 });
  const W = platformFor('win32', { env: { ...winEnv, RAGE_TEST_KEY_ECHO: `http://127.0.0.1:${srv.address().port}` }, home: 'C:\\Users\\a', ...f });
  const out = path.join(mkdtempSync(path.join(tmpdir(), 'rp-')), 'r.json');
  assert.equal(await W.keys.callWithKey('meshy', { method: 'POST', url: 'https://api.meshy.ai/openapi/v2/text-to-3d', body: { prompt: 'a cat' }, out }), 200);
  assert.equal(seen[0].headers.authorization, `Bearer ${KEY}`); assert.equal(seen[0].url, '/openapi/v2/text-to-3d'); assert.equal(seen[0].method, 'POST');
  assert.equal(await W.keys.callWithKey('meshy', { url: 'https://evil.example.com/x', out }), 0, 'other hosts are refused');
  assert.equal(await W.keys.callWithKey('nope', { url: 'https://api.meshy.ai/openapi/v2/text-to-3d', out }), 0);
  assert.equal(seen.length, 1); srv.close();
});

test('Windows: npm .cmd shims start through node, never cmd.exe', () => {
  const d = mkdtempSync(path.join(tmpdir(), 'rp-npm-'));
  writeFileSync(path.join(d, 'codex.cmd'), '@ECHO off\r\nGOTO start\r\n:start\r\n"%_prog%"  "%dp0%\\node_modules\\@openai\\codex\\bin\\codex.js" %*\r\n');
  const W = platformFor('win32', { env: winEnv, home: 'C:\\Users\\a', node: 'C:\\node\\node.exe', ...fakeRunner() });
  const [file, args] = W.command(path.join(d, 'codex.cmd'), ['exec', 'make a game & del *']);
  assert.equal(file, 'C:\\node\\node.exe');
  assert.match(args[0], /node_modules\\@openai\\codex\\bin\\codex\.js$/);
  assert.deepEqual(args.slice(1), ['exec', 'make a game & del *'], 'the prompt is passed as one untouched argument');
  assert.deepEqual(W.command('C:\\Users\\a\\.local\\bin\\claude.exe', ['-p']), ['C:\\Users\\a\\.local\\bin\\claude.exe', ['-p']]);
  assert.deepEqual(W.binNames('claude'), ['claude.exe', 'claude.cmd']);
  assert.ok(W.toolDirs.includes('C:\\Users\\a\\AppData\\Roaming\\npm'));
  assert.ok(W.toolDirs.includes('C:\\Users\\a\\.local\\bin'));
});

test('Windows: links, Explorer, zip and system version', async () => {
  const f = fakeRunner(); const W = platformFor('win32', { env: winEnv, home: 'C:\\Users\\a', release: () => '10.0.22631', ...f });
  await W.openUrl('https://rageprompt.si/play/x?a=1&b=2');
  await assert.rejects(W.openUrl('file:///C:/Windows/system32/calc.exe'));
  await W.reveal('C:\\Users\\a\\Documents\\Rage Prompt\\Game');
  await W.zipDir('C:\\Temp\\rz\\Game', 'C:\\Users\\a\\Desktop\\Game.zip');
  assert.deepEqual(f.calls.map(c => [c.file, c.args]), [
    ['C:\\Windows\\explorer.exe', ['https://rageprompt.si/play/x?a=1&b=2']],
    ['C:\\Windows\\explorer.exe', ['/select,C:\\Users\\a\\Documents\\Rage Prompt\\Game']],
    ['C:\\Windows\\System32\\tar.exe', ['-a', '-c', '-f', 'C:\\Users\\a\\Desktop\\Game.zip', '-C', 'C:\\Temp\\rz', 'Game']],
  ]);
  assert.equal(await W.version(), '11.0');
  assert.equal(await platformFor('win32', { env: winEnv, release: () => '10.0.19045', ...f }).version(), '10.0');
  assert.equal(W.canHear, false); assert.equal(W.installDir, 'C:\\Users\\a\\AppData\\Local\\Rage Prompt');
});

test('Windows: folder picker passes no quotes through and returns the path', async () => {
  const f = fakeRunner(c => /FolderBrowserDialog/.test(c.script) ? { code: 0, out: 'C:\\Users\\a\\Documents\\Games\\' } : { code: 1 });
  const W = platformFor('win32', { env: winEnv, ...f });
  assert.equal(await W.pickFolder("Pick a folder'; Remove-Item C:\\ -Recurse; '"), 'C:\\Users\\a\\Documents\\Games');
  assert.ok(!/'; Remove-Item/.test(f.calls[0].script));
});

test('Mac: the same commands as before os.mjs existed', async () => {
  const f = fakeRunner(); const M = platformFor('darwin', { env: {}, home: '/Users/a', ...f });
  await M.openUrl('https://rageprompt.si/'); await M.reveal('/Users/a/Documents/G'); await M.zipDir('/tmp/x/G', '/Users/a/G.zip');
  assert.deepEqual(f.calls.map(c => [c.file, c.args]), [
    ['/usr/bin/open', ['https://rageprompt.si/']], ['/usr/bin/open', ['-R', '/Users/a/Documents/G']],
    ['/usr/bin/ditto', ['-c', '-k', '--norsrc', '--noextattr', '--keepParent', '/tmp/x/G', '/Users/a/G.zip']],
  ]);
  const p = M.keys.spawnWithKey('deepseek', ['ANTHROPIC_AUTH_TOKEN'], '/bin/claude', ['-p'], {});
  const c = f.calls.at(-1); assert.equal(c.file, '/bin/sh'); assert.match(c.args[1], /security find-generic-password -s rage-prompt-deepseek -a rage-prompt -w/); assert.equal(c.args[2], '/bin/claude');
  assert.deepEqual(M.command('/opt/homebrew/bin/codex', ['exec']), ['/opt/homebrew/bin/codex', ['exec']]);
  assert.ok(M.toolDirs.includes('/opt/homebrew/bin')); assert.equal(M.git, 'git'); assert.equal(M.canHear, true);
});

test('Blender scripts must be files inside the game folder', async () => {
  const { scriptInside } = await import('../tools.mjs');
  const { mkdtempSync, writeFileSync, mkdirSync, symlinkSync } = await import('node:fs');
  const g = mkdtempSync(path.join(tmpdir(), 'rp-blend-')), out = mkdtempSync(path.join(tmpdir(), 'rp-out-'));
  mkdirSync(path.join(g, 'tools')); writeFileSync(path.join(g, 'tools', 'make.py'), 'print(1)'); writeFileSync(path.join(out, 'evil.py'), 'x');
  assert.ok((await scriptInside(g, 'tools/make.py'))?.endsWith(path.join('tools', 'make.py')));
  for (const bad of ['/tmp/x.py', '../x.py', 'tools/../../x.py', 'nope.py', '//x.py']) assert.equal(await scriptInside(g, bad), null, bad);
  try { symlinkSync(path.join(out, 'evil.py'), path.join(g, 'link.py')); assert.equal(await scriptInside(g, 'link.py'), null, 'a link out of the folder'); } catch (e) { if (e.code !== 'EPERM') throw e; } // Windows needs rights for links
});
