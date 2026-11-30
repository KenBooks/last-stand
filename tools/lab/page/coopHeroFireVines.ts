// `lab coop --scenarios hero-fire`'s vines: a hero's Snarebloom Arrow catching his partner (game/friendlyFire.ts
// `snareAlly`, #1056; from the owner: "dont forget to root other players in coop too, length proportional to friendly
// fire %... and increase damage taken from foes as a fraction of 25%"). This game's hero's vines are told to the
// partner's game as the bloom tells them, and the partner's own game reads how long it holds him and how much more
// he takes from the foes meanwhile.
import { G } from '../../../src/state';
import type { Enemy } from '../../../src/entities/enemy';
import type { Lab } from './lab';

/** The friendly fire module's vines as the tree has them (main has none: the scenario then says so). */
interface Vines { snareAlly(foe: Enemy, seconds: number): boolean }
const modules = import.meta.glob<Vines>('../../../src/game/friendlyFire.ts', { eager: true });
const snareAlly = Object.values(modules)[0]?.snareAlly ?? null;

/** This game's hero's vines on his partner's stand-in for `seconds`, as a bloom that caught him tells them: whether
 *  the tree has them, and whether a stand-in was there to catch. */
export function coopHeroFireSnare(_lab: Lab, set: { seconds: number }): { known: boolean; caught: boolean } {
  if (!snareAlly) return { known: false, caught: false };
  const ally = G.enemies.find((foe) => foe.ally && foe.alive);
  return { known: true, caught: Boolean(ally && snareAlly(ally, set.seconds)) };
}

/** How long this game's own hero is still held by vines (s), and the extra share of the foes' damage he takes. */
export function coopHeroFireRooted(): { left: number; taken: number } {
  const hero = G.player as typeof G.player & { snaredShare?: number };
  return { left: Math.max(0, hero.rootedUntil - G.time), taken: hero.snaredShare ?? 0 };
}
