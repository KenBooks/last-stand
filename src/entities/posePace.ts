// How often a co-op partner's copy is posed. Posing a hero is most of his update (a ranger's 0.33 ms a frame on the
// 4080: the coat's drape, the arms' and the bow's solves), and a room of eight poses seven copies on every game:
// 2.6 ms of the host's 7.8 ms village frame there (#1535's profile), 15 to 65 ms on the devices players use. A copy
// seen from afar (drawn coarse, `models/farDetail.ts`: past 11 m, every partner in the view from above) is posed one
// frame in two, one off the screen one frame in four (his shadow still moves), each pose given the time owed since
// his last; where he stands and faces is set every frame. By what is seen of him alone, never by how many there are.
// The local hero and the hall's are posed every frame.
import { Frustum, Mat4, Sphere } from '../engine/api/index.ts';
import { G } from '../state';

/** the frames a partner's copy is posed one in: seen near, seen from afar, off the screen */
export const POSE_PACE = { near: 1, far: 2, unseen: 4 };

/** whether partners' copies are paced by what is seen of them (`?posePace=0`: posed every frame, for A/B) */
export const posePaceOn = { on: typeof location === 'undefined' || !/[?&]posePace=0/.test(location.search) };

const frustum = new Frustum();
const viewProjection = new Mat4();
const bounds = new Sphere();
/** the game time the frustum was last made at */
let frustumAt = -1;

/** Whether a sphere round (x, y, z) of radius r is in the camera's view. */
function inView(x: number, y: number, z: number, r: number): boolean {
  if (frustumAt !== G.time) {
    frustumAt = G.time;
    viewProjection.multiplyMatrices(G.camera.projectionMatrix, G.camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(viewProjection);
  }
  bounds.center.set(x, y, z);
  bounds.radius = r;
  return frustum.intersectsSphere(bounds);
}

/** The frames a partner's copy standing at (x, y, z), `height` tall, is posed one in now, at least `least` (the
 *  quality's `poseEvery`): `far` whether he's drawn coarse. */
export function posePace(x: number, y: number, z: number, height: number, far: boolean, least: number): number {
  if (!posePaceOn.on) return least;
  const middle = height * 0.5;
  const seen = inView(x, y + middle, z, middle + 0.6);
  const pace = !seen ? POSE_PACE.unseen : far ? POSE_PACE.far : POSE_PACE.near;
  return Math.max(least, pace);
}
