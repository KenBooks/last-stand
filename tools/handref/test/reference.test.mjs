// The hand reference's pure helpers: the rotation, the mesh and rig readers, the rasteriser, the hand file's rounding
// and the command line.  node --test "tools/handref/test/*.test.mjs"
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { THUMB_SEARCH, frameOf, pose, skin } from '../fist.mjs';
import { readMesh, readRig, under } from '../makehuman.mjs';
import { handFile, negativesJoined, rounded } from '../reference.mjs';
import { fill } from '../sheet.mjs';
import { times, turn } from '../vec.mjs';

const close = (actual, expected, within = 1e-12) => {
  actual.forEach((value, i) => assert.ok(Math.abs(value - expected[i]) <= within, `${actual} vs ${expected}`));
};

test('a quarter turn about z takes x to y', () => {
  close(times(turn([0, 0, 2], 90), [1, 0, 0]), [0, 1, 0]);
});

test('rounding to 6 places sends halves to the even neighbour, as numpy does', () => {
  assert.equal(rounded(0.1234565), 0.123456);
  assert.equal(rounded(2.5, 0), 2);
  assert.equal(rounded(3.5, 0), 4);
  assert.equal(rounded(-2.5, 0), -2);
  assert.equal(rounded(-0.0000014), -0.000001);
});

test("the OBJ's vertices come in metres and only the body's faces, triangles padded to quads", () => {
  const text = ['v 10 20 30', 'v 1 2 3', 'v 0 0 0', 'v 5 5 5', 'g body', 'f 1/1 2/2 3/3', 'g helper', 'f 1 2 3 4'];
  const { positions, quads } = readMesh(text.join('\n'));
  close([...positions.slice(0, 3)], [1, 2, 3]);
  assert.deepEqual(quads, [[0, 1, 2, 2]]);
});

/** A two-bone finger along y on a wrist at the origin, bending about x. */
function finger() {
  const positions = Float64Array.from([0, 0, 0, 0, 1, 0, 0, 2, 0, 0, 0, 1]);
  const data = {
    joints: { root: [0], mid: [1], tip: [2], side: [3] },
    planes: { flex: ['root', 'mid', 'side'] },
    bones: {
      'wrist.R': { head: 'root', tail: 'mid', parent: null, rotation_plane: 'flex' },
      'finger3-1.R': { head: 'mid', tail: 'tip', parent: 'wrist.R', rotation_plane: 'flex' },
    },
  };
  return { positions, rig: readRig(data, positions) };
}

test('bones come after their parents', () => {
  assert.deepEqual(under(finger().rig, 'wrist.R'), ['wrist.R', 'finger3-1.R']);
});

test('a bent bone carries its weighted vertices about its head, a half weight keeps half where it was', () => {
  const { positions, rig } = finger();
  const world = pose(rig, { 'finger3-1.R': 90 }, 0);
  const tipMoved = skin(positions, { 'finger3-1.R': [[2, 1]] }, world);
  assert.ok(Math.abs(Math.hypot(tipMoved[6], tipMoved[7] - 1, tipMoved[8]) - 1) < 1e-12, 'stays a bone away');
  assert.ok(Math.abs(tipMoved[7] - 1) < 1e-12, 'turned a right angle');
  const half = skin(positions, { 'finger3-1.R': [[2, 0.5]] }, world);
  close([half[6], half[7], half[8]], [tipMoved[6] / 2, (tipMoved[7] + 2) / 2, tipMoved[8] / 2]);
});

test("a hand's frame: across, up, out of its back", () => {
  const { frame, breadth } = frameOf([0, 0, 0], [-1, 2, 0], [0, 2, 0], [1, 2, 0]);
  close(frame[1], [0, 1, 0]);
  close(frame[2], [0, 0, 1]);
  close(frame[0], [1, 0, 0]);
  assert.equal(breadth, 2);
});

test('the rasteriser keeps the nearer triangle and only fills inside', () => {
  const size = 4;
  const buffers = { depth: new Float64Array(size * size).fill(-Infinity), shade: new Float64Array(size * size), size };
  const square = [[0, 0], [4, 0], [0, 4]];
  fill(buffers, square.map(([x, y]) => [x, y, 5]), 0.3);
  fill(buffers, square.map(([x, y]) => [x, y, 1]), 0.9);
  fill(buffers, square.map(([x, y]) => [x, y, 9]), 0.1);
  assert.equal(buffers.shade[0], 0.9);
  assert.equal(buffers.depth[size * size - 1], -Infinity);
});

test("the hand file keeps only the triangles' vertices, renumbered in order", () => {
  const model = {
    positions: Float64Array.from([9, 9, 9, 1, 2, 3, 4, 5, 6, 7, 8, 9.0000004]),
    tris: [[3, 1, 2]],
    joints: { wrist: [0.1234567, 0, 0] },
  };
  assert.deepEqual(handFile(model), {
    positions: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    index: [2, 0, 1],
    joints: { wrist: [0.123457, 0, 0] },
  });
});

test("the thumb's search covers every combination", () => {
  const count = Object.values(THUMB_SEARCH).reduce((product, values) => product * values.length, 1);
  assert.equal(count, 11 * 16 * 7 * 8 * 8);
});

test('a negative number after an option is its value', () => {
  assert.deepEqual(negativesJoined(['--twist', '-60', '--open']), ['--twist=-60', '--open']);
  assert.deepEqual(negativesJoined(['--open', '-1']), ['--open', '-1']);
});
