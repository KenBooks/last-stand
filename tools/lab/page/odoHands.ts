// tools/lab `odo`'s read of Odo's hands as drawn: every point of a hand's skin and nails, in the shop's frame, for the
// checks of what his hands meet (his ledger, `odoLedger.ts`; the jars, the scale and the gems' bowl, `odoTouch.ts`).
// The hands are skinned by dual quaternions (models/dualQuaternion.ts, the engine's too), so their points are blended
// so here. The scholar's read of his book (`bookHold.ts`) reads knuckles and tips as rounds as thick as each finger: a
// round's foot stands past a bent tip's pad by up to 9 mm, and read so a hand lying on the pages read as into them.
import { Mat4, Node, Quat, SkinnedMesh, Vec3, Vec4 } from './sceneApi.ts';
import type { Odo } from '../../../src/entities/models/merchant';
import type { Hand } from '../../../src/entities/models/hands';

/** A point of a hand's skin (the shop's frame), and what it is. */
export interface HandPoint { at: Vec3; what: string }

/** The deepest a hand went into something, and where. */
export interface Into { depth: number; at: string }

/** Nothing gone into. */
export const intoNothing = (): Into => ({ depth: 0, at: 'none' });

/** Whether `object` and everything over it is shown. */
function shown(object: Node): boolean {
  for (let o: Node | null = object; o; o = o.parent) {
    if (!o.visible) return false;
  }
  return true;
}

/** What bone `bone` of `hand` is, in words: its palm, or a digit's segment. */
function boneName(hand: Hand, bone: Node): string {
  if (bone === hand.vis) return 'palm';
  const digits = [...hand.f, hand.thumb];
  for (const [k, digit] of digits.entries()) {
    const segment = digit.j.indexOf(bone as Node);
    if (segment < 0) continue;
    const name = k === hand.f.length ? 'thumb' : `finger ${k + 1}`;
    return `${name}'s segment ${segment + 1}`;
  }
  return 'another bone';
}

/** A bone's matrix as a dual quaternion: its turn, its move (dual part) and its scale, as the shader takes it. */
interface Dual { real: Quat; dual: Quat; scale: number }

/** `matrix` (a turn, a move and an even scale) as a dual quaternion, as the shader reads it (`dqsAdd`: its scale
 *  its first column's length, its turn its 3x3 over that). */
function dualOf(matrix: Mat4): Dual {
  const e = matrix.elements;
  const scale = Math.hypot(e[0], e[1], e[2]);
  const turn = new Mat4().set(
    e[0] / scale, e[4] / scale, e[8] / scale, 0,
    e[1] / scale, e[5] / scale, e[9] / scale, 0,
    e[2] / scale, e[6] / scale, e[10] / scale, 0,
    0, 0, 0, 1,
  );
  const real = new Quat().setFromRotationMatrix(turn);
  const dual = new Quat(e[12], e[13], e[14], 0).multiply(real);
  dual.set(dual.x * 0.5, dual.y * 0.5, dual.z * 0.5, dual.w * 0.5);
  return { real, dual, scale };
}

/** Vertex `i` of `mesh` in the world, its bones blended as dual quaternions (dualQuaternion.ts `dqsBlend`), each of
 *  `duals` a bone's. */
