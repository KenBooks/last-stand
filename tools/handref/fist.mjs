// A real hand's fist: MakeHuman's right hand closed by its own rig and weights. The joints' angles are a fist's as
// measured on people (FIST), each turned about its bone's own plane of flexion (MakeHuman's `rotation_plane`), the
// skin blended linearly by the bones' weights.
import { readFileSync } from 'node:fs';
import { childrenOf, loadMakeHuman, under, vertex } from './makehuman.mjs';
import { add, cross, dot, identity, matMul, norm, scale, sub, times, turn, unit } from './vec.mjs';

/** A fist's joints in degrees of flexion, as a closed fist is measured on people (a tight fist's
 *  metacarpophalangeal joints near 90, the middle joints 100 to 110, the last 60 to 80; the ring's and little
 *  finger's metacarpals bent in a little at their base, cupping the palm). Thumb: its metacarpal across the palm, its
 *  two joints bent over the index and middle fingers' middle segments (by `--fit-thumb`: hand-tuned, it ran down the
 *  index's side instead of across the fingers). */
export const FIST = {
  'finger2-1.R': 88, 'finger2-2.R': 100, 'finger2-3.R': 65,
  'finger3-1.R': 90, 'finger3-2.R': 102, 'finger3-3.R': 65,
  'finger4-1.R': 92, 'finger4-2.R': 104, 'finger4-3.R': 65,
  'finger5-1.R': 94, 'finger5-2.R': 104, 'finger5-3.R': 65,
  'metacarpal3.R': 6, 'metacarpal4.R': 12,
  'finger1-1.R': 30, 'finger1-2.R': 50, 'finger1-3.R': 50, 'thumb-swing': 40,
};
/** the thumb's metacarpal turned about its own length too, its pad towards the fingers (opposition) */
export const THUMB_TWIST = -40;
/** the angle name of the thumb's base swung across the palm (degrees, about the hand's length) */
export const THUMB_SWING = 'thumb-swing';
/** the hand's bones: the wrist and all under it */
export const HAND_ROOT = 'wrist.R';
/** the mesh kept round the wrist: its forearm this far back from the wrist's joint (m) */
const FOREARM_KEPT = 0.04;
/** and no farther from the wrist than this (m) */
const HAND_REACH = 0.25;

/**
 * @typedef {{ rot: number[][], move: number[] }} Transform a bone's world transform: `rot @ rest + move`
 * @typedef {Map<string, Transform>} World each posed bone's transform
 * @typedef {object} Model a hand to picture or write
 * @property {Float64Array} positions its vertices, flat
 * @property {number[][]} tris its triangles
 * @property {number[][]} frame its axes as rows: across from the index knuckle to the little finger's, up from the
 *   wrist to the middle knuckle, out of its back
 * @property {number} breadth its knuckles' breadth, which sizes it
 * @property {Record<string, number[]> | null} joints the wrist and knuckles that set its frame
 */

/** Which way about a bone's plane normal bends it towards the palm: the way its finger already curls at rest. */
export function curlSign(rig, bone) {
  const chain = [bone];
  for (let children = childrenOf(rig, bone); children.length; children = childrenOf(rig, chain.at(-1))) {
    chain.push(children[0]);
  }
  const tip = sub(rig.tail.get(chain.at(-1)), rig.head.get(bone));
  const length = sub(rig.tail.get(bone), rig.head.get(bone));
  return dot(cross(length, tip), rig.normal.get(bone)) >= 0 ? 1 : -1;
}

/** The thumb's base turn: its bend, its twist about its own length, then its swing across the palm. */
function thumbBase(rig, bend, twist, swing) {
  const bone = 'finger1-1.R';
  const twisted = matMul(bend, turn(sub(rig.tail.get(bone), rig.head.get(bone)), twist));
  const handLength = sub(rig.head.get('finger3-1.R'), rig.head.get(HAND_ROOT));
  return matMul(turn(handLength, swing), twisted);
}

/**
 * Each hand bone's world transform with `angles` applied down the chain (`only` these bones, their parents' left at
 * rest).
 * @param {import('./makehuman.mjs').Rig} rig
 * @param {Record<string, number>} angles
 * @param {number} twist
 * @param {string[] | null} only
 * @returns {World}
 */
