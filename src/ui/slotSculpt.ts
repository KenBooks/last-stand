// A single gold outer frame per group with fine partitions, the draught linked by a fluted stud.
import { METAL } from './barSculpt.ts';
import { plate, relief, round, stamp, type Relief } from './sculpt/relief.ts';
import { Trace, sweep } from './sculpt/sweep.ts';

const NEAR = 4;
/** How the slots' frame is laid (px of the art): from one slot's start to the next's, the gap between two groups'
 *  frames, the frame's height. */
export interface StripPlan { pitch: number; gap: number; tall: number; book?: boolean }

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

/** A rounded fillet runs from each vertical rail into the two lips of
 *  the saddle. The tangent at the rail is vertical, like the rail itself.
 *  Sculpt them in the same relief so the two pieces share a normal and
 *  there is no shadow between them. */
function fillets(into: Relief, left: number, right: number, cy: number, book: boolean): void {
  const cx = (left + right) / 2;
  const reach = book ? 29 : 26;
  const lip = book ? 15 : 12;
  for (const side of [-1, 1]) for (const sign of [-1, 1]) {
    const rail = side < 0 ? left : right;
    const end = cx + side * (book ? 10 : 0);
    // A quarter ellipse with the same centre and radii as the web below.
    const tangent = 0.55228475;
    const path = new Trace().to(rail, cy + sign * reach)
      .curve(rail, cy + sign * (reach - tangent * (reach - lip)),
        end + (rail - end) * tangent, cy + sign * lip, end, cy + sign * lip);
    sweep(into, path.done(), {
      material: METAL.gold, half: t => 1.73 + 0.45 * Math.sin(t * Math.PI),
      base: 2, thick: 2.4, profile: round,
    });
  }
}

/** The web is a casting with a curved cross section. The thin outer roll,
 *  broad sweep and inner fold share a surface, including in the shadows.
 *  Both ends flare out into the rails. The short version folds into a boss. */
function casting(into: Relief, from: number, to: number, cy: number, narrow: boolean): void {
  const mid = (from + to) / 2;
  const span = to - mid;
  const height = 30;
  const box = { x0: from, y0: cy - height, x1: to, y1: cy + height };
  stamp(into, box, METAL.gold, (x, y, hit) => {
    const start = narrow ? 0 : 10;
    const t = Math.min(1, Math.max(0, (Math.abs(x - mid) - start) / (span - start)));
    const edge = (narrow ? 26 : 29) - 14 * Math.sqrt(1 - t * t);
    const d = Math.abs(y - cy);
    hit.d = d - edge;
    const valley = narrow ? 8 - 3 * t : 6 + 7.5 * (1 - t) ** 2;
    // Narrowing the channel at the frame turns the highlight up the side.
    const shoulder = (d - valley) / (edge - valley);
    const roll = Math.max(0, 1 - ((shoulder - 0.83) / 0.19) ** 2);
    const flute = Math.max(0, 1 - ((shoulder - 0.36) / 0.45) ** 2);
    const fold = Math.max(0, 1 - ((d - valley * 0.7) / (valley * 0.42)) ** 2);
    const hollow = 0.4 + 1.05 * (1 - t) + 0.34 * Math.cos(d * 0.4 + 2.7 * t);
    hit.z = hollow + 1.65 * roll + 1.9 * flute + (2.1 - t) * fold;
  });
}

/** A tall cut bezel steps down into a hollow, darkened face. */
function bezel(into: Relief, cx: number, cy: number): void {
  const box = { x0: cx - 18, y0: cy - 18, x1: cx + 18, y1: cy + 18 };
  // Parallel octagons keep a consistent bevel across the mitres.
  const radius = (x: number, y: number) => Math.max(x, y, (x + y) * Math.SQRT1_2);
  stamp(into, box, METAL.iron, (x, y, hit) => {
    const r = radius(Math.abs(x - cx), Math.abs(y - cy));
    hit.d = r - 17.2;
    hit.z = 4.3 + 1.1 * (r / 15) ** 3;
  });
  stamp(into, box, METAL.gold, (x, y, hit) => {
    const r = radius(Math.abs(x - cx), Math.abs(y - cy));
    const v = (r - 15.05) / 2.05;
    hit.d = Math.abs(v) * 2.05 - 2.05;
    const ridge = Math.max(0, 1 - Math.abs(v + 0.72) * 4.5);
    hit.z = 5.7 + 2.15 * (1 - Math.abs(v) ** 1.4) + 0.3 * v + 0.65 * ridge;
  });
}

/** The two flutes wrap round a diamond with four angled faces in combat. */
function stud(into: Relief, from: number, to: number, middle: number): void {
  const cx = (from + to) / 2;
  const box = { x0: from, y0: middle - 9, x1: to, y1: middle + 9 };
  const radius = (x: number, y: number) => Math.abs(x - cx) / 5.7 + Math.abs(y - middle) / 6.8;
  stamp(into, box, METAL.iron, (x, y, hit) => {
    hit.d = (radius(x, y) - 1.25) * 4;
    hit.z = 3.65;
  });
  stamp(into, box, METAL.jewel, (x, y, hit) => {
    const r = radius(x, y);
    hit.d = (r - 1) * 4;
    // Keep even the low tip of the tilted cut above the iron seat.
    hit.z = 4.8 + 3.15 * Math.max(0, 1 - r) - 0.16 * (x - cx);
  });
}

/** The frame of `groups` of slots in a row as a relief `wide` by `plan.tall` px of the art (`stripWide`, or a
 *  picture's own width a hair off it): each group in one frame, a stud across the gap from each to the next at half
 *  its height. */
export function sculptSlotStrip(groups: readonly number[], plan: StripPlan, k: number, wide?: number): Relief {
  const into = relief(wide ?? stripWide(groups, plan), plan.tall, k);
  let left = 0;
  groups.forEach((count, group) => {
    sculptGroup(into, left, count, plan);
    if (group > 0) {
      const a = left - plan.gap - NEAR, b = left + NEAR, cy = plan.tall / 2;
      casting(into, a, b, cy, !plan.book);
      fillets(into, a, b, cy, !!plan.book);
      if (plan.book) bezel(into, (a + b) / 2, cy);
      else stud(into, a, b, cy);
    }
    left += groupWide(count, plan) + plan.gap;
  });
  return into;
}
