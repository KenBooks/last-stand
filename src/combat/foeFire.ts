// Foes' friendly fire as the room has it (`FRIENDLY_FIRE`; from the owner: "add enemy friendly fire slider too...
// will default to 100%"): the share of a foe's bolt or slam another foe takes, set by a co-op room's host on
// Play together's create page and told with the welcome (every game's bolts meet foes as their own screen shows
// them) and to the fight's server (where the fight is simulated). Solo, and once out of a room, it is the default.
// None (0) is none at all: bolts fly through foes, slams pass them, and shooters fire through each other.
import { FRIENDLY_FIRE } from '../data/balance';

/** The room's share of a foe's hit that another foe takes (0: none). */
export const foeFire = { share: FRIENDLY_FIRE.share };

/** The share kept to its range and steps, whatever a host, a welcome or a fight's start says. */
export function foeFireShare(asked: unknown): number {
  if (typeof asked !== 'number' || !Number.isFinite(asked)) return FRIENDLY_FIRE.share;
  const held = Math.max(FRIENDLY_FIRE.least, Math.min(FRIENDLY_FIRE.most, asked));
  return Math.round(held / FRIENDLY_FIRE.step) * FRIENDLY_FIRE.step;
}

/** Whether foes strike each other at all. */
export const foesFire = (): boolean => foeFire.share > 0;