export function pose(rig, angles, twist, only = null) {
  /** @type {World} */
  const world = new Map();
  const sign = curlSign(rig, 'finger3-1.R');
  for (const name of only ?? under(rig, HAND_ROOT)) {
    let local = turn(rig.normal.get(name), sign * (angles[name] ?? 0));
    if (name === 'finger1-1.R') local = thumbBase(rig, local, twist, angles[THUMB_SWING] ?? 0);
    const pivot = rig.head.get(name);
    const parent = world.get(rig.parent.get(name)) ?? { rot: identity(), move: [0, 0, 0] };
    const rot = matMul(parent.rot, local);
    const move = add(times(parent.rot, sub(pivot, times(local, pivot))), parent.move);
    world.set(name, { rot, move });
  }
  return world;
}

/** A rest-pose point moved with `bone`. */
export function placed(world, bone, point) {
  const { rot, move } = world.get(bone);
  return add(times(rot, point), move);
}

/**
 * The vertices blended by their bones' transforms (linear, by the weights of the hand's bones; a vertex partly on
 * the forearm keeps that share where it was).
 * @param {Float64Array} positions
 * @param {Record<string, [number, number][]>} weights
 * @param {World} world
 */
export function skin(positions, weights, world) {
  const out = Float64Array.from(positions);
  const total = new Float64Array(positions.length / 3);
  const moved = new Float64Array(positions.length);
  for (const [name, { rot, move }] of world) {
    for (const [index, weight] of weights[name] ?? []) {
      const at = add(times(rot, vertex(positions, index)), move);
      for (let axis = 0; axis < 3; axis++) moved[index * 3 + axis] += weight * at[axis];
      total[index] += weight;
    }
  }
  for (let index = 0; index < total.length; index++) {
    if (total[index] <= 0) continue;
    const kept = 1 - Math.min(total[index], 1);
    for (let axis = 0; axis < 3; axis++) {
      out[index * 3 + axis] = moved[index * 3 + axis] + kept * positions[index * 3 + axis];
    }
  }
  return out;
}

/** The faces of the hand and the forearm's end: every corner past a plane across the forearm near the wrist. */
export function handFaces(rig, positions, quads) {
  const wrist = rig.head.get(HAND_ROOT);
  const along = unit(sub(rig.tail.get('finger3-1.R'), wrist));
  const keep = (index) => {
    const offset = sub(vertex(positions, index), wrist);
    return dot(offset, along) > -FOREARM_KEPT && norm(offset) < HAND_REACH;
  };
  return quads.filter((quad) => quad.every(keep));
}

/** A hand's axes (rows: across, up, back) and knuckle breadth from where its wrist and knuckles are. */
export function frameOf(wrist, index, middle, little) {
  const across = sub(little, index);
  const up = unit(sub(middle, wrist));
  const back = unit(cross(across, sub(middle, wrist)));
  return { frame: [cross(up, back), up, back], breadth: norm(across) };
}

/** The quads split into triangles (all their first halves, then all their second), the degenerate ones left out. */
function trianglesOf(quads) {
  const tris = [...quads.map((q) => [q[0], q[1], q[2]]), ...quads.map((q) => [q[0], q[2], q[3]])];
  return tris.filter(([a, b, c]) => a !== b && b !== c && a !== c);
}

/** The knuckles by name, the index's, middle's and little finger's first joints. */
function knucklesOf(rig) {
  return {
    index: rig.head.get('finger2-1.R'),
    middle: rig.head.get('finger3-1.R'),
    little: rig.head.get('finger5-1.R'),
  };
}

/**
 * MakeHuman's right hand, closed in its fist (`FIST` with `angles` over it) or open, its axes as they were at rest.
 * @param {string} folder MakeHuman's folder
 * @param {boolean} closed
 * @param {Record<string, number>} angles
 * @param {number} twist
 * @returns {Model}
 */
export function reference(folder, closed, angles = {}, twist = THUMB_TWIST) {
  const { positions, quads, rig, weights } = loadMakeHuman(folder);
  const faces = handFaces(rig, positions, quads);
  const world = pose(rig, closed ? { ...FIST, ...angles } : {}, closed ? twist : 0);
  const knuckle = knucklesOf(rig);
  const { frame, breadth } = frameOf(rig.head.get(HAND_ROOT), knuckle.index, knuckle.middle, knuckle.little);
  const joints = { wrist: rig.head.get(HAND_ROOT), ...knuckle };
  return { positions: skin(positions, weights, world), tris: trianglesOf(faces), frame, breadth, joints };
}

