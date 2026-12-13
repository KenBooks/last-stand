// A single gold outer frame per group with fine partitions, the draught linked by a studded wire.
import { METAL } from './barSculpt.ts';
import { plate, relief, round, stamp, type Relief } from './sculpt/relief.ts';
import { Trace, sweep } from './sculpt/sweep.ts';

const NEAR = 4;
const MOULDING = { material: METAL.gold, half: 1.24, profile: round, base: 0.8, thick: 2.7 };
const WIRE = { ...MOULDING, half: 1.2, base: 0.1, thick: 1, profile: round };
const WIRE_UNDER = 0.45;
const EDGE = NEAR - 1.1;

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
  // Cut the four corners of the outer rail. A second recessed edge catches
  // a thin return of light against the black enamel.
  const cut = 7;
  for (const inset of [0, 2.25]) {
    const l = near + inset, r = right - inset, t = NEAR + inset, b = foot - inset;
    const d = cut - inset * 0.55;
    const border = new Trace().to(l + d, t).to(r - d, t).to(r, t + d).to(r, b - d)
      .to(r - d, b).to(l + d, b).to(l, b - d).to(l, t + d).to(l + d, t);
    sweep(into, border.done(), inset ? { ...MOULDING, material: METAL.iron, half: 0.85, thick: 0.75 } : MOULDING);
  }
  for (let slot = 1; slot < count; slot++) {
    const x = left + (plan.tall - plan.pitch) / 2 + slot * plan.pitch;
    sweep(into, new Trace().to(x, NEAR + 1).to(x, foot - 1).done(), {
      ...MOULDING, half: 0.55, base: 0.2, thick: 0.55,
    });
  }
}

/** The wire from the frame whose box ends at `from` to the one whose box starts at `to`, on the row `middle`: a
 *  straight length of the wire's moulding, its ends square. */
function sculptWire(into: Relief, from: number, to: number, middle: number): void {
  const mid = (from + to) / 2;
  plate(into, METAL.jewel, [mid, middle - 4, mid + 3, middle - 2, mid + 3, middle + 2, mid, middle + 4, mid - 3, middle + 2, mid - 3, middle - 2], 4, 3.5, 2);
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
