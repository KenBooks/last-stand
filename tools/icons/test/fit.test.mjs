// An icon's fit in the round touch buttons (fit.mjs) and the padding that makes an original fit (export.mjs), on
// made-up pictures: a dot in the middle fits, a square lit to its corners (the canary) doesn't, and padded it does.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fitLine, measure, problems } from '../fit.mjs';
import { fitScale, padded, squared } from '../export.mjs';

/** the made-up pictures' side */
const SIDE = 100;

/**
 * An RGB picture `side` px square, each pixel's grey given by `lightAt(column, row)`.
 * @param {(column: number, row: number) => number} lightAt @param {number} [side]
 */
function picture(lightAt, side = SIDE) {
  const data = new Uint8Array(side * side * 3);
  for (let row = 0; row < side; row++) {
    for (let column = 0; column < side; column++) {
      data.fill(lightAt(column, row), (row * side + column) * 3, (row * side + column) * 3 + 3);
    }
  }
  return { width: side, height: side, channels: 3, data };
}

/** A disc of light `radius` px round the middle. */
function disc(radius) {
  const middle = (SIDE - 1) / 2;
  return picture((column, row) => (Math.hypot(column - middle, row - middle) <= radius ? 200 : 0));
}

test('a black picture has no light: nothing cut, its margin half the side', () => {
  assert.deepEqual(measure(picture(() => 0)), { cut: 0, reach: 0, margin: 0.5 });
});

test("the background's faint noise isn't light", () => {
  assert.equal(measure(picture(() => 24)).reach, 0);
});

test('a disc in the middle fits: none of it cut, its reach its radius', () => {
  const fit = measure(disc(30));
  assert.equal(fit.cut, 0);
  assert.ok(fit.reach > 0.55 && fit.reach <= 0.6, `${fit.reach}`);
  assert.ok(Math.abs(fit.margin - 0.2) < 0.011, `${fit.margin}`);
  assert.deepEqual(problems(fit), []);
});

test('canary: a square lit to its corners is cut by the circle and found past both limits', () => {
  const fit = measure(picture(() => 255));
  assert.ok(Math.abs(fit.cut - (1 - Math.PI / 4)) < 0.01, `${fit.cut}`);
  assert.ok(fit.reach > 1.3, `${fit.reach}`);
  assert.equal(fit.margin, 0);
  assert.equal(problems(fit).length, 2);
  assert.match(fitLine(fit), /^cut 21\.\d\d%   99\.5% within 1\.\d\d   margin  0\.0%$/);
});

test('padded, the lit square fits; a picture that fits already is kept as it is', () => {
  const lit = picture(() => 255);
  assert.ok(fitScale(lit) < 0.75, `${fitScale(lit)}`);
  const fit = measure(padded(lit));
  assert.deepEqual(problems(fit), []);
  const fitting = disc(30);
  assert.equal(padded(fitting), fitting);
});

test("a picture is squared about its middle", () => {
  const wide = { width: 5, height: 3, channels: 3, data: new Uint8Array(45).map((_, index) => index) };
  const square = squared(wide);
  assert.equal(square.width, 3);
  assert.deepEqual([...square.data.subarray(0, 3)], [3, 4, 5]);
});
