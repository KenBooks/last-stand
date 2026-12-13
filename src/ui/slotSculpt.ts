// A single gold outer frame per group with fine partitions, the draught linked by a fluted stud.
import { dome, leaf, METAL } from './barSculpt.ts';
import { plate, relief, round, stamp, type Relief } from './sculpt/relief.ts';
import { Trace, sweep } from './sculpt/sweep.ts';

const NEAR = 4;
const WIRE = { material: METAL.gold, half: 1.5, base: 0.6, thick: 1.4, profile: round };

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

// A broad shoulder falling steeply into a blackened recess. The slight
// hammer marks break up the highlights on long otherwise straight runs.
function rim(into: Relief, left: number, top: number, right: number, foot: number, cut: number): void {
  const edge = (inset: number) => {
    const l = left + inset, r = right - inset, t = top + inset, b = foot - inset;
    const d = cut - inset * 0.55;
    return new Trace().to(l + d, t).to(r - d, t).to(r, t + d).to(r, b - d)
      .to(r - d, b).to(l + d, b).to(l, b - d).to(l, t + d).to(l + d, t).done();
  };
  sweep(into, edge(1.5), { material: METAL.iron, half: 3.75, base: 0.25, thick: 1.7, profile: round });
  const crest = edge(0);
  sweep(into, crest, {
    material: METAL.gold, half: 1.73, base: 2, thick: 2.4,
    profile: (v, t) => {
      const x = t * crest.length;
      const run = x % (crest.length / 2);
      const wear = run < right - left - 2 * cut
        ? 0.048 * Math.sin(x * 0.46) + 0.021 * Math.sin(x * 1.63)
          + (0.28 * Math.sin(x * 0.084) + 0.19 * Math.cos(x * 0.21)) * v
        : 0;
      const p = Math.abs(v);
      return 1 - 0.18 * p - 0.82 * p ** 3 + wear * (1 - p * p);
    },
  });
}

/** A mitred rail with four dark corner facets and low, narrow dividers. */
function sculptGroup(into: Relief, left: number, count: number, plan: StripPlan): void {
  const near = left + NEAR;
  const right = left + groupWide(count, plan) - NEAR;
  const foot = plan.tall - NEAR;
  for (const x of [near, right]) for (const y of [NEAR, foot]) {
    const sx = x === near ? 1 : -1, sy = y === NEAR ? 1 : -1;
    plate(into, METAL.iron, [
      x + sx * 2, y + sy * 9, x + sx * 9, y + sy * 2,
      x + sx * 18, y + sy * 2, x + sx * 5, y + sy * 15,
    ], 2.6, 0.35, 1.55);
  }
  rim(into, near, NEAR, right, foot, 9);
  for (let slot = 1; slot < count; slot++) {
    const x = left + (plan.tall - plan.pitch) / 2 + slot * plan.pitch;
    const line = new Trace().to(x, NEAR + 1).to(x, foot - 1).done();
    sweep(into, line, { material: METAL.iron, half: 2.15, base: 0.2, thick: 0.85, profile: round });
    sweep(into, line, { material: METAL.gold, half: 0.46, base: 1.11, thick: 0.32, profile: round });
  }
}

/** The short connector visible in combat. */
export function sculptStud(w: number, h: number, k: number): Relief {
  const into = relief(w, h, k);
  stud(into, 0, w, h / 2);
  return into;
}

/** Flared shoulders carry the rails into the raised catch. Cut a concave
 *  waist in the seat and run a pair of burnished folds along each return. */
