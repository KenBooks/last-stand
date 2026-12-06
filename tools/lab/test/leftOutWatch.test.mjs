// The watch of frames shown with draws left out (src/engine/leftOutWatch.ts): a stretch begins at a frame with a
// draw left out, is noted from that frame on, ends after enough frames drawn whole, and a page notes only so many.
import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  frameShown, LEFT_OUT, NOTED_MOST, SAID_EVERY, WHOLE_ENDS, watchLeftOut,
} from '../../../src/engine/leftOutWatch.ts';

/** the page's ms between two frames at 100 a second */
const FRAME_MS = 10;

/** `frames` frames shown from `from` on, each with `unready` draws left out; the time after the last. */
function shown(notes, from, frames, unready, without = 'lit') {
  let now = from;
  for (let frame = 0; frame < frames; frame++) {
    frameShown(now, unready, () => without, notes);
    now += FRAME_MS;
  }
  return now;
}

beforeEach(() => watchLeftOut());

test('frames drawn whole note nothing', () => {
  const notes = [];
  shown(notes, 0, 500, 0);
  assert.deepEqual(notes, []);
  assert.equal(LEFT_OUT.stretches.length, 0);
});

test('a stretch is noted from its first frame, while it still goes on', () => {
  const notes = [];
  shown(notes, 1000, 1, 12, '8 lit, sky');
  assert.equal(notes.length, 1);
  assert.equal(notes[0][0], 1000);
  assert.match(notes[0][1], /1 frames over 0 ms so far, 12 draws at most, without 8 lit, sky/);
});

test('its note is rewritten as it goes on and says how long it lasted once it ends', () => {
  const notes = [];
  let now = shown(notes, 1000, SAID_EVERY + 1, 5);
  assert.match(notes[0][1], new RegExp(`${SAID_EVERY + 1} frames over ${SAID_EVERY * FRAME_MS} ms so far`));
  now = shown(notes, now, 9, 40);
  shown(notes, now, WHOLE_ENDS, 0);
  assert.equal(notes.length, 1);
  assert.match(notes[0][1], /40 frames over 390 ms, 40 draws at most, without lit\)/);
  assert.equal(LEFT_OUT.stretches[0].over, true);
});

test('a few frames whole between two pipelines are one stretch, enough of them end it', () => {
  const notes = [];
  let now = shown(notes, 0, 3, 2);
  now = shown(notes, now, WHOLE_ENDS - 1, 0);
  now = shown(notes, now, 3, 2);
  assert.equal(notes.length, 1);
  now = shown(notes, now, WHOLE_ENDS, 0);
  shown(notes, now, 1, 2);
  assert.equal(notes.length, 2);
  assert.match(notes[0][1], /6 frames over \d+ ms, /);
});

test('what it is drawn without later is said beside what it began without', () => {
  const notes = [];
  const now = shown(notes, 0, 1, 9, 'paving, sward');
  shown(notes, now, SAID_EVERY, 3, 'cottage walls');
  assert.match(notes[0][1], /without paving, sward, later cottage walls\)/);
});

test('a page notes only its first stretches and counts the rest', () => {
  const notes = [];
  let now = 0;
  for (let stretch = 0; stretch < NOTED_MOST + 3; stretch++) {
    now = shown(notes, now, 2, 1);
    now = shown(notes, now, WHOLE_ENDS, 0);
  }
  assert.equal(notes.length, NOTED_MOST);
  assert.equal(LEFT_OUT.unnoted, 3);
});
