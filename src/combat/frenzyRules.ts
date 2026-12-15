// The Frenzy's rules as plain numbers (combat/frenzy.ts applies them to a hero), kept free of the game's state so the
// lab's unit tests hold them (tools/lab/test/frenzyRules.test.mjs): what a skill's cooldown is at his Frenzy, and what
// a foe's blow taken adds to it.
import { FRENZY } from '../data/balance.ts';
import type { SkillDef } from '../types';
import type { EnemyAttack } from './damage';

/** Whether `frenzy` stacks is a full Frenzy: the cap outside Unchained, which goes on past it. */
export const frenzyFull = (frenzy: number): boolean => frenzy >= FRENZY.cap;

/** How many times his Health Regeneration (his gear's in it) he has at `frenzy` stacks: `FRENZY.regen` more at a full
 *  Frenzy, `regenUnchained` more at Unchained's most while it runs (`unchained`). */
export function regenAt(frenzy: number, unchained: boolean): number {
  if (unchained && frenzy >= FRENZY.unchained) return 1 + FRENZY.regenUnchained;
  return frenzyFull(frenzy) ? 1 + FRENZY.regen : 1;
}

/** The cooldown a cast of `def` starts at `frenzy` stacks, `cdr` % of it taken off: none for a skill free at a full
 *  Frenzy (Bloodrush) cast at one. */
export function cooldownFor(def: SkillDef, frenzy: number, cdr: number): number {
  if (def.freeAtFullFrenzy && frenzyFull(frenzy)) return 0;
  return def.fixedCooldown ? def.cooldown : def.cooldown * (1 - cdr / 100);
}

/** The Energy a cast of `def` costs after `over` casts of it one after another, none of them a whole cooldown after the
 *  one before: its cost, times `overCooldownCost` for each (Bloodrush's 22, 44, 88, 176 at a full Frenzy). */
export const costFor = (def: SkillDef, over: number): number => def.cost * (def.overCooldownCost ?? 1) ** over;

/** The cooldown left on `def` at `frenzy` stacks, `left` s of it running: none while a full Frenzy frees it. */
export const cooldownLeftFor = (def: SkillDef | undefined, frenzy: number, left: number): number =>
  (def?.freeAtFullFrenzy && frenzyFull(frenzy) ? 0 : left);

/**
 * The foes' attacks that bite again and again while he stands in them (a pool of fire, a cloud, the choir's ring, a
 * bramble): each bite is a tick of one attack, not a blow of its own, and builds no Frenzy. Every other attack's
 * hit is a blow (a strike, a slam, a bolt, a charge, a burst landing).
 */
export const LINGERING: ReadonlySet<string> = new Set<EnemyAttack>([
  'burn', 'fire', 'burning', 'thorns', 'spores', 'bramble', 'poison', 'choir',
]);

/** Whether a foe's `attack` landing on him is a blow (none known: one), not a lingering attack's tick. */
export const blowCounts = (attack?: string): boolean => attack === undefined || !LINGERING.has(attack);

/**
 * The stacks he has after a foe's blow lands on him (`attack`, none known: a blow): one more, whatever it dealt (a
 * blow blocked, warded or brought to nothing counts as one that tore him open), up to `cap`; nothing for a hero who
 * doesn't fight with Frenzy (`builds`) or a lingering attack's tick.
 */
export function frenzyAfterBlow(frenzy: number, cap: number, builds: boolean, attack?: string): number {
  if (!builds || !blowCounts(attack)) return frenzy;
  return Math.max(frenzy, Math.min(cap, frenzy + 1));
}
