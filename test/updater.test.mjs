// Swapping in an update: a swap that fails halfway puts the old version back, and a missing app/ is healed
// from the copy kept before the update. Runs on scratch folders only. Run: node --test test/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { apply, heal } from '../updater.mjs';
import { OS } from '../os.mjs';
const NODE = OS.nodeBin;
function install(withNode) {
  const d = mkdtempSync(path.join(tmpdir(), 'rage-upd-'));
  const app = (dir, v) => { mkdirSync(dir, { recursive: true }); writeFileSync(path.join(dir, 'server.mjs'), `// ${v}`); writeFileSync(path.join(dir, 'VERSION'), v); };
  app(path.join(d, 'app'), '1.0.0'); app(path.join(d, 'app.next'), '1.0.1');
  writeFileSync(path.join(d, 'app.next', '.ready.json'), JSON.stringify({ version: '1.0.1' }));
  mkdirSync(path.join(d, 'node')); writeFileSync(path.join(d, 'node', NODE), 'old node');
  if (withNode) writeFileSync(path.join(d, 'app.next', '.node'), 'new node');
  return d;
}
const version = d => readFileSync(path.join(d, 'app', 'VERSION'), 'utf8');

test('a normal update swaps app and node, and keeps the old copy', async () => {
  const d = install(true);
  const r = await apply(d);
  assert.equal(r.ok, true); assert.equal(version(d), '1.0.1');
  assert.equal(readFileSync(path.join(d, 'app.previous', 'VERSION'), 'utf8'), '1.0.0');
  assert.equal(readFileSync(path.join(d, 'node', NODE), 'utf8'), 'new node');
  assert.ok(existsSync(path.join(d, '.updated')));
  rmSync(d, { recursive: true, force: true });
});

test('a swap that fails halfway puts the old version and old node back', async () => {
  const d = install(true);
  // Make the node step fail after app/ was already swapped: a folder where the old node's backup goes can't be removed this way.
  mkdirSync(path.join(d, 'node', NODE + '.previous', 'stuck'), { recursive: true });
  const r = await apply(d);
  assert.equal(r.ok, false);
  assert.equal(version(d), '1.0.0', 'the old version is back in app/');
  assert.equal(readFileSync(path.join(d, 'node', NODE), 'utf8'), 'old node', 'the old node is in place');
  assert.ok(existsSync(path.join(d, 'app.next', 'server.mjs')), 'the new version waits in app.next for another try');
  assert.ok(!existsSync(path.join(d, '.updated')), 'no update is recorded');
  rmSync(d, { recursive: true, force: true });
});

test('a missing app/ is healed from the kept previous copy', async () => {
  const d = install(false);
  await apply(d); rmSync(path.join(d, 'app'), { recursive: true, force: true }); // as if the machine died mid-swap
  assert.deepEqual(await heal(d), { ok: true, healed: true });
  assert.equal(version(d), '1.0.0');
  assert.deepEqual(await heal(d), { ok: true, healed: false }, 'nothing to do when app/ is fine');
  rmSync(d, { recursive: true, force: true });
});
