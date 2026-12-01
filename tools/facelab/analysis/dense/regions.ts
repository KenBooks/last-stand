// Facelab's dense maps: the face's regions on the face model's mesh, from its landmarks (forehead, temples, brow, under
// the eyes, cheekbones, nose, cheeks, mouth, chin, jaw), as masks over its vertices.

import type { Mesh } from './nearest';

/** A region's name and its vertices (a mask, 1 inside). */
export type Regions = Map<string, Uint8Array>;

/** the landmarks' coordinate `axis` (0 x, 1 y, 2 z) */
function coordinates(mesh: Mesh, landmarks: Int32Array, ids: number[], axis: number): number[] {
  return ids.map((id) => mesh[landmarks[id] * 3 + axis]);
}

/** the numbers from `start` up to `stop` (not included) */
function ids(start: number, stop: number): number[] {
  return Array.from({ length: stop - start }, (_, k) => start + k);
}

const meanOf = (values: number[]): number => values.reduce((sum, v) => sum + v, 0) / values.length;
const widest = (values: number[]): number => Math.max(...values.map(Math.abs));

/** The face's regions on a face model's mesh (as dense.py drew them until #975). */
export function regions(mesh: Mesh, landmarks: Int32Array): Regions {
  const y = (list: number[]) => coordinates(mesh, landmarks, list, 1);
  const x = (list: number[]) => coordinates(mesh, landmarks, list, 0);
  const browY = meanOf(y(ids(17, 27)));
  const eyeY = meanOf(y(ids(36, 48)));
  const noseBase = y([33])[0];
  const mouthY = meanOf(y(ids(48, 68)));
  const lowerLip = y([57])[0];
  const bridge = y([27])[0];
  const eyeX = widest(x(ids(36, 48)));
  const mouthX = widest(x([48, 54]));
  const noseX = widest(x(ids(31, 36)));
  const earZ = meanOf(coordinates(mesh, landmarks, [0, 16], 2));
  const tests: [string, (px: number, py: number, pz: number) => boolean][] = [
    ['forehead', (ax, py, pz) => py > browY + 12 && ax < eyeX && pz > earZ + 10],
    ['temples', (ax, py, pz) => py > eyeY && ax >= eyeX && pz > earZ],
    ['brow', (ax, py, pz) => py > eyeY + 6 && py <= browY + 12 && ax < eyeX && pz > earZ + 10],
    ['under the eyes', (ax, py, pz) =>
      py < eyeY - 5 && py > noseBase + 8 && ax > noseX + 3 && ax < eyeX && pz > earZ + 10],
    ['cheekbones', (ax, py) => py < eyeY && py > noseBase && ax >= eyeX - 6],
    ['nose', (ax, py) => py < bridge && py > noseBase - 2 && ax < noseX + 2],
    ['cheeks', (ax, py) => py <= noseBase + 8 && py > mouthY - 10 && ax > mouthX && ax < eyeX + 8],
    ['mouth', (ax, py) => py <= noseBase - 2 && py > lowerLip - 3 && ax <= mouthX + 2],
    ['chin', (ax, py) => py <= lowerLip - 3 && ax < mouthX],
    ['jaw', (ax, py) => py < mouthY - 10 && ax >= mouthX],
  ];
  const count = mesh.length / 3;
  const out: Regions = new Map();
  for (const [name, inside] of tests) {
    const mask = new Uint8Array(count);
    for (let k = 0; k < count; k++) {
      mask[k] = inside(Math.abs(mesh[k * 3]), mesh[k * 3 + 1], mesh[k * 3 + 2]) ? 1 : 0;
    }
    out.set(name, mask);
  }
  return out;
}
