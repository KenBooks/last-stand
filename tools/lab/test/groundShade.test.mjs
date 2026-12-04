// The shade shapes cast on level ground, weighed on a grid (page/groundShade.ts): where a point's shadow falls, and
// the cells a triangle's and a disc's shadow put in shade.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  emptyLike, fallen, gridOver, shadeEllipse, shadeTriangle, shadedCells, shadedInBoth,
} from '../page/groundShade.ts';

/** the sun straight overhead, and 45 degrees off it toward +x */
const OVERHEAD = [0, 1, 0];
const SLANTED = [1, 1, 0];

/** A grid of 100 cells a side over the square from 0, 0 to 10, 10: a cell a tenth of a metre. */
const tenMetres = () => gridOver([[0, 0], [10, 10]], 100);

/** The ground a count of a tenth-of-a-metre cells covers, in square metres. */
const squareMetres = (cells) => cells / 100;

/** Whether a count of cells covers `area` square metres, to within the cells a slanted edge runs through. */
const covers = (cells, area) => Math.abs(squareMetres(cells) - area) < 0.3;

test('a point\'s shadow falls straight under it at noon, and its height away under a sun at 45 degrees', () => {
  assert.deepEqual(fallen([3, 5, 2], OVERHEAD), [3, 2]);
  assert.deepEqual(fallen([3, 5, 2], SLANTED), [-2, 2]);
});

test('a grid holds every point it was made over', () => {
  const grid = gridOver([[-2, 1], [6, 3], [0, -1]], 16);
  assert.equal(grid.x, -2);
  assert.equal(grid.z, -1);
  assert.equal(grid.cell, 0.5);
  assert.equal(grid.shaded.length, 256);
});

test('a triangle shades its own area, wound either way', () => {
  const one = tenMetres();
  shadeTriangle(one, [1, 1], [5, 1], [1, 7]);
  assert.ok(covers(shadedCells(one), 12));
  const other = tenMetres();
  shadeTriangle(other, [1, 1], [1, 7], [5, 1]);
  assert.equal(shadedCells(other), shadedCells(one));
});

test('a level sheet\'s shadow is its own shape wherever the sun stands', () => {
  const corners = [[2, 4, 2], [5, 4, 2], [2, 4, 6]];
  const noon = gridOver([[-5, 0], [10, 15]], 150);
  const late = emptyLike(noon);
  shadeTriangle(noon, ...corners.map((corner) => fallen(corner, OVERHEAD)));
  shadeTriangle(late, ...corners.map((corner) => fallen(corner, SLANTED)));
  assert.ok(covers(shadedCells(noon), 6));
  assert.ok(covers(shadedCells(late), 6));
  assert.equal(shadedInBoth(noon, late), 0);
});

test('a disc shades a disc\'s area, and half of it leaning 60 degrees to the sun', () => {
  const flat = tenMetres();
  shadeEllipse(flat, [5, 5], [3, 0], [0, 3]);
  assert.ok(covers(shadedCells(flat), Math.PI * 9));
  const leaning = tenMetres();
  shadeEllipse(leaning, [5, 5], [1.5, 0], [0, 3]);
  assert.ok(covers(shadedCells(leaning), Math.PI * 4.5));
});

test('a disc seen edge on by the sun shades nothing', () => {
  const grid = tenMetres();
  shadeEllipse(grid, [5, 5], [2, 0], [0, 0]);
  shadeEllipse(grid, [5, 5], [2, 1], [4, 2]);
  assert.equal(shadedCells(grid), 0);
});

test('shadows lying over each other are counted once, and what two grids share is theirs in both', () => {
  const one = tenMetres();
  shadeTriangle(one, [0, 0], [4, 0], [0, 4]);
  const once = shadedCells(one);
  shadeTriangle(one, [0, 0], [4, 0], [0, 4]);
  assert.ok(covers(once, 8));
  assert.equal(shadedCells(one), once);
  const other = emptyLike(one);
  shadeTriangle(other, [0, 0], [2, 0], [0, 2]);
  assert.ok(covers(shadedInBoth(one, other), 2));
  assert.equal(shadedInBoth(one, other), shadedCells(other));
});

test('a shape reaching past the grid shades the cells inside it alone', () => {
  const grid = tenMetres();
  shadeTriangle(grid, [-20, -20], [40, -20], [-20, 40]);
  assert.equal(shadedCells(grid), 100 * 100);
});
