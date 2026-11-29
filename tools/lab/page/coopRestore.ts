// `lab coop --scenarios restore`: Continue after a wave makes every hero whole on his own game (node/coopRestore.mjs
// drives it; from the owner: "when player presses continue, supposed to heal them to 100%... and reset all cooldowns
// of all skills"). Each game wounds its own hero and puts every skill he knows on a cooldown before the party
// continues, then says what is left of both once the next wave's countdown has begun.
import { G } from '../../../src/state';

/** the seconds every known skill is put on before Continue: longer than any wait of the scenario */
const WOUND_COOLDOWN = 60;
/** the share of his Health the hero is left with */
const WOUND_LIFE = 0.3;

/** This game's own hero after the Continue: his Health against its most, and the skills still cooling down. */
export interface RestoreSeen {
  life: number;
  maxLife: number;
  /** each skill still on a cooldown, with the seconds left */
  cooling: { id: string; left: number }[];
  /** the skills he knows, every one of which was put on a cooldown */
  known: number;
}

/** This game's own hero hurt to 30% of his Health and every skill he knows (gear's and draughts' too) cooling. */
export function coopWound(): void {
  const player = G.player;
  player.life = player.stats.maxLife * WOUND_LIFE;
  for (const id of player.known.keys()) player.cooldowns.set(id, WOUND_COOLDOWN);
}

/** What this game shows of its own hero now. */
export function coopRestoreSeen(): RestoreSeen {
  const player = G.player;
  const cooling = [...player.cooldowns].filter(([, left]) => left > 0).map(([id, left]) => ({ id, left }));
  return { life: player.life, maxLife: player.stats.maxLife, cooling, known: player.known.size };
}
