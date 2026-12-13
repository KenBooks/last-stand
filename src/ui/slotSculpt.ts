// A single gold outer frame per group with fine partitions, the draught linked by a studded wire.
import { dome, leaf, METAL } from './barSculpt.ts';
import { plate, relief, round, stamp, type Relief } from './sculpt/relief.ts';
import { Trace, sweep } from './sculpt/sweep.ts';

const NEAR = 4;
const WIRE = { material: METAL.gold, half: 1.5, base: 0.6, thick: 1.4, profile: round };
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

/** Same tooling as the long rail, with a short pin to Q and four folded leaves. */
export function sculptClasp(w: number, h: number, k: number): Relief {
  const into = relief(w, h, k);
  const cx = w - 20, cy = h / 2;
  sweep(into, new Trace().to(0, cy).to(cx - 16, cy).done(), WIRE);
  plate(into, METAL.iron, [cx - 16, cy - 10, cx - 10, cy - 16, cx + 10, cy - 16, cx + 16, cy - 10,
    cx + 16, cy + 10, cx + 10, cy + 16, cx - 10, cy + 16, cx - 16, cy + 10], 5, 0.15, 0.28);
  rim(into, cx - 15, cy - 16, cx + 15, cy + 16, 6);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    leaf(into, METAL.gold, cx + sx * 6, cy + sy * 12, cx + sx * 11, cy + sy * 7,
      -0.1 * sx * sy, 0, 2.4, 1.55, 0.2);
  }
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

/** The wire from the frame whose box ends at `from` to the one whose box starts at `to`, on the row `middle`: a
 *  straight length of the wire's moulding, its ends square. */
function sculptWire(into: Relief, from: number, to: number, middle: number): void {
  const mid = (from + to) / 2;
  dome(into, METAL.gold, mid, middle, 5, 1.6, 4.6);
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