function dualSkinned(mesh: SkinnedMesh, duals: Dual[], i: number): Vec3 {
  const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
  // (from nothing: a Vector4 starts at w 1)
  const real = new Vec4(0, 0, 0, 0);
  const dual = new Vec4(0, 0, 0, 0);
  let scale = 0;
  let weights = 0;
  const pivot = duals[skinIndex.getComponent(i, 0)].real;
  for (let k = 0; k < 4; k++) {
    const weight = skinWeight.getComponent(i, k);
    if (!weight) continue;
    const bone = duals[skinIndex.getComponent(i, k)];
    const side = bone.real.dot(pivot) < 0 ? -weight : weight;
    real.add(new Vec4(bone.real.x, bone.real.y, bone.real.z, bone.real.w).multiplyScalar(side));
    dual.add(new Vec4(bone.dual.x, bone.dual.y, bone.dual.z, bone.dual.w).multiplyScalar(side));
    scale += bone.scale * weight;
    weights += weight;
  }
  const size = real.length();
  const turn = new Quat(real.x / size, real.y / size, real.z / size, real.w / size);
  const moved = new Quat(dual.x / size, dual.y / size, dual.z / size, dual.w / size);
  // (the move: twice the dual part by the turn's conjugate)
  const move = moved.multiply(turn.clone().conjugate());
  const at = new Vec3().fromBufferAttribute(position, i).applyMatrix4(mesh.bindMatrix);
  const moveBy = new Vec3(move.x, move.y, move.z).multiplyScalar(2);
  at.multiplyScalar(scale / weights).applyQuaternion(turn).add(moveBy);
  return at.applyMatrix4(mesh.bindInverseNow()).applyMatrix4(mesh.matrixWorld);
}

/** how far from its hand's joint a point of its skin may be (m): past it, the skin wasn't placed as it's drawn */
const SKIN_REACH = 0.25;

/** Every point of `hand`'s skin and nails as drawn (world), named by the hand and the bone that moves it most, each
 *  checked to be on the hand (within `SKIN_REACH` of its joint): a read can't pass by points it put elsewhere. */
function skinPoints(hand: Hand, side: string): HandPoint[] {
  const points: HandPoint[] = [];
  const joint = hand.vis.getWorldPosition(new Vec3());
  for (const mesh of [hand.skin, hand.bareSkin, hand.glove, hand.nails]) {
    if (!mesh || !shown(mesh)) continue;
    // (each bone's matrix as three's skinning makes it: where the bone is now, from where it was bound)
    const duals = mesh.skeleton.bones.map((bone, b) => {
      return dualOf(new Mat4().multiplyMatrices(bone.matrixWorld, mesh.skeleton.boneInverses[b]));
    });
    const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
    const part = mesh === hand.nails ? 'nail' : 'skin';
    for (let i = 0; i < position.count; i++) {
      let most = 0;
      for (let k = 1; k < 4; k++) if (skinWeight.getComponent(i, k) > skinWeight.getComponent(i, most)) most = k;
      const bone = mesh.skeleton.bones[skinIndex.getComponent(i, most)];
      const at = dualSkinned(mesh, duals, i);
      const what = `his ${side} hand's ${part} by ${boneName(hand, bone)}`;
      if (!(at.distanceTo(joint) < SKIN_REACH)) {
        throw new Error(`${what} read ${at.distanceTo(joint).toFixed(2)} m off his hand`);
      }
      points.push({ at, what });
    }
  }
  if (!points.length) throw new Error(`his ${side} hand has no skin shown to read`);
  return points;
}

/** Odo's hands' skin as drawn now, in the shop's frame: `hands` names which ('L', 'R' or both). */
export function handSkin(odo: Odo, hands: 'L' | 'R' | 'both' = 'both'): HandPoint[] {
  const shop = odo.root.parent!;
  shop.updateMatrixWorld(true);
  const toShop = shop.matrixWorld.clone().invert();
  const read: [Hand, string][] = [];
  if (hands !== 'R') read.push([odo.hands.L, 'left']);
  if (hands !== 'L') read.push([odo.hands.R, 'right']);
  const points = read.flatMap(([hand, side]) => skinPoints(hand, side));
  for (const point of points) point.at.applyMatrix4(toShop);
  return points;
}

/** The deepest of `points` into a solid (`depthOf`: how deep a point of the shop's frame is in it, 0 or less outside),
 *  `where` saying more of the point. */
export function deepestOf(
  points: HandPoint[], depthOf: (at: Vec3) => number, where = (_at: Vec3) => '',
): Into {
  let deepest = intoNothing();
  for (const point of points) {
    const depth = depthOf(point.at);
    if (depth > deepest.depth) deepest = { depth, at: `${point.what}${where(point.at)}` };
  }
  return deepest;
}
