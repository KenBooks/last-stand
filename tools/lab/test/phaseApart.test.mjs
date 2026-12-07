// A frame against the frame before it with the view's own move taken out (page/phaseApart.ts, `lab upscale
// --phase`): a frame that only moved reads nothing, one whose pixels changed reads where they did.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { meanOf, overFloor, squaresApart, squaresIn, squaresSummed, worstSquares } from '../page/phaseApart.ts';

/** A grey frame from rows of levels, one a pixel. */
function frameOf(rows) {
  const width = rows[0].length;
  const data = new Uint8ClampedArray(width * rows.length * 4);
  rows.forEach((row, at) => {
    row.forEach((level, column) => {
      data.fill(level, (at * width + column) * 4, (at * width + column) * 4 + 3);
      data[(at * width + column) * 4 + 3] = 255;
    });
  });
  return { data, width, height: rows.length };
}

const STILL = frameOf([
  [10, 20, 30, 40],
  [50, 60, 70, 80],
  [90, 100, 110, 120],
  [130, 140, 150, 160],
]);

test('a frame that only moved reads nothing once moved back', () => {
  const moved = frameOf([
    [0, 10, 20, 30],
    [0, 50, 60, 70],
    [0, 90, 100, 110],
    [0, 130, 140, 150],
  ]);
  const squares = squaresApart(STILL, moved, 1, 0, 2);
  assert.equal(squares.length, 4);
  squares.forEach((apart) => assert.ok(apart < 1e-3));
});

test('a block that changed reads in its own square, a lone pixel a ninth of it', () => {
  const grey = (level) => Array.from({ length: 8 }, () => Array(8).fill(level));
  const still = frameOf(grey(100));
  const rows = grey(100);
  for (let row = 4; row < 8; row++) rows[row].fill(190, 4, 8);
  const squares = squaresApart(still, frameOf(rows), 0, 0, 4);
  assert.ok(squares[0] < squares[3] / 10);
  assert.ok(squares[3] > 60 && squares[3] < 90);
  assert.ok(squares[1] < squares[3] / 3 && squares[2] < squares[3] / 3);
  const lone = grey(100);
  lone[2][2] = 190;
  const speck = squaresApart(still, frameOf(lone), 0, 0, 4);
  assert.ok(Math.abs(speck[0] - (9 * 10) / 16) < 0.01);
});

test('a pixel whose place is off the moved frame is left out', () => {
  const squares = squaresApart(STILL, STILL, 4, 0, 2);
  squares.forEach((apart) => assert.equal(apart, 0));
});

test('squares are counted whole, summed over the moves and read over a floor', () => {
  assert.equal(squaresIn(1920, 64), 30);
  const summed = squaresSummed([Float32Array.of(2, 4), Float32Array.of(4, 0)]);
  assert.deepEqual([...summed], [3, 2]);
  assert.deepEqual([...overFloor(summed, Float32Array.of(1, 5))], [2, 0]);
  assert.equal(meanOf(summed), 2.5);
});

test('the worst squares come first, each with its place', () => {
  const worst = worstSquares(Float32Array.of(1, 9, 3, 7), 2, 2);
  assert.deepEqual(worst, [{ column: 1, row: 0, apart: 9 }, { column: 1, row: 1, apart: 7 }]);
});