export function sculptClasp(w: number, h: number, k: number): Relief {
  const into = relief(w, h, k);
  const cx = w / 2, cy = h / 2;
  stamp(into, { x0: 0, y0: 0, x1: w, y1: h }, METAL.iron, (x, y, hit) => {
    const u = (Math.abs(x - cx) - 16) / 12;
    const reach = 12 + 10 * Math.max(-0.6, u) ** 2;
    hit.d = Math.abs(y - cy) - reach;
    hit.z = 0.3 + Math.min(1, -hit.d / 3) + 0.35 * Math.cos((y - cy) * 0.39);
  });
  for (const side of [-1, 1]) for (const sign of [-1, 1]) {
    const x = (d: number) => cx + side * d, y = (d: number) => cy + sign * d;
    for (const [reach, rise, tip, base] of [[22, 7, 14, 1.4], [13, 4, 13, 1.7]]) {
      const path = new Trace().to(x(cx), y(reach)).bend(x(21), y(rise), x(10), y(tip));
      sweep(into, path.done(), {
        ...WIRE, base, half: t => 0.54 + 0.86 * Math.sin(t * Math.PI),
      });
    }
    leaf(into, METAL.gold, x(27), y(6), x(12), y(11), -0.17 * side * sign, 0, 3.5, 1.65, 0.15);
  }
  plate(into, METAL.iron, [cx - 16, cy - 10, cx - 10, cy - 16, cx + 10, cy - 16, cx + 16, cy - 10,
    cx + 16, cy + 10, cx + 10, cy + 16, cx - 10, cy + 16, cx - 16, cy + 10], 5, 1.8, 0.28);
  rim(into, cx - 15, cy - 16, cx + 15, cy + 16, 6);
  return into;
}

/** One pair, lit together. The active slot reveals it from its centre. */
export function sculptLaurel(w: number, h: number, k: number): Relief {
  const into = relief(w, h, k);
  const cx = w / 2, root = h - 5.25;
  for (const side of [-1, 1]) {
    const x = (d: number) => cx + side * d;
    const spine = new Trace().to(cx, root).bend(x(26), root - 1, x(29), root - 18);
    sweep(into, spine.done(), { ...WIRE, half: 0.79 });
    for (let i = 0; i < 7; i++) for (const s of [-1, 1]) {
      const t = 0.27 + i * 0.106 + 0.017 * s;
      const base = x(52 * t - 23 * t * t), y = root - 2 * t - 16 * t * t;
      const dir = Math.atan2(-2 - 32 * t, 52 - 46 * t) + 0.72 * s;
      const len = 7.6 - 1.85 * t;
      leaf(into, METAL.gold, base, y, base + side * len * Math.cos(dir), y + len * Math.sin(dir),
        -side * s * 0.13, 0, 3.25 - 0.8 * t, 1.2, side * s * 0.2);
    }
  }
  return into;
}

/** In combat the narrow join has the same flared returns, with a small
 *  rivet in place of the inventory button. */
function stud(into: Relief, from: number, to: number, middle: number): void {
  const mid = (from + to) / 2;
  const box = { x0: from, y0: middle - 15, x1: to, y1: middle + 15 };
  stamp(into, box, METAL.iron, (x, y, hit) => {
    const t = (x - mid) / (mid - from);
    hit.d = Math.abs(y - middle) - 6 - 7 * t * t;
    hit.z = 0.4 + Math.min(0.85, -hit.d / 3);
  });
  for (const s of [-1, 1]) {
    const edge = middle + s * 13;
    const path = new Trace().to(from, edge).bend(mid, middle - s, to, edge);
    sweep(into, path.done(), { ...WIRE, half: 1, base: 1.2 });
  }
  dome(into, METAL.gold, mid, middle, 4.2, 1.6, 4.6);
}

/** The frame of `groups` of slots in a row as a relief `wide` by `plan.tall` px of the art (`stripWide`, or a
 *  picture's own width a hair off it): each group in one frame, a stud across the gap from each to the next at half
 *  its height. */
export function sculptSlotStrip(groups: readonly number[], plan: StripPlan, k: number, wide?: number): Relief {
  const into = relief(wide ?? stripWide(groups, plan), plan.tall, k);
  let left = 0;
  groups.forEach((count, group) => {
    if (group > 0) stud(into, left - plan.gap - 3, left + 3, plan.tall / 2);
    sculptGroup(into, left, count, plan);
    left += groupWide(count, plan) + plan.gap;
  });
  return into;
}
