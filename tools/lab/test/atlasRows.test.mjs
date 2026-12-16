// Switching a shelf to a streaming picture must not drop its other labels or keep allocating canvases.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AtlasRows } from '../../../src/ui/overlay/atlasRows.ts';

test('a streaming picture flushes pending labels once and keeps batching neighbours on its shelf', (t) => {
  const before = globalThis.document;
  t.after(() => {
    if (before === undefined) delete globalThis.document;
    else globalThis.document = before;
  });
  const contexts = [], sent = [];
  globalThis.document = {
    createElement() {
      return {
        getContext(_kind, options) {
          contexts.push(options.willReadFrequently);
          return { save() {}, setTransform() {}, clearRect() {}, beginPath() {}, rect() {}, clip() {}, restore() {} };
        },
      };
    },
  };
  const rows = new AtlasRows(1024, 2, (_canvas, x, y, w, h, to, shelf) => sent.push([x, y, w, h, to, shelf]));
  const paint = (x, stream = false, y = 64) => {
    const slot = { x, y, w: 62, h: 30 };
    rows.paint(slot, stream);
    rows.painted(slot);
  };
  paint(0);
  paint(64, true);
  assert.deepEqual(sent, [[0, 0, 64, 32, 0, 64]]);
  paint(128);
  rows.send();
  assert.deepEqual(sent[1], [64, 0, 128, 32, 64, 64]);
  paint(64, true);
  paint(256); // widen the shelf
  paint(64, true);
  paint(0, false, 160); // independent text shelf
  rows.send();
  assert.deepEqual(contexts, [true, false, false, true]);
  assert.deepEqual(sent.slice(2), [
    [64, 0, 64, 32, 64, 64], [64, 0, 64, 32, 64, 64], [256, 0, 64, 32, 256, 64], [0, 0, 64, 32, 0, 160],
  ]);
  paint(64, true);
  rows.forget();
  rows.send();
  assert.equal(sent.length, 6);
  paint(0);
  assert.equal(contexts.at(-1), true);
});
