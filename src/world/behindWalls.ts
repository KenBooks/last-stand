// What a building hides behind it, seen from before its doorway (`doorways.ts` runs it as the frame is culled): with
// its walls and roof whole, a part of the village every line to which from the eye goes through the building is
// left out of the frame, unless the cones through its doorway and windows reach it. The Trials' ruins stand behind
// the hall of heroes, beside it and round its back: merged with the village they were drawn from every stand, and
// over the shoulder facing the hall from the square 67 draws and 114 thousand triangles stood wholly behind its
// walls (`lab village --only sweepWithinBudgets --census 4`). They're merged in cells of their own
// (`userData.mergeApart`, `mergeCell` in `stillMerge.ts`), so the cells the hall hides go and those beside it stay.
//
// The box is the walls' outer faces from the ground up to their tops. A line from an eye before the doorway to a
// point past the box that meets it comes in through the doorway, a window or over the walls (through the roof or
// where it's opened), and goes on away from the eye: out through a window, through a wall or the floor, solid, or
// over the walls' tops, and so to a point higher than them. So a part no higher than the walls is behind where every
// line to it meets the box and none goes through a window, whichever way it faces (the doorway's cull sets a cone
// through each: the doorway's own cone runs on past the back wall, which stops every line through it). The box
// being convex, its eight corners say it. What of a part is under the ground (the sunken stair's
// steps, 4 m down) is read from the ground up: a line to a buried point crosses the ground first, solid but where a
// part sinks into it, inside the part's own footprint, and the box from the ground up holds where it crosses there.
// The roof isn't asked for: from the square facing the hall he sees in through its door, and the roof is opened
// whole then, so the doorway's own cull doesn't run, while the walls still stand whole. Over the shoulder the eye is
// 9 m up, over the walls' tops. Like every cull it's held to the frame drawn whole from every stand of the sweep.
import { Box3, boundsOf, Mesh, Node, Vec3 } from '../engine/api/index.ts';

/** what a doorway's building hides behind it: the box its walls stand in, solid but for its openings */
export interface Behind {
  walls: Box3;
  /** whether its walls are drawn whole now, none cut away or thinned (its roof may be opened) */
  whole(): boolean;
}

/** how deep the village's groups are gone into for a part wholly behind */
const BEHIND_DEPTH = 2;

/** each part's bounds, kept as first read: what the village builds stands still */
const boundsKept = new WeakMap<Node, Box3 | null>();

const _above = new Box3();

/** `box` from the ground (y 0) up, into `_above`. */
function aboveGround(box: Box3): Box3 {
  _above.copy(box);
  _above.min.y = Math.max(_above.min.y, 0);
  _above.max.y = Math.max(_above.max.y, 0);
  return _above;
}

/** `part`'s bounds in the world, or none where it's empty. */
function boundsOfPart(part: Node): Box3 | null {
  let bounds = boundsKept.get(part);
  if (bounds !== undefined) return bounds;
  const box = boundsOf(part, new Box3(), true);
  bounds = box.isEmpty() ? null : box;
  boundsKept.set(part, bounds);
  return bounds;
}

/** Whether the line segment from `eye` to `(px, py, pz)` intersects `walls` strictly before reaching the endpoint.
 *  Pure slab test with zero `sqrt` or `Ray` allocation. */
