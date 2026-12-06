// The marks' footprint (`page/markFootprint.ts`): the discs' union and the changed spots in it and out of it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coverByLevel, footprintOf, onDiscs, unionArea } from '../page/markFootprint.ts';

test('one disc\'s area is a circle\'s', () => {
  const area = unionArea([{ east: 0, south: 0, radius: 2 }]);
  assert.ok(Math.abs(area - Math.PI * 4) < 0.05, `read ${area}`);
});

test('overlapping discs are counted once', () => {
  const one = { east: 0, south: 0, radius: 1 };
  assert.ok(Math.abs(unionArea([one, one]) - unionArea([one])) < 1e-9);
  const apart = unionArea([one, { east: 10, south: 0, radius: 1 }]);
  assert.ok(Math.abs(apart - 2 * Math.PI) < 0.05, `read ${apart}`);
});

test('no discs have no area', () => {
  assert.equal(unionArea([]), 0);
});

test('a spot on a disc\'s rim is on it within the margin alone', () => {
  const discs = [{ east: 0, south: 0, radius: 1 }];
  assert.equal(onDiscs({ east: 1.2, south: 0 }, discs), false);
  assert.equal(onDiscs({ east: 1.2, south: 0 }, discs, 0.3), true);
});

test('spots shifted off the discs read outside', () => {
  const discs = [{ east: 0, south: 0, radius: 1 }, { east: 3, south: 0, radius: 1 }];
  const spots = [];
  for (const disc of discs) {
    for (let angle = 0; angle < 360; angle += 10) {
      const radians = angle * Math.PI / 180;
      spots.push({ east: disc.east + 0.5 * Math.cos(radians), south: disc.south + 0.5 * Math.sin(radians) });
    }
  }
  assert.equal(footprintOf(spots, discs, 0).outside, 0);
  const shifted = spots.map((spot) => ({ east: spot.east + 2, south: spot.south + 3 }));
  assert.equal(footprintOf(shifted, discs, 0).inside, 0);
});

test('no spots read neither inside nor outside', () => {
  const read = footprintOf([], [{ east: 0, south: 0, radius: 1 }], 0);
  assert.equal(read.inside, 0);
  assert.equal(read.outside, 0);
});

test('a mark laid on its level alone covers none of the ground off it', () => {
  const cell = 0.25;
  const cells = [];
  const spots = [];
  for (let east = -2 + cell / 2; east < 2; east += cell) {
    const off = east > 0;
    cells.push({ east, south: cell / 2, off });
    if (!off) spots.push({ east: east + 0.01, south: cell / 2 + 0.01 });
  }
  const cover = coverByLevel(spots, cells, cell);
  assert.equal(cover.on, 1);
  assert.equal(cover.off, 0);
  assert.equal(cover.onCells, 8);
  assert.equal(cover.offCells, 8);
  const whole = coverByLevel([...spots, ...cells.filter((square) => square.off)], cells, cell);
  assert.equal(whole.off, 1);
});
