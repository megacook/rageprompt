// Saving files whole, and which folders count as safe. Scratch folders only. Run: node --test test/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { writeAtomic } from '../os.mjs';

test('many saves of one file at once: no error, no leftovers, one whole result', async () => {
  const d = mkdtempSync(path.join(tmpdir(), 'rage-atomic-')), f = path.join(d, 'game.json');
  await Promise.all(Array.from({ length: 40 }, (_, i) => writeAtomic(f, JSON.stringify({ i, pad: 'x'.repeat(5000) }))));
  assert.equal(typeof JSON.parse(readFileSync(f, 'utf8')).i, 'number');
  assert.deepEqual(readdirSync(d), ['game.json']);
});

test('a Documents folder outside home (another drive, a network share) is a safe place for games', () => {
  const docs = mkdtempSync(path.join(tmpdir(), 'rage-docs-')), game = path.join(docs, 'Rage Prompt', 'my-game'), hidden = path.join(docs, '.secret');
  mkdirSync(game, { recursive: true }); mkdirSync(hidden);
  const other = mkdtempSync(path.join(tmpdir(), 'rage-other-'));
  const fakeHome = mkdtempSync(path.join(tmpdir(), 'rage-home-')); // its own home: on Windows the temp folder sits inside the real one
  const run = env => JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', `
    const { safeFolder } = await import(${JSON.stringify(new URL('../places.mjs', import.meta.url).href)});
    console.log(JSON.stringify(await Promise.all(${JSON.stringify([game, hidden, other])}.map(p => safeFolder(p)))));`], { env: { ...process.env, HOME: fakeHome, USERPROFILE: fakeHome, ...env } }).toString());
  const [g, h, o] = run({ RAGE_LIBRARY: path.join(docs, 'Rage Prompt') });
  assert.ok(g, 'the game folder in Documents is allowed'); assert.equal(h, null, 'hidden folders are not'); assert.equal(o, null, 'other folders are not');
  assert.equal(run({ RAGE_LIBRARY: '' })[0], null, 'without the library there, the same folder is outside home');
});
