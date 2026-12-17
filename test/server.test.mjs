// The app server's front door, on a scratch copy (own data folder, spare ports): bad addresses never crash it,
// and the host and token checks hold. Run: node --test test/*.test.mjs
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import net from 'node:net';
import path from 'node:path';
const PORT = 4700 + Math.floor(Math.random() * 200) * 2, GAME = PORT + 1;
const data = mkdtempSync(path.join(tmpdir(), 'rage-srv-'));
let srv, log = '';
// A raw request, exactly as written (no client-side clean-up of the address).
const raw = (port, line, headers = `Host: localhost:${port}`) => new Promise(ok => {
  const s = net.connect(port, '127.0.0.1', () => s.write(`${line}\r\n${headers}\r\nConnection: close\r\n\r\n`));
  let b = ''; s.on('data', d => { b += d; }); s.on('close', () => ok(+(b.match(/^HTTP\/1\.1 (\d+)/)?.[1] || 0))); s.on('error', () => ok(0));
});
const alive = async () => (await raw(PORT, 'GET / HTTP/1.1')) === 200;
before(async () => {
  srv = spawn(process.execPath, [path.resolve(import.meta.dirname, '..', 'server.mjs')], { env: { ...process.env, PORT: String(PORT), RAGE_DATA: data, RAGE_NO_UPDATE: '1', RAGE_LIBRARY: path.join(data, 'library') }, stdio: ['ignore', 'pipe', 'pipe'] });
  srv.stdout.on('data', d => { log += d; }); srv.stderr.on('data', d => { log += d; });
  for (let i = 0; i < 120 && !(await alive()); i++) await new Promise(r => setTimeout(r, 250));
  assert.ok(await alive(), 'the server started\n' + log);
});
after(() => { srv?.kill(); rmSync(data, { recursive: true, force: true }); });

test('a broken address on the app port gets 400, and the server keeps running', async () => {
  assert.equal(await raw(PORT, 'GET //[ HTTP/1.1'), 400);
  assert.ok(await alive());
});
test('bad encoding on the game port gets 400, and the server keeps running', async () => {
  assert.equal(await raw(GAME, 'GET /%E0%A4%A HTTP/1.1', `Host: localhost:${GAME}`), 400);
  assert.equal(await raw(GAME, 'GET //[ HTTP/1.1', `Host: localhost:${GAME}`), 400);
  assert.ok(await alive());
  assert.equal(srv.exitCode, null);
});
test('a wrong host or a missing token is refused', async () => {
  assert.equal(await raw(PORT, 'GET / HTTP/1.1', 'Host: evil.example:80'), 403);
  assert.equal(await raw(PORT, 'POST /do/games HTTP/1.1', `Host: localhost:${PORT}\r\nContent-Length: 2`), 403);
  assert.equal(await raw(PORT, 'GET /live?t=nope HTTP/1.1'), 403);
  assert.equal(await raw(GAME, 'GET /some-game/../../server.mjs HTTP/1.1', `Host: localhost:${GAME}`), 404);
});