/**
 * The game's hand as `ourHand.ts` wrote it.
 * @param {string} path
 * @returns {Model}
 */
export function ours(path) {
  const data = JSON.parse(readFileSync(path, 'utf8'));
  const { wrist, index, middle, little } = data.joints;
  const { frame, breadth } = frameOf(wrist, index, middle, little);
  const tris = [];
  for (let at = 0; at < data.index.length; at += 3) tris.push(data.index.slice(at, at + 3));
  return { positions: Float64Array.from(data.positions), tris, frame, breadth, joints: null };
}

/** The thumb in a fist (the reference photographs' palm and thumb views): its last segment lies across the index
 *  and middle fingers' middle segments, this far out on their outer face (m, away from the palm's back). */
const THUMB_OVER = 0.016;
const THUMB = ['finger1-1.R', 'finger1-2.R', 'finger1-3.R'];

/** `from` to `to` by `step`, both ends kept (Python's `range(from, to + 1, step)`). */
function steps(from, to, step) {
  const count = Math.floor((to - from) / step) + 1;
  return Array.from({ length: count }, (_, i) => from + i * step);
}
/** the angles searched for the thumb (degrees): its base's bend, swing across the palm and turn, its two joints'
 *  bends, searched in this order */
export const THUMB_SEARCH = {
  'finger1-1.R': steps(-40, 60, 10),
  [THUMB_SWING]: steps(-60, 90, 10),
  twist: steps(-120, 0, 20),
  'finger1-2.R': steps(0, 70, 10),
  'finger1-3.R': steps(0, 70, 10),
};

/** A bone's middle, posed. */
function middleOf(rig, world, bone) {
  return placed(world, bone, scale(add(rig.head.get(bone), rig.tail.get(bone)), 0.5));
}

/**
 * How far the posed thumb's last segment is from lying across the index and middle fingers' middle segments (m: its
 * two ends' distances from where they belong, and its way off the hand's across in the same unit).
 */
export function thumbMiss(rig, world, frame) {
  const outward = scale(frame[2], -THUMB_OVER);
  const startTarget = add(middleOf(rig, world, 'finger2-2.R'), outward);
  const endTarget = add(middleOf(rig, world, 'finger3-2.R'), outward);
  const start = placed(world, 'finger1-3.R', rig.head.get('finger1-3.R'));
  const end = placed(world, 'finger1-3.R', rig.tail.get('finger1-3.R'));
  const way = scale(sub(end, start), 1 / (norm(sub(end, start)) || 1));
  const targetWay = unit(sub(endTarget, startTarget));
  const offWay = 1 - Math.abs(dot(way, targetWay));
  return norm(sub(start, startTarget)) + norm(sub(end, endTarget)) + 0.02 * offWay;
}

/** Every combination of the search's values, the last name's changing fastest. */
function* combinations(search) {
  const names = Object.keys(search);
  const at = names.map(() => 0);
  while (true) {
    yield Object.fromEntries(names.map((name, i) => [name, search[name][at[i]]]));
    let digit = names.length - 1;
    for (; digit >= 0; digit--) {
      at[digit] += 1;
      if (at[digit] < search[names[digit]].length) break;
      at[digit] = 0;
    }
    if (digit < 0) return;
  }
}

/**
 * The thumb's angles, from `THUMB_SEARCH`, that lay it best across the fingers (`thumbMiss`), the fingers closed as
 * `FIST` closes them; the first best found is kept.
 * @param {string} folder MakeHuman's folder
 * @returns {{ angles: Record<string, number>, miss: number }}
 */
export function fitThumb(folder) {
  const { rig } = loadMakeHuman(folder);
  const knuckle = knucklesOf(rig);
  const { frame } = frameOf(rig.head.get(HAND_ROOT), knuckle.index, knuckle.middle, knuckle.little);
  const fingers = pose(rig, FIST, 0);
  let best = { angles: {}, miss: Infinity };
  for (const { twist, ...tried } of combinations(THUMB_SEARCH)) {
    const world = new Map([...fingers, ...pose(rig, tried, twist, THUMB)]);
    const miss = thumbMiss(rig, world, frame);
    if (miss < best.miss) best = { angles: { ...tried, twist }, miss };
  }
  return best;
}
