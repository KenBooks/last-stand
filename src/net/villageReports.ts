// Who in the village hears a hero's state report (`pl`), as a room of eight's traffic needs (#1521's review): every
// report to the partners near him in his place, one in `FAR_EVERY` to the others, none to those away fighting,
// whose games drop it. To everyone, eight games each heard seven at 20 a second: 1,120 reports a second a room.

/** a village partner away from this hero (in another place, or past `NEAR_M`) hears every this many of his reports */
export const FAR_EVERY = 4;
/** how near a village partner stands to hear every report (m): past it he sees this hero small, if at all */
export const NEAR_M = 60;

/** A partner as a village report's choice reads him. */
export interface Listener {
  id: string;
  /** in a portal group's fight */
  fighting: boolean;
  /** in another place than this hero's (`Player.away`), or not yet made (null: no copy of him yet) */
  away: boolean | null;
  /** where he stands, x and z */
  x: number;
  z: number;
}

/** The partners who hear report number `turn` from a hero at `x`, `z`. */
export function hearersOf(turn: number, x: number, z: number, partners: readonly Listener[]): Listener[] {
  const everyone = turn % FAR_EVERY === 0;
  return partners.filter((partner) => {
    if (partner.fighting) return false;
    if (everyone || partner.away === null) return true;
    return !partner.away && Math.hypot(partner.x - x, partner.z - z) <= NEAR_M;
  });
}
