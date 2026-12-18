// 0.4.7: a first playable instead of a "finished" game, the Lead's next steps, and answers without a build.
// Run: node --test test/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ROUNDS, ROBLOX_ROUNDS, BUILDER, LEAD, TALKER, nextSteps, leadReply, leadBrief, talkBuild } from '../rules.mjs';

test('a new game is built as a first playable, not a finished game', () => {
  assert.equal(ROUNDS.length, 3); assert.equal(ROBLOX_ROUNDS.length, 3);
  assert.match(ROUNDS.at(-1), /first playable/i); assert.match(ROUNDS.at(-1), /No title screen/);
  assert.match(ROUNDS.at(-1), /particles|sound/); // fun from the first go, not a grey box
  assert.match(ROBLOX_ROUNDS.at(-1), /save the place/);
  assert.doesNotMatch(BUILDER, /Always: a title screen/);
  for (const t of [BUILDER, LEAD]) assert.match(t, /Never call (it|the game) finished/);
});
test('the Lead always offers next steps, and answers questions without a build', () => {
  assert.match(LEAD, /^NEXT:/m); assert.match(LEAD, /^REPLY:/m); assert.match(TALKER, /NEXT:/);
});
test('next steps: two or three short asks, never a cover, no quotes or markdown', () => {
  assert.deepEqual(nextSteps('Add a second level | "Make the frog jump higher." | **Add sound**'), ['Add a second level', 'Make the frog jump higher', 'Add sound']);
  assert.deepEqual(nextSteps('Add a boss | Make a cover | Add rain | Add snow'), ['Add a boss', 'Add rain', 'Add snow']);
  assert.deepEqual(nextSteps('ok | ' + 'x'.repeat(80)), []);
  assert.deepEqual(nextSteps(undefined), []);
});
test('the Lead reply is read up to the next field, and is empty when there is none', () => {
  assert.equal(leadReply('REPLY: No, it should not be that hard.\nSay the word and we will soften it.\nNEXT: Make it easier | Add lives'), 'No, it should not be that hard.\nSay the word and we will soften it.');
  assert.equal(leadReply('BRIEF: build it\nSAY: on it'), '');
  assert.equal(leadReply(''), '');
});
test('next-step ideas never reach the Builder as part of its order', () => {
  assert.equal(leadBrief('BRIEF: Ease the first minute.\nKeep effects.\nNEXT: Add a storm | Add ships'), 'Ease the first minute.\nKeep effects.');
  assert.equal(leadBrief('BRIEF: Do it.\nSAY: on it\nNEXT: a | b'), 'Do it.');
  assert.equal(leadBrief('SAY: hi'), undefined);
  assert.equal(talkBuild('Sure.\nBUILD: soften spawns\nNEXT: Add lives | Add storms'), 'soften spawns');
  assert.equal(talkBuild('Just an answer.\nNEXT: Add lives'), undefined);
});
test('the chat is open: the team knows what the studio has and can point to real sources', async () => {
  const { wantsFolder } = await import('../rules.mjs');
  for (const t of [TALKER, LEAD]) { assert.match(t, /WHAT THIS STUDIO HAS/); assert.match(t, /https:\/\/kenney\.nl\/assets/); assert.match(t, /ElevenLabs/); assert.match(t, /game's folder/); }
  assert.doesNotMatch(TALKER, /No headings, lists/); // short lists of sources are fine now
  assert.equal(leadReply('REPLY: Grab some from Freesound.\nFOLDER: yes\nNEXT: Add footsteps'), 'Grab some from Freesound.');
  assert.ok(wantsFolder('Put them in the folder.\nFOLDER: yes')); assert.ok(!wantsFolder('No folder needed.'));
  assert.equal(talkBuild('Sure.\nBUILD: wire the library sounds in\nFOLDER: yes'), 'wire the library sounds in');
});
