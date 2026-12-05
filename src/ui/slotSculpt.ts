// The skill slots' frame, sculpted in the family of the orbs' (`barSculpt.ts`): one small twin-bead moulding round
// a group of slots, its corners rounded, and the same moulding once between each two slots, so no slot has a border
// of its own beside its neighbour's (from the owner, of a frame a slot with a gap between: "join them together,
// ensure no double border between skills"). A group apart from the one before it (the potion's slot) is tied to it
// by a wire across the gap: the moulding's broad bead alone, slimmer ("lets connect these two with a wire, in same
// style"), cut square just under each frame's outer edge, so it runs into the frames' sides and shows on neither
// ("it should seamlessly connect, not look like a patch").
// Forms alone, in px of the art; `sculpt/light.ts` lights them. (The slots stood in a tray framed by the orbs' own
// moulding before, a pair of leaves along its top and a jewel at its foot: a border round the slots' borders, taken
// out by the owner as too tall, "remove double border... and just have one, skills".)
import { METAL } from './barSculpt.ts';
import { relief, round, stamp, twinBead, type Relief } from './sculpt/relief.ts';
import { Trace, sweep } from './sculpt/sweep.ts';

const HALF_PI = Math.PI / 2;

/** the moulding: half its width, its middle line's distance in from the frame's edge, its outer corners' radius */
const HALF = 3.6;
const NEAR = HALF + 0.4;
const CORNER = 3;
const MOULDING = { material: METAL.gold, half: HALF, profile: twinBead(0.5), base: 0.8, thick: 3 };
/** the wire between two groups: a half-round rod (the moulding's broad bead alone; with the slim bead beside it the
 *  two ended at different depths in a frame's side, a step at each end), two thirds of the moulding's width and
 *  standing lower, and how far each end runs in under the outer edge of the frame's side it meets, cut square
 *  there: the side's broad bead stands over the wire from there in (ends rounded on the sides' middle lines stood
 *  over each side's groove and slim bead: a patch on the frame, seen from its slot) */
const WIRE = { ...MOULDING, half: HALF * 0.66, thick: 2.2, profile: round };
const WIRE_UNDER = 1;
/** how far in from its box's edge a frame's moulding starts */
const EDGE = NEAR - HALF;

/** How the slots' frame is laid (px of the art): from one slot's start to the next's, the gap between two groups'
 *  frames, the frame's height. */
export interface StripPlan { pitch: number; gap: number; tall: number }

/** A group's frame's width: its last slot has a whole frame's width, as a slot alone has (a square one). */
const groupWide = (count: number, plan: StripPlan): number => (count - 1) * plan.pitch + plan.tall;

/** How wide the frame of `groups` of slots is (px of the art). */
export function stripWide(groups: readonly number[], plan: StripPlan): number {
  const frames = groups.reduce((sum, count) => sum + groupWide(count, plan), 0);
  return frames + (groups.length - 1) * plan.gap;
}

/** A group's frame from `left`: a moulding round its `count` slots and one between each two. */
function sculptGroup(into: Relief, left: number, count: number, plan: StripPlan): void {
  const near = left + NEAR;
  const right = left + groupWide(count, plan) - NEAR;
  const foot = plan.tall - NEAR;
  const frame = new Trace();
  frame.to(right - CORNER, NEAR);
  frame.to(near + CORNER, NEAR);
  frame.arc(near + CORNER, NEAR + CORNER, CORNER, -HALF_PI, -Math.PI);
  frame.to(near, foot - CORNER);
  frame.arc(near + CORNER, foot - CORNER, CORNER, Math.PI, HALF_PI);
  frame.to(right - CORNER, foot);
  frame.arc(right - CORNER, foot - CORNER, CORNER, HALF_PI, 0);
  frame.to(right, NEAR + CORNER);
  frame.arc(right - CORNER, NEAR + CORNER, CORNER, 0, -HALF_PI);
  sweep(into, frame.done(), MOULDING);
  for (let slot = 1; slot < count; slot++) {
    const x = left + slot * plan.pitch + NEAR;
    sweep(into, new Trace().to(x, NEAR).to(x, foot).done(), MOULDING);
  }
}

/** The wire from the frame whose box ends at `from` to the one whose box starts at `to`, on the row `middle`: a
 *  straight length of the wire's moulding, its ends square. */
function sculptWire(into: Relief, from: number, to: number, middle: number): void {
  const { half, base, thick, profile, material } = WIRE;
  const box = {
    x0: from - EDGE - WIRE_UNDER, y0: middle - half - 1, x1: to + EDGE + WIRE_UNDER, y1: middle + half + 1,
  };
  stamp(into, box, material, (_x, y, hit) => {
    const off = y - middle;
    hit.d = Math.abs(off) - half;
    hit.z = hit.d < 0 ? base + thick * profile(off / half, 0) : base;
  });
}

/** The frame of `groups` of slots in a row as a relief `wide` by `plan.tall` px of the art (`stripWide`, or a
 *  picture's own width a hair off it): each group in one frame, a wire across the gap from each to the next at half
 *  its height. */
export function sculptSlotStrip(groups: readonly number[], plan: StripPlan, k: number, wide?: number): Relief {
  const into = relief(wide ?? stripWide(groups, plan), plan.tall, k);
  let left = 0;
  groups.forEach((count, group) => {
    if (group > 0) sculptWire(into, left - plan.gap, left, plan.tall / 2);
    sculptGroup(into, left, count, plan);
    left += groupWide(count, plan) + plan.gap;
  });
  return into;
}
