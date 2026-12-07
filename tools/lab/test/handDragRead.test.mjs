// The owner's drag played again and judged (tools/lab/page/handDragRead.ts): its widths through moves and pauses,
// every frame drawn at its own window's scales, and its long frames.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  HAND_LIMITS, LONG_MS, OWNERS_DRAG, dragLength, frameLength, handProblems, longFrames, movedGaps, unfitted, widthAt,
} from '../page/handDragRead.ts';

/** A frame at `at` ms, moved or not, drawn at its window's scales or not, of `work` ms. */
function frameAt(at, moved, fitted = true, work = 10) {
  return { at, moved, fitted, work, gpu: 5 };
}

test('the drag goes from mark to mark as the hand moves, and stands through a pause', () => {
  const marks = [[0, 1000], [100, 1100], [400, 1102], [500, 900]];
  assert.equal(widthAt(0, marks), 1000);
  assert.equal(widthAt(50, marks), 1050);
  // (300 ms with the width moved 2 px: a still hand)
  assert.equal(widthAt(250, marks), 1100);
  assert.equal(widthAt(450, marks), 1001);
  assert.equal(widthAt(9999, marks), 900);
});

test('a long gap that moved the window far is a long frame, not a pause', () => {
  const marks = [[0, 1180], [222, 1106]];
  assert.equal(widthAt(111, marks), 1143);
});

test('the owner\'s drag lasts as its trace has it', () => {
  assert.equal(dragLength(), OWNERS_DRAG[OWNERS_DRAG.length - 1][0] - OWNERS_DRAG[0][0]);
  assert.equal(widthAt(0), OWNERS_DRAG[0][1]);
});

test('a drag drawn at its own scales throughout, with no long frame, has no problem', () => {
  const frames = [frameAt(0, true), frameAt(20, true), frameAt(40, false)];
  assert.deepEqual(handProblems('the village', frames), []);
});

test('a frame drawn at another size\'s scales is a problem', () => {
  const frames = [frameAt(0, true), frameAt(20, true, false), frameAt(40, true)];
  assert.equal(unfitted(frames).length, 1);
  const problem = handProblems('the village', frames)[0];
  assert.match(problem, /1 frames of the drag were drawn at a scale not their window's/);
});

test('long frames are allowed up to the limit, and one more is a problem', () => {
  // (frames 60 ms apart: each long till the next came, the last by its work)
  const apart = (count) => Array.from({ length: count }, (_, i) => frameAt(i * 60, true, true, LONG_MS + 1));
  const allowed = apart(HAND_LIMITS.long);
  assert.equal(longFrames(allowed).length, HAND_LIMITS.long);
  assert.deepEqual(handProblems('a run', allowed), []);
  assert.match(handProblems('a run', apart(HAND_LIMITS.long + 1))[0], /were over 50 ms long/);
});

test('a frame is as long as the gap to the next, or its GPU wait where longer, never the two added', () => {
  const frames = [frameAt(0, true, true, 30), frameAt(20, true, true, 30), frameAt(40, true)];
  frames[1].gpu = 45;
  assert.equal(frameLength(frames, 0), 20);
  assert.equal(frameLength(frames, 1), 45);
  assert.equal(longFrames(frames).length, 0);
  frames[1].gpu = 55;
  assert.equal(longFrames(frames).length, 1);
});

test('the gap after a move is the time to the next frame, and none is read after a still frame', () => {
  const frames = [frameAt(0, true), frameAt(20, false), frameAt(80, true), frameAt(140, true)];
  assert.deepEqual(movedGaps(frames), [20, 60]);
});
