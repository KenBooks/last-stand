// `lab coop --scenarios hero-fire`'s page side: a hit of a known size dealt to a partner's stand-in (game/
// friendlyFire.ts) by this game's own hero, as a skill's `hitEnemy` hands it on (its roll left out, so the size is
// known), and what the partner's game took of it. Held in the run's countdown, where no foe stands to hurt either hero.
import { G } from '../../../src/state';
import { mine } from '../../../src/game/stats';
import type { Lab } from './lab';

/** The friendly fire module as the tree has it (main has none: the scenario then says so). */
interface HeroFire { heroFire: { share: number } }
const modules = import.meta.glob<HeroFire>('../../../src/game/friendlyFire.ts', { eager: true });
const heroFire = Object.values(modules)[0]?.heroFire ?? null;

/** The run's countdown held, so no wave comes while the hits are read (the host's: the guests follow its word). */
export function coopHeroFireHold(): { held: boolean; share: number | null } {
  const run = G.run;
  if (run) run.timer = 1e6;
  return { held: run?.phase === 'countdown', share: heroFire?.share ?? null };
}

/** The room's share as this game has it, set (the canary's: the whole of a hit taken, as with no share at all). */
export function coopHeroFireShare(_lab: Lab, set: { share: number }): void {
  if (heroFire) heroFire.share = set.share;
}

/** A non-critical arcane hit of `amount` on the partner's stand-in, dealt by this game's own hero; and the foes the
 *  run counts meanwhile (the stand-in must be none of them). */
export function coopHeroFireDeal(_lab: Lab, set: { amount: number }): { dealt: boolean; counted: number } {
  const ally = G.enemies.find((foe) => foe.ally && foe.alive && !foe.invulnerable);
  const counted = G.enemies.filter((foe) => foe.alive && !foe.ally).length;
  if (!ally) return { dealt: false, counted };
  ally.takeDamage(set.amount, { type: 'arcane', by: G.player });
  return { dealt: true, counted };
}

/** What this game's hero took since the run began, and what bears on a hit's share of it. */
export function coopHeroFireTaken(): { taken: number; maxLife: number; resist: number; alive: boolean } {
  const hero = G.player;
  if (hero.ward) throw new Error('lab: a ward on the hero would take the friendly hit');
  return { taken: mine.taken, maxLife: hero.stats.maxLife, resist: hero.stats.resist, alive: hero.alive };
}
