// `lab coop --scenarios marks` on each page (node/coopMarks.mjs): the guest's Glacial Nova cast in the run's
// countdown, and the frost mark each game lays for it (`fx/marks.ts`: a skill's visuals run on every game) read
// against where that game shows the guest.
import { G } from '../../../src/state';
import { MARKS, MARK_TUNE } from '../../../src/fx/marks';
import { bindKnown, skillNamed } from './cast';
import type { Lab } from './lab';

/** the skill cast, a mage's */
const SKILL = 'glacialNova';

/** The run held in its countdown, this game's hero made ready to cast Nova (none of its cooldown, energy full), and
 *  every mark this game lays shifted `shift` m east (the canary's). Returns the key it's cast with. */
export function coopMarksReady(_lab: Lab, { shift }: { shift: number }): { key: string } {
  const run = G.run;
  if (run) run.timer = 1e6;
  MARK_TUNE.shift = shift;
  bindKnown(SKILL);
  const { key } = skillNamed(SKILL);
  G.player.cooldowns.clear();
  G.player.energy = G.player.stats.maxEnergy;
  return { key };
}

/** What this game shows: its marks (their middles, x and z) and where it has the guest (its own hero on the guest's
 *  game, the partner's on the host's). */
export function coopMarksSeen(_lab: Lab, { guestIsMe }: { guestIsMe: boolean }): MarksSeen {
  const guest = guestIsMe ? G.player : G.players.find((player) => player !== G.player);
  const marks = MARKS.laid.map((laid) => ({ x: laid.numbers[0], z: laid.numbers[2] }));
  return { marks, guest: guest ? { x: guest.pos.x, z: guest.pos.z } : null };
}

/** A game's marks and the guest as it shows him (`coopMarksSeen`). */
export interface MarksSeen {
  marks: { x: number; z: number }[];
  guest: { x: number; z: number } | null;
}
