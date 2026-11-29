// `lab coop`'s `slow`: the judge of a guest drawing a frame a second (node/coopSlow.mjs): his game's clock kept to the
// page's, the host's play-out of him held at his newest report, and the canary's verdict.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HELD_MOST, KEPT_LEAST, SLOW_CANARY, describeSlow, slowCanaryLines } from '../node/coopSlow.mjs';

/** frames of the lab's clock, ms */
const FRAME_MS = 17067 / 1024;
const FRAMES = 600;

/** The guest's samples: his game's clock stepping `share` of the page's time. */
function guestKeeping(share) {
  return Array.from({ length: FRAMES }, (_, frame) => ({ time: frame * FRAME_MS / 1000 * share }));
}

/** The host's samples, its play-out of the guest held in `share` of its frames. */
function hostHolding(share) {
  const held = Math.round(FRAMES * share);
  return Array.from({ length: FRAMES }, (_, frame) => ({ playout: { behind: 100, rate: 1, held: frame < held } }));
}

test('a guest keeping the clock, played out unheld, passes', () => {
  const { line, problems } = describeSlow(hostHolding(0), guestKeeping(1), FRAME_MS);
  assert.deepEqual(problems, []);
  assert.match(line, /stepped 100% of the page's time/);
});

test('a guest held at his newest report most frames is the canary\'s fault', () => {
  const { problems } = describeSlow(hostHolding(0.76), guestKeeping(1), FRAME_MS);
  assert.equal(problems.length, 1);
  assert.ok(problems[0].includes(SLOW_CANARY));
});

test('held just within the most passes, just past it fails', () => {
  assert.deepEqual(describeSlow(hostHolding(HELD_MOST), guestKeeping(1), FRAME_MS).problems, []);
  assert.equal(describeSlow(hostHolding(HELD_MOST + 0.01), guestKeeping(1), FRAME_MS).problems.length, 1);
});

test('a game stepped a twentieth as fast fails, as main\'s did at a frame a second', () => {
  const { problems } = describeSlow(hostHolding(0), guestKeeping(0.05), FRAME_MS);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /stepped 5% of the page's time/);
  assert.deepEqual(describeSlow(hostHolding(0), guestKeeping(KEPT_LEAST), FRAME_MS).problems, []);
});

test('the canary is caught by a held play-out, missed without one', () => {
  const caughtLines = [];
  const caught = describeSlow(hostHolding(0.5), guestKeeping(1), FRAME_MS).problems;
  assert.deepEqual(slowCanaryLines(caught, caughtLines), []);
  assert.match(caughtLines[0], /caught/);
  const missedLines = [];
  assert.equal(slowCanaryLines([], missedLines).length, 1);
  assert.match(missedLines[0], /missed/);
});