function lineThrough(eye: Vec3, px: number, py: number, pz: number, walls: Box3): boolean {
  const dx = px - eye.x, dy = py - eye.y, dz = pz - eye.z;
  let tmin = 0, tmax = 1;
  if (dx === 0) {
    if (eye.x < walls.min.x || eye.x > walls.max.x) return false;
  } else {
    const inv = 1 / dx;
    let t1 = (walls.min.x - eye.x) * inv, t2 = (walls.max.x - eye.x) * inv;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    if (t1 > tmin) tmin = t1;
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return false;
  }
  if (dy === 0) {
    if (eye.y < walls.min.y || eye.y > walls.max.y) return false;
  } else {
    const inv = 1 / dy;
    let t1 = (walls.min.y - eye.y) * inv, t2 = (walls.max.y - eye.y) * inv;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    if (t1 > tmin) tmin = t1;
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return false;
  }
  if (dz === 0) {
    if (eye.z < walls.min.z || eye.z > walls.max.z) return false;
  } else {
    const inv = 1 / dz;
    let t1 = (walls.min.z - eye.z) * inv, t2 = (walls.max.z - eye.z) * inv;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    if (t1 > tmin) tmin = t1;
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return false;
  }
  return tmin < 1 && tmax >= 0;
}

/** Whether every corner of `box` is seen from `eye` through `walls` alone. */
function wholeBehind(box: Box3, eye: Vec3, walls: Box3): boolean {
  for (let k = 0; k < 8; k++) {
    const px = k & 1 ? box.max.x : box.min.x;
    const py = k & 2 ? box.max.y : box.min.y;
    const pz = k & 4 ? box.max.z : box.min.z;
    if (!lineThrough(eye, px, py, pz, walls)) return false;
  }
  return true;
}

/** Whether `part` is a group that may hold parts behind where it isn't so whole (no mesh, nothing it holds kept). */
const isGroup = (part: Node): boolean => !(part as Mesh).isMesh && part.children.length > 0;

/**
 * Collects into `out` each of `village`'s parts (down to its groups' groups) lying wholly behind `behind`'s walls
 * from `eye`, unless `seen` says an opening's cone reaches its box or `kept` says it must always be drawn. Does not
 * filter by `part.visible`, so callers can cache the occluded set for a stationary camera and hide only currently
 * visible nodes.
 */
export function collectBehind(
  behind: Behind, eye: Vec3, village: Node,
  out: Node[], seen: (box: Box3) => boolean, kept: (part: Node) => boolean,
): void {
  out.length = 0;
  const walls = behind.walls;
  const visit = (group: Node, deep: number): void => {
    const children = group.children;
    for (let i = 0; i < children.length; i++) {
      const part = children[i];
      const box = boundsOfPart(part);
      if (!box) continue;
      // (a part meeting the building is never hidden, but what it holds may be: the ruins reach round the hall's
      // back corners, their cells behind it)
      const apart = !box.intersectsBox(walls) && box.max.y < walls.max.y;
      if (apart && !kept(part) && wholeBehind(aboveGround(box), eye, walls)) {
        if (!seen(box)) out.push(part);
      } else if (deep < BEHIND_DEPTH && isGroup(part)) {
        visit(part, deep + 1);
      }
    }
  };
  visit(village, 0);
}

/**
 * Hides with `hide` each of `village`'s parts (down to its groups' groups) lying wholly behind `behind`'s walls from
 * `eye`, unless `seen` says an opening's cone reaches its box or `kept` says it must always be drawn. The eye must
 * stand before the doorway, outside, the walls whole: the doorway's cull asks it only then.
 */
export function hideBehind(
  behind: Behind, eye: Vec3, village: Node,
  hide: (part: Node) => void, seen: (box: Box3) => boolean, kept: (part: Node) => boolean,
): void {
  const visit = (group: Node, deep: number): void => {
    for (const part of group.children) {
      if (!part.visible) continue;
      const box = boundsOfPart(part);
      if (!box) continue;
      // (a part meeting the building is never hidden, but what it holds may be: the ruins reach round the hall's
      // back corners, their cells behind it)
      const apart = !box.intersectsBox(behind.walls) && box.max.y < behind.walls.max.y;
      if (apart && !kept(part) && wholeBehind(aboveGround(box), eye, behind.walls)) {
        if (!seen(box)) hide(part);
      } else if (deep < BEHIND_DEPTH && isGroup(part)) {
        visit(part, deep + 1);
      }
    }
  };
  visit(village, 0);
}
