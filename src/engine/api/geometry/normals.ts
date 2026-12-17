// A geometry's normals made from its faces (three's `computeVertexNormals`), and made unit length
// (`normalizeNormals`): smooth where faces share a vertex through the index, flat where they don't.
import { Vec3 } from '../math/index.ts';
import { Attribute } from './attribute.ts';
import type { Geometry } from './geometry.ts';

const scratchFirst = new Vec3();
const scratchSecond = new Vec3();
const scratchThird = new Vec3();
const scratchSecondToThird = new Vec3();
const scratchSecondToFirst = new Vec3();
const scratchNormal = new Vec3();

/** The face (first, second, third)'s normal, scaled by twice its area, into `scratchSecondToThird`. */
function faceNormal(position: Attribute, first: number, second: number, third: number): Vec3 {
  scratchFirst.set(position.getX(first), position.getY(first), position.getZ(first));
  scratchSecond.set(position.getX(second), position.getY(second), position.getZ(second));
  scratchThird.set(position.getX(third), position.getY(third), position.getZ(third));
  scratchSecondToThird.subVectors(scratchThird, scratchSecond);
  scratchSecondToFirst.subVectors(scratchFirst, scratchSecond);
  return scratchSecondToThird.cross(scratchSecondToFirst);
}

/**
 * Adds `n` to the normals of vertices a, b and c, all three read before any is written (as three does: a face with
 * a vertex twice adds to it once).
 */
function addToFace(normal: Attribute, first: number, second: number, third: number, crossed: Vec3): void {
  const ax = normal.getX(first) + crossed.x;
  const ay = normal.getY(first) + crossed.y;
  const az = normal.getZ(first) + crossed.z;
  const bx = normal.getX(second) + crossed.x;
  const by = normal.getY(second) + crossed.y;
  const bz = normal.getZ(second) + crossed.z;
  const cx = normal.getX(third) + crossed.x;
  const cy = normal.getY(third) + crossed.y;
  const cz = normal.getZ(third) + crossed.z;
  normal.setXYZ(first, ax, ay, az);
  normal.setXYZ(second, bx, by, bz);
  normal.setXYZ(third, cx, cy, cz);
}

/** A normal attribute as long as `position`, zeroed: the geometry's own when it fits, else a new one. */
function zeroedNormals(geometry: Geometry, position: Attribute): Attribute {
  const old = geometry.getAttribute('normal');
  if (old && old.count === position.count) {
    if (!old.normalized && old.itemSize === 3) old.array.fill(0);
    else for (let i = 0; i < old.count; i++) old.setXYZ(i, 0, 0, 0);
    return old;
  }
  const normal = new Attribute(new Float32Array(position.count * 3), 3);
  geometry.setAttribute('normal', normal);
  return normal;
}

/**
 * Each vertex's normal the sum of its faces' (each weighted by its area), made unit length; unindexed, each face's
 * own. Follows three's `BufferGeometry.computeVertexNormals` (three.js, MIT, 0.187.0) to the vertex.
 */
export function normals(geometry: Geometry): void {
  const position = geometry.getAttribute('position');
  if (!position) return;
  const normal = zeroedNormals(geometry, position);
  const index = geometry.index;
  const direct = !position.normalized && position.itemSize === 3
    && !normal.normalized && normal.itemSize === 3
    && (!index || (!index.normalized && index.itemSize === 1));
  if (direct) {
    const posArray = position.array;
    const normArray = normal.array;
    if (index) {
      const idxArray = index.array;
      const count = index.count;
      for (let i = 0; i < count; i += 3) {
        const ai = idxArray[i] * 3;
        const bi = idxArray[i + 1] * 3;
        const ci = idxArray[i + 2] * 3;
        const bx = posArray[bi];
        const by = posArray[bi + 1];
        const bz = posArray[bi + 2];
        const cbX = posArray[ci] - bx;
        const cbY = posArray[ci + 1] - by;
        const cbZ = posArray[ci + 2] - bz;
        const abX = posArray[ai] - bx;
        const abY = posArray[ai + 1] - by;
        const abZ = posArray[ai + 2] - bz;
        const nx = cbY * abZ - cbZ * abY;
        const ny = cbZ * abX - cbX * abZ;
        const nz = cbX * abY - cbY * abX;
        normArray[ai] += nx;
        normArray[ai + 1] += ny;
        normArray[ai + 2] += nz;
        normArray[bi] += nx;
        normArray[bi + 1] += ny;
        normArray[bi + 2] += nz;
        normArray[ci] += nx;
        normArray[ci + 1] += ny;
        normArray[ci + 2] += nz;
      }
    } else {
      const length = position.count * 3;
      for (let i = 0; i < length; i += 9) {
        const bx = posArray[i + 3];
        const by = posArray[i + 4];
        const bz = posArray[i + 5];
        const cbX = posArray[i + 6] - bx;
        const cbY = posArray[i + 7] - by;
        const cbZ = posArray[i + 8] - bz;
        const abX = posArray[i] - bx;
        const abY = posArray[i + 1] - by;
        const abZ = posArray[i + 2] - bz;
        const nx = cbY * abZ - cbZ * abY;
        const ny = cbZ * abX - cbX * abZ;
        const nz = cbX * abY - cbY * abX;
        normArray[i] = nx;
        normArray[i + 1] = ny;
        normArray[i + 2] = nz;
        normArray[i + 3] = nx;
        normArray[i + 4] = ny;
        normArray[i + 5] = nz;
        normArray[i + 6] = nx;
        normArray[i + 7] = ny;
        normArray[i + 8] = nz;
      }
    }
  } else if (index) {
    for (let i = 0; i < index.count; i += 3) {
      const first = index.getX(i);
      const second = index.getX(i + 1);
      const third = index.getX(i + 2);
      const crossed = faceNormal(position, first, second, third);
      addToFace(normal, first, second, third, crossed);
    }
  } else {
    for (let i = 0; i < position.count; i += 3) {
      const crossed = faceNormal(position, i, i + 1, i + 2);
      normal.setXYZ(i, crossed.x, crossed.y, crossed.z);
      normal.setXYZ(i + 1, crossed.x, crossed.y, crossed.z);
      normal.setXYZ(i + 2, crossed.x, crossed.y, crossed.z);
    }
  }
  unitNormals(geometry);
  normal.needsUpdate = true;
}

/** Makes every normal of `geometry` unit length (a zero one stays zero). */
export function unitNormals(geometry: Geometry): void {
  const normal = geometry.getAttribute('normal');
  if (!normal) return;
  if (!normal.normalized && normal.itemSize === 3) {
    const array = normal.array;
    const length = normal.count * 3;
    for (let i = 0; i < length; i += 3) {
      const x = array[i];
      const y = array[i + 1];
      const z = array[i + 2];
      const size = Math.sqrt(x * x + y * y + z * z);
      if (size > 0) {
        const inv = 1 / size;
        array[i] = x * inv;
        array[i + 1] = y * inv;
        array[i + 2] = z * inv;
      }
    }
    return;
  }
  for (let i = 0; i < normal.count; i++) {
    scratchNormal.set(normal.getX(i), normal.getY(i), normal.getZ(i)).normalize();
    normal.setXYZ(i, scratchNormal.x, scratchNormal.y, scratchNormal.z);
  }
}
