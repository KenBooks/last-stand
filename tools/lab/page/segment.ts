// A point's nearest point on a segment, for measures that read a body's surface against a limb's capsule
// (`carrySeen.ts`: the keeper's apron against his trouser legs). Its own module and unit test: written in place in that
// measure, the segment's way shared a vector with the answer, the nearest point came out as a + a t, and a point 11 cm
// before his knee read as 2 cm from his shin.
import { Vec3 } from './sceneApi.ts';

const _ab = new Vec3(), _ap = new Vec3();

/** The share along a to b (0..1) of the point of the segment nearest `p`, that point written into `out`. */
export function nearestOnSegment(p: Vec3, a: Vec3, b: Vec3, out: Vec3): number {
  const ab = _ab.subVectors(b, a), len2 = ab.lengthSq();
  const t = len2 < 1e-12 ? 0 : Math.max(0, Math.min(1, _ap.subVectors(p, a).dot(ab) / len2));
  out.copy(a).addScaledVector(ab, t);
  return t;
}
