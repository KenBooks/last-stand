// How smoothly a camera moved as a film's camera moves (tools/lab `decor --ease`; from the owner, of the curio spots'
// flights: "make transitions from one curio to another, and back to player more cinematic and less jarring", "motion
// should be smoooth like a movie"). `flightSmooth.ts` reads a jump (a frame's step) and a lurch (a step's change from
// a frame to the next: the acceleration); a film's dolly or crane also gathers its speed and settles without a kick,
// its acceleration itself coming on and going off gently. A kick is the acceleration's change from a frame to the
// next (the steps' second difference), as a share of the way: an ease in and out on a cubic has none of it but at its
// two ends, where its acceleration comes on all at once, and a quintic (smootherstep) has little anywhere. The turn is
// read as an angle a frame. Pure, for its tests (test/filmSmooth.test.mjs).
import type { Point3 } from './flightSmooth';

/** the most of the way the acceleration may change by in a frame (a cubic's half second kicks 0.3%; a quintic's
 *  0.8 s, 0.05%) */
export const KICK_MOST = 0.0012;

/** A move's kick: its largest (a share of the way) and the frame it was in. */
export interface Kick {
  kick: number;
  at: number;
}

/** The distance between two points (m). */
function apart(a: Point3, b: Point3): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

/** The largest change of acceleration in `points` (a frame each, at rest before the first and after the last). */
export function kickOf(points: readonly Point3[]): Kick {
  const steps = points.slice(1).map((point, i) => apart(point, points[i]!));
  const way = steps.reduce((sum, step) => sum + step, 0);
  const read: Kick = { kick: 0, at: -1 };
  if (way <= 0) return read;
  const padded = [0, 0, ...steps, 0, 0];
  for (let i = 2; i < padded.length; i++) {
    const change = padded[i]! - 2 * padded[i - 1]! + padded[i - 2]!;
    const share = Math.abs(change) / way;
    if (share > read.kick) {
      read.kick = share;
      read.at = i - 1;
    }
  }
  return read;
}

/** The angle between two ways (degrees), each from `from` to its point. */
function angleBetween(from: Point3, a: Point3, b: Point3, fromB: Point3): number {
  const [ax, ay, az] = [a.x - from.x, a.y - from.y, a.z - from.z];
  const [bx, by, bz] = [b.x - fromB.x, b.y - fromB.y, b.z - fromB.z];
  const lengths = Math.hypot(ax, ay, az) * Math.hypot(bx, by, bz);
  if (lengths <= 0) return 0;
  const cosine = Math.min(1, Math.max(-1, (ax * bx + ay * by + az * bz) / lengths));
  return (Math.acos(cosine) * 180) / Math.PI;
}

/** The fastest turn of a camera (degrees a frame) over frames of its place and a point ahead along its look. */
export function fastestTurn(cameras: readonly Point3[], aheads: readonly Point3[]): number {
  let fastest = 0;
  for (let i = 1; i < cameras.length; i++) {
    const turned = angleBetween(cameras[i - 1]!, aheads[i - 1]!, aheads[i]!, cameras[i]!);
    fastest = Math.max(fastest, turned);
  }
  return fastest;
}
