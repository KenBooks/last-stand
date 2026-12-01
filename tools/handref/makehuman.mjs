// MakeHuman's base mesh and default rig (CC0), read for the hand reference: the mesh's vertices and body quads
// (`3dobjs/base.obj`), its skeleton at rest (`rigs/default.mhskel`) and its skin weights (`rigs/default_weights.mhw`).
// The folder is MakeHuman's own data, as sdf-harness fetches it (`out/untrusted/makehuman`); only parsed, never run.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cross, norm, scale, sub } from './vec.mjs';

/**
 * @typedef {object} Rig MakeHuman's skeleton at rest, every map by bone name in the file's order.
 * @property {Map<string, number[]>} head each bone's head
 * @property {Map<string, number[]>} tail each bone's tail
 * @property {Map<string, number[]>} normal its plane of flexion's normal (`rotation_plane`), at length 1
 * @property {Map<string, string | null>} parent its parent bone
 */

/**
 * The base mesh's vertices (m: the file's decimetres, flat x, y, z) and its body's faces as quads (a triangle's last
 * corner repeated), from the OBJ's text.
 * @param {string} text
 * @returns {{ positions: Float64Array, quads: number[][] }}
 */
export function readMesh(text) {
  const positions = [];
  const quads = [];
  let group = '';
  for (const line of text.split(/\r?\n/)) {
    if (line.startsWith('v ')) {
      const numbers = line.trim().split(/\s+/).slice(1, 4);
      positions.push(...numbers.map((number) => Number(number) / 10));
    } else if (line.startsWith('g ')) {
      group = line.slice(2).trim();
    } else if (line.startsWith('f ') && group === 'body') {
      const corners = line.trim().split(/\s+/).slice(1).map((corner) => Number(corner.split('/')[0]) - 1);
      if (corners.length === 3) corners.push(corners[2]);
      quads.push(corners);
    }
  }
  return { positions: Float64Array.from(positions), quads };
}

/** Vertex `index`'s place in a flat positions array. */
export function vertex(positions, index) {
  return [positions[index * 3], positions[index * 3 + 1], positions[index * 3 + 2]];
}

/** The mean of the vertices `ids`. */
function meanOf(positions, ids) {
  const sum = [0, 0, 0];
  for (const id of ids) {
    for (let axis = 0; axis < 3; axis++) sum[axis] += positions[id * 3 + axis];
  }
  return scale(sum, 1 / ids.length);
}

/**
 * The skeleton's joints, each the mean of its vertices, and every bone's plane of flexion, from the `.mhskel` JSON.
 * @param {{ joints: Record<string, number[]>, bones: Record<string, any>, planes: Record<string, string[]> }} data
 * @param {Float64Array} positions
 * @returns {Rig}
 */
export function readRig(data, positions) {
  const joint = new Map(Object.entries(data.joints).map(([name, ids]) => [name, meanOf(positions, ids)]));
  const rig = { head: new Map(), tail: new Map(), normal: new Map(), parent: new Map() };
  for (const [name, bone] of Object.entries(data.bones)) {
    rig.head.set(name, joint.get(bone.head));
    rig.tail.set(name, joint.get(bone.tail));
    rig.parent.set(name, bone.parent);
    const [a, b, c] = data.planes[bone.rotation_plane].map((name) => joint.get(name));
    const normal = cross(sub(b, a), sub(c, b));
    rig.normal.set(name, scale(normal, 1 / (norm(normal) || 1)));
  }
  return rig;
}

/** The bones whose parent is `name`, in the rig's order. */
export function childrenOf(rig, name) {
  return [...rig.parent].filter(([, parent]) => parent === name).map(([child]) => child);
}

/** `root` and every bone under it, each after its parent. */
export function under(rig, root) {
  const order = [root];
  for (let at = 0; at < order.length; at++) order.push(...childrenOf(rig, order[at]));
  return order;
}

/**
 * MakeHuman's files from its folder: the mesh, the rig at rest and the skin weights (bone name to [vertex, weight]).
 * @param {string} folder
 */
export function loadMakeHuman(folder) {
  const read = (path) => readFileSync(join(folder, path), 'utf8');
  const { positions, quads } = readMesh(read('3dobjs/base.obj'));
  const rig = readRig(JSON.parse(read('rigs/default.mhskel')), positions);
  /** @type {Record<string, [number, number][]>} */
  const weights = JSON.parse(read('rigs/default_weights.mhw')).weights;
  return { positions, quads, rig, weights };
}
