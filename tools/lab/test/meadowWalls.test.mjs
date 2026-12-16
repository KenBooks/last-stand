// A wall may be skipped for a block only if every tile would survive that wall's eight-corner test.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MeadowWalls } from '../../../src/world/meadowWalls.ts';

function box(x, z, side) {
  return { min: { x, y: -0.1, z }, max: { x: x + side, y: 1.5, z: z + side } };
}

const cottage = { x: 0, z: 0, turn: 0, halfW: 2, halfD: 2, high: 4 };

test('an eye inside a wall sees out, even after hiding the same tile from outside', () => {
  const walls = new MeadowWalls();
  const tile = box(-0.5, 5, 1);
  walls.set([cottage]);
  for (const [z, held, hidden] of [[-5, false, true], [0, false, false], [0, true, true], [-2.4, false, false]]) {
    const eye = { x: 0, y: 2, z };
    walls.from(eye, held);
    walls.block(tile, eye);
    assert.equal(walls.hiddenBehind(tile, eye), hidden);
  }
  const eye = { x: 0, y: 2, z: -5 };
  walls.from(eye, false);
  const partlyVisible = box(0, 5, 8);
  assert.equal(walls.block(partlyVisible, eye), true);
  assert.equal(walls.hiddenBehind(partlyVisible, eye), false, 'one corner can see past the wall');
  assert.equal(walls.block(box(0, -10, 1), eye), false, 'the wall is behind the eye');
  assert.equal(walls.hiddenBehind(box(0, -10, 1), eye), false);
  walls.set([]);
  walls.from(eye, false);
  assert.equal(walls.block(tile, eye), false);
});

test('a block narrows the walls without changing which tiles are hidden', () => {
  let seed = 2184;
  const roll = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2 ** 32;
  const position = () => roll() * 70 - 35;
  const list = Array.from({ length: 12 }, () => ({
    x: position(), z: position(), turn: roll() * Math.PI, halfW: 1 + roll() * 4, halfD: 1 + roll() * 5,
    high: 1 + roll() * 5,
  }));
  const all = new MeadowWalls(), narrowed = new MeadowWalls();
  all.set(list);
  narrowed.set(list);
  let hidden = 0, empty = 0;
  for (let i = 0; i < 2000; i++) {
    const eye = { x: position(), y: 0.6 + roll() * 9, z: position() };
    all.from(eye, false);
    // The reference block includes every wall and the eye. Every wall is tested against each tile.
    all.block(box(-100, -100, 200), eye);
    narrowed.from(eye, false);
    const w = 0.25 + roll() * 4, overhang = 1.5;
    const x = i % 20 ? position() : eye.x - 2 * w, z = i % 20 ? position() : eye.z - 2 * w;
    if (!narrowed.block(box(x - overhang, z - overhang, 4 * w + 2 * overhang), eye)) empty++;
    for (let j = 0; j < 16; j++) {
      const tile = box(x + (j % 4) * w - overhang, z + Math.floor(j / 4) * w - overhang, w + 2 * overhang);
      const expected = all.hiddenBehind(tile, eye);
      if (expected) hidden++;
      assert.equal(narrowed.hiddenBehind(tile, eye), expected, `block ${i}, tile ${j}`);
    }
  }
  assert.ok(hidden > 100 && hidden < 31_900 && empty > 0, 'covered, visible and wholly unobstructed tiles');
});
