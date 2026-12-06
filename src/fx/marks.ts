// Marks laid on the ground (decals): frost, a scorch, a splash, a crack, a ring. The engine lays each onto the
// surfaces under it in its lit shader (Bulwark's marks.rs), so a mark is lit and shadowed as the ground it lies on,
// stops at a wall's foot and never lies on a hero or a foe (a body built of a kit: `engine/draws.ts`). This is the
// game's pool of them: each mark an effect of its own (`addEffect`), so it fades by the game's clock and goes with
// the run's effects; `engine/marks.ts` tells the engine of the pool as it changes. A skill's mark is laid on every
// game, as its other visuals are, so co-op shows it on both screens.
import { Color, type ColorRepresentation } from '../engine/api/index.ts';
import { addEffect } from './effects';
import { groundHeight } from '../world/ground';
import { tunable } from '../core/tuning';
import type { Effect } from '../types';

/** A mark's numbers, as the engine reads them (`marks::FLOATS` in Bulwark). */
export const MARK_FLOATS = 16;
/** The most marks the engine holds (`marks::MOST`). */
export const MARKS_MOST = 1024;
/** The shapes the engine makes, by kind (`marks::kind`). */
const KINDS = { scorch: 0, frost: 1, splash: 2, crack: 3, ring: 4 } as const;
export type MarkKind = keyof typeof KINDS;
/** The steps a fade is told to the engine in: each step bins the pool again there, so a fade of 2 s is 32 of them,
 *  not one a frame. */
const FADE_STEPS = 32;
/** For a harness (`lab marks`): the marks shown (0: none told, to read a frame without them), and every one laid
 *  this far off along x (m: its canary's mark beside where it landed). */
export const MARK_TUNE = tunable('marks', { shown: 1, shift: 0, follow: 1 });

/** How a mark follows the ground under it (`follow` 1; 0: its box at the ground under its middle alone, its
 *  canary): the floor sampled over its disc `samples` a side at most, `step` m apart at least; its box is stood
 *  halfway between the lowest and the highest and reaches both, at `full` of its half depth, where the shader still
 *  lays it whole (it fades from 0.6 to 1 of it), and `most` m up or down at the most. */
const FOLLOW = { samples: 40, step: 0.2, full: 0.55, most: 3 };

/** The middle (y) and half depth of a mark's box at (x, z), `size` across and `depth` deep on level ground: on a
 *  root's foot or a step's edge the ground under it falls or rises past its depth, and its far side went unlaid. */
function boxOver(x: number, z: number, y: number, size: number, depth: number): [number, number] {
  if (!MARK_TUNE.follow) return [y, depth];
  const radius = size / 2;
  const step = Math.max(FOLLOW.step, size / FOLLOW.samples);
  let low = y;
  let high = y;
  for (let east = -radius; east <= radius; east += step) {
    for (let south = -radius; south <= radius; south += step) {
      if (east * east + south * south > radius * radius) continue;
      const ground = groundHeight(x + east, z + south);
      low = Math.min(low, ground);
      high = Math.max(high, ground);
    }
  }
  low = Math.max(low, y - FOLLOW.most);
  high = Math.min(high, y + FOLLOW.most);
  const reach = (high - low) / 2 / FOLLOW.full;
  return reach > depth ? [(low + high) / 2, reach] : [y, depth];
}

export interface MarkOptions {
  kind?: MarkKind;
  /** across, m */
  size?: number;
  /** how far above and below the ground it reaches, m: a slope's rise across it, a step's */
  depth?: number;
  colour?: ColorRepresentation;
  /** how strongly it's laid, 0 to 1 */
  strength?: number;
  /** its colour times this added as light */
  glow?: number;
  /** seconds it lies, its fade the last of them */
  life?: number;
  fade?: number;
  /** laid on any face it reaches (a splash up a wall), not on what faces up alone */
  anyFace?: boolean;
}

interface Laid {
  numbers: Float32Array;
  effect: Effect & { gone: boolean };
}

