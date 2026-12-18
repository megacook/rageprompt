// A cover is made only when the player asks. These are the chat lines that count as asking, and the ones that don't.
// Run: node --test test/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coverAsk } from '../rules.mjs';

test('plain cover asks go straight to the Artist', () => {
  for (const t of ['make a cover', 'Can you make a cover for it?', 'redo the cover', 'I want new cover art', 'make the cover more orange', 'draw some key art please', 'give it a better cover', 'make a cover for it, moody night pond with the frog mid-jump', 'please make a cover, dark and rainy, with the title big'])
    assert.equal(coverAsk(t, false), 'only', t);
});
test('notes on a cover the game already has count too', () => {
  assert.equal(coverAsk('the cover is too dark', true), 'only');
  assert.equal(coverAsk('the cover is too dark', false), null);
});
test('a cover ask mixed with game changes builds first, then the cover', () => {
  assert.equal(coverAsk('add a boss on level 3 and make a cover', false), 'after');
  assert.equal(coverAsk('Make the frog jump higher. Then make a new cover.', false), 'after');
  assert.equal(coverAsk('make a cover, and also make the pads sink faster', false), 'after');
});
test('cover as part of the game is never a cover ask', () => {
  for (const t of ['let the player take cover behind rocks', 'add a cover the player can hide behind', 'make a cover system like in shooters', 'snow should cover the ground', 'make the trees cover the path', 'add more enemies', 'the covered bridge should collapse'])
    assert.equal(coverAsk(t, true), null, t);
});
