// Pillow's LANCZOS resize as ported (resample.mjs): its weights, sizes and a few values worked out by hand.
// (Checked whole against Pillow's own output: the key diagrams in docs/screenshots, drawn by the Python tool, hold
// each icon shrunk from 384 to 112 px, and the port's are equal to them in every byte.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coefficients, lanczos, resizeLanczos } from '../resample.mjs';

/** one in the weights' fixed point */
const ONE = 2 ** 22;

/**
 * A grey image from rows of bytes.
 * @param {number[][]} rows
 */
function grey(rows) {
  return { width: rows[0].length, height: rows.length, channels: 1, data: Uint8Array.from(rows.flat()) };
}

test('lanczos is 1 at 0, 0 at the other whole numbers and nothing from 3 on', () => {
  assert.equal(lanczos(0), 1);
  assert.ok(Math.abs(lanczos(1)) < 1e-12);
  assert.ok(Math.abs(lanczos(-2)) < 1e-12);
  assert.equal(lanczos(3), 0);
  assert.equal(lanczos(-3.5), 0);
});

test("each output pixel's weights add up to one, within the rounding of each", () => {
  for (const [inSize, outSize] of [[1254, 1079], [384, 60], [60, 192], [7, 3]]) {
    const { size, bounds, weights } = coefficients(inSize, outSize);
    for (let out = 0; out < outSize; out++) {
      const count = bounds[out * 2 + 1];
      let sum = 0;
      for (let x = 0; x < count; x++) {
        sum += weights[out * size + x];
      }
      assert.ok(Math.abs(sum - ONE) <= count, `${inSize} to ${outSize}, pixel ${out}: ${sum}`);
    }
  }
});

test('an image at its own size comes back as a copy', () => {
  const image = grey([[1, 2], [3, 4]]);
  const copy = resizeLanczos(image, 2, 2);
  assert.deepEqual(copy.data, image.data);
  assert.notEqual(copy.data, image.data);
});

test('a flat image stays flat, whatever the sizes', () => {
  const flat = grey(Array.from({ length: 9 }, () => Array(13).fill(77)));
  for (const [width, height] of [[4, 3], [26, 5], [1, 1]]) {
    const resized = resizeLanczos(flat, width, height);
    assert.equal(resized.width, width);
    assert.equal(resized.height, height);
    assert.ok(resized.data.every((value) => value === 77));
  }
});

test('two pixels into one is their mean, rounded half up as the fixed point rounds it', () => {
  assert.deepEqual([...resizeLanczos(grey([[0, 255]]), 1, 1).data], [128]);
  assert.deepEqual([...resizeLanczos(grey([[10, 20]]), 1, 1).data], [15]);
});

test('an edge enlarged rings past its levels, clamped to bytes', () => {
  const edge = grey([[0, 0, 0, 255, 255, 255]]);
  const enlarged = resizeLanczos(edge, 12, 1).data;
  assert.equal(enlarged[0], 0);
  assert.equal(enlarged[11], 255);
  assert.ok([...enlarged].some((value, index) => index > 6 && value === 255));
});

test('rows are resized before columns, each channel apart', () => {
  const rgb = { width: 2, height: 2, channels: 3, data: Uint8Array.from([255, 0, 0, 0, 255, 0, 0, 0, 255, 0, 0, 0]) };
  const shrunk = resizeLanczos(rgb, 1, 1);
  assert.deepEqual([...shrunk.data], [64, 64, 64]);
});