/** The marks lying now, the oldest first, and a count bumped as any changes (the engine's side compares it). */
export const MARKS = { laid: [] as Laid[], changes: 0, most: 256 };

/** The most marks that lie at once at this quality level (`marks` in data/quality.ts): past it the oldest goes. */
export function setMarksMost(most: number): void {
  MARKS.most = Math.max(0, Math.min(MARKS_MOST, Math.floor(most)));
  while (MARKS.laid.length > MARKS.most) lift(MARKS.laid[0]);
}

function lift(laid: Laid): void {
  const at = MARKS.laid.indexOf(laid);
  if (at < 0) return;
  MARKS.laid.splice(at, 1);
  laid.effect.gone = true;
  MARKS.changes++;
}

/** A share of 0 to 1 from a place: the same on every game for a mark laid at the same place (its shape, its turn),
 *  where a random one would differ from screen to screen in co-op and from run to run in the lab. */
const share = (x: number, z: number, salt: number): number => {
  const value = Math.sin(x * 12.9898 + z * 78.233 + salt * 37.719) * 43758.5453;
  return value - Math.floor(value);
};

const colour = new Color();

/** The two looks the mesh decals had, as marks: soot (their texture's 0.85 of near black) and rime (Glacial Nova's). */
const SOOT = 0x08060a, RIME = 0xb8d6ee;

/** Where a mark is laid: on the ground under it. */
type Place = { x: number; y?: number; z: number };

interface Laying {
  /** across, m */
  size: number;
  life: number;
  /** how strongly it's laid, 0 to 1 of the look's full strength */
  opacity?: number;
  fade?: number;
}

/** Soot scorched into the ground: a blow, a blast, a fire's floor. */
export function scorchMark(pos: Place, { size, life, opacity = 1, fade }: Laying): Effect {
  return mark(pos, { kind: 'scorch', size, colour: SOOT, strength: 0.85 * opacity, life, fade });
}

/** Rime on the ground, faintly lit. */
export function frostMark(pos: Place, { size, life, opacity = 1, fade }: Laying): Effect {
  return mark(pos, { kind: 'frost', size, colour: RIME, strength: 0.45 * opacity, glow: 0.03, life, fade });
}

/** A mark laid at `pos` (on the ground under it), fading out over the end of its life. */
export function mark(pos: { x: number; y?: number; z: number }, options: MarkOptions = {}): Effect {
  const { kind = 'scorch', size = 2.5, depth = 0.6, strength = 1, glow = 0, life = 6, anyFace = false } = options;
  const fade = Math.min(options.fade ?? 1.5, life);
  const numbers = new Float32Array(MARK_FLOATS);
  colour.set(options.colour ?? 0x000000);
  const [middle, reach] = boxOver(pos.x, pos.z, Math.max(pos.y ?? 0, groundHeight(pos.x, pos.z)), size, depth);
  numbers.set([
    pos.x + MARK_TUNE.shift, middle, pos.z, share(pos.x, pos.z, 1) * Math.PI * 2,
    size / 2, size / 2, reach, KINDS[kind], colour.r, colour.g, colour.b, strength, glow, share(pos.x, pos.z, 2) * 97,
    anyFace ? 1 : 0, 0,
  ]);
  let time = 0;
  const effect = addEffect({
    gone: false,
    update(dt: number): boolean {
      if (effect.gone) return false;
      time += dt;
      const left = Math.min(1, (life - time) / fade);
      const told = left <= 0 ? 0 : strength * Math.ceil(left * FADE_STEPS) / FADE_STEPS;
      if (told !== numbers[11]) {
        numbers[11] = told;
        MARKS.changes++;
      }
      return time < life;
    },
    dispose() { lift(laid); },
  });
  const laid: Laid = { numbers, effect };
  if (MARKS.most <= 0) {
    effect.gone = true;
    return effect;
  }
  MARKS.laid.push(laid);
  MARKS.changes++;
  while (MARKS.laid.length > MARKS.most) lift(MARKS.laid[0]);
  return effect;
}
