// Dark specks in a frame (page/darkSpecks.ts, `lab upscale`): a black pixel among lit ones is counted, a dark place
// isn't, and a speck of a scaled scene is found by a ring read past its width.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { darkSpecks, reachFor } from '../page/darkSpecks.ts';

/** A grey frame `side` pixels square at `level`, the pixels `dark` lists (column, row) black. */
function frameOf(side, level, dark = []) {
  const data = new Uint8ClampedArray(side * side * 4).fill(level);
  for (const [column, row] of dark) data.fill(0, (row * side + column) * 4, (row * side + column) * 4 + 3);
  return { data, width: side, height: side };
}

test('a lit frame has no specks', () => {
  assert.equal(darkSpecks(frameOf(16, 120), 3), 0);
});

test('a black pixel among lit ones is a speck', () => {
  assert.equal(darkSpecks(frameOf(16, 120, [[8, 8]]), 3), 1);
});

test('a dark place is no speck: it is dark all round', () => {
  assert.equal(darkSpecks(frameOf(16, 6), 3), 0);
});

test('a speck four pixels wide is found by a ring past its width, and missed by one inside it', () => {
  const block = [];
  for (let row = 10; row < 14; row++) {
    for (let column = 10; column < 14; column++) block.push([column, row]);
  }
  const frame = frameOf(32, 120, block);
  assert.equal(darkSpecks(frame, reachFor(0.25)), 16);
  assert.ok(darkSpecks(frame, 1) < 16);
});

test('a speck above the row read from is left out', () => {
  const frame = frameOf(32, 120, [[8, 6], [8, 20]]);
  assert.equal(darkSpecks(frame, 3), 2);
  assert.equal(darkSpecks(frame, 3, 16), 1);
});

test('a ring is read further the smaller the scene\'s share', () => {
  assert.equal(reachFor(1), 3);
  assert.equal(reachFor(0.5), 4);
  assert.equal(reachFor(0.25), 6);
});
