// The lettering's pixels of a frame and what a frame reads over them alone (page/letterPixels.ts, `lab upscale`):
// the mask is what changes inside the faces' places as they're hidden, and a read is made over the mask only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CHANGED_LEAST, letterMask, maskedApart, maskedDetail, maskedLight, maskedRead, pixelsOf,
} from '../page/letterPixels.ts';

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

/** A mask from rows of text: '#' set, '.' not. */
function maskOf(lines) {
  return Uint8Array.from(lines.join(''), (mark) => (mark === '#' ? 1 : 0));
}

const WHOLE = { left: 0, top: 0, right: 4, bottom: 2 };

test('the mask is where the frame changes as the faces are hidden, inside their places', () => {
  const shown = frameOf([[10, 200, 10, 200], [10, 10, 10, 10]]);
  const hidden = frameOf([[10, 10, 10, 10], [10, 10, 10, 10]]);
  assert.deepEqual([...letterMask(shown, hidden, [WHOLE])], [0, 1, 0, 1, 0, 0, 0, 0]);
  const left = { left: 0, top: 0, right: 2, bottom: 2 };
  assert.deepEqual([...letterMask(shown, hidden, [left])], [0, 1, 0, 0, 0, 0, 0, 0]);
});

test('a change under the grain of two draws is no lettering', () => {
  const shown = frameOf([[100, 100 + CHANGED_LEAST - 1, 100 + CHANGED_LEAST, 100]]);
  const hidden = frameOf([[100, 100, 100, 100]]);
  const mask = letterMask(shown, hidden, [{ left: 0, top: 0, right: 4, bottom: 1 }]);
  assert.deepEqual([...mask], [0, 0, 1, 0]);
  assert.equal(pixelsOf(mask), 1);
});

test('a place past the frame is cut to it, and one off it marks nothing', () => {
  const shown = frameOf([[0, 255], [255, 0]]);
  const hidden = frameOf([[0, 0], [0, 0]]);
  const past = { left: -5, top: -5, right: 50, bottom: 50 };
  assert.equal(pixelsOf(letterMask(shown, hidden, [past])), 2);
  const off = { left: 2, top: 0, right: 9, bottom: 2 };
  assert.equal(pixelsOf(letterMask(shown, hidden, [off])), 0);
});

test('detail is summed between the mask\'s own pixels alone', () => {
  const frame = frameOf([[0, 100, 0, 100], [0, 0, 0, 0]]);
  assert.ok(Math.abs(maskedDetail(frame, maskOf(['##..', '....'])) - 100) < 1e-6);
  // (the step from a masked pixel to one outside the mask isn't the lettering's)
  assert.equal(maskedDetail(frame, maskOf(['#.#.', '....'])), 0);
  // (across and down: 100 between the top two, 100 from the second down)
  assert.ok(Math.abs(maskedDetail(frame, maskOf(['##..', '.#..'])) - 200) < 1e-6);
});

test('a frame beside itself keeps all its detail and lies nowhere from it', () => {
  const frame = frameOf([[0, 100, 30, 100], [5, 60, 0, 90]]);
  const read = maskedRead(frame, frame, maskOf(['####', '####']));
  assert.equal(read.kept, 1);
  assert.equal(read.apart, 0);
  assert.equal(read.lighter, 0);
});

test('a blurred frame keeps less of the detail, a lighter one reads lighter', () => {
  const whole = frameOf([[0, 200, 0, 200]]);
  const blurred = frameOf([[50, 150, 50, 150]]);
  const mask = maskOf(['####']);
  assert.ok(Math.abs(maskedRead(blurred, whole, mask).kept - 0.5) < 1e-6);
  assert.ok(Math.abs(maskedApart(blurred, whole, mask) - 50) < 1e-6);
  const lighter = frameOf([[10, 210, 10, 210]]);
  assert.ok(Math.abs(maskedRead(lighter, whole, mask).lighter - 10) < 1e-6);
  assert.ok(Math.abs(maskedLight(whole, mask) - 100) < 1e-6);
});

test('a mask of none reads nothing', () => {
  const frame = frameOf([[0, 200]]);
  const none = maskOf(['..']);
  assert.deepEqual(maskedRead(frame, frame, none), { kept: 0, apart: 0, lighter: 0 });
});
