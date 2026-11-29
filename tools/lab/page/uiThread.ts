// What `lab ui`'s Attributes states heal the hero with: the mage's Lifethread, its beam begun on him and stepped by
// the skill's own frame (src/combat/skills/lifethread.ts) as his game steps it, so the panel reads what the game
// records of a heal coming in, never a figure the lab set; and what the beam should give him a second, worked out
// from the skill's data apart from what the game records.
import { G } from '../../../src/state';
import mage from '../../../src/data/classes/mage';
import lifethread, { threadHeal } from '../../../src/combat/skills/lifethread';
import type { SkillDef } from '../../../src/types';

/** the seconds the beam is held before it's read: past its ramp's most (4 s), so its rate holds still */
const HELD_SECONDS = 5;

/** the beam's state as the skill keeps it */
type ThreadState = ReturnType<typeof lifethread.start>;

/** A beam of Lifethread held on the hero: its skill as it's cast, and its state. */
export interface Thread {
  def: SkillDef;
  state: ThreadState;
}

/** Lifethread as the mage's data has it (any hero is healed by it: a partner's beam, in co-op). */
export function threadDef(): SkillDef {
  const def = mage.skills.find((skill) => skill.impl === 'lifethread');
  if (!def) throw new Error('lab: ui: the mage has no Lifethread');
  return def;
}

/** The beam stepped on for `seconds` of the game's frames, as the skill's channel ticks it. */
export function holdThread(thread: Thread, seconds: number): void {
  const frameSeconds = G.dt;
  if (!(frameSeconds > 0)) throw new Error('lab: ui: the game\'s frame has no length to step the beam by');
  const frames = Math.max(1, Math.round(seconds / frameSeconds));
  for (let frame = 0; frame < frames; frame++) lifethread.tick(G.player, thread.def, frameSeconds, thread.state);
}

/** A beam of `def` begun on the hero by himself (no ally before him) and held past its ramp's most. */
export function beginThread(def = threadDef()): Thread {
  const thread = { def, state: lifethread.start(G.player, def) };
  holdThread(thread, HELD_SECONDS);
  return thread;
}

/** The beam let go, its look taken away. */
export function endThread(thread: Thread): void {
  lifethread.stop(G.player, thread.def, thread.state);
}

/** What one beam of `def` held past its ramp's most gives the hero a second, from the skill's data. */
export function threadRate(def = threadDef()): number {
  const hero = G.player;
  const unramped = threadHeal(def, hero.stats.damagePct, hero.stats.maxLife);
  return unramped * (def.ramp?.most ?? 1);
}
