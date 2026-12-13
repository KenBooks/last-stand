// Each player's own sight radius, set before the frame's sight rays are cast.
import { G } from '../state';
import { challengeRules } from '../game/warTable';
import { seeWithin } from '../core/sight';
import { driftMist } from '../core/mist';

/** The frame's veil as the run's challenge has it: called each frame. */
export function updateChallengeVeil(): void {
  const rules = G.mode === 'run' ? challengeRules() : null;
  if (rules?.sight) driftMist(G.time);
  seeWithin(rules?.sight ?? null);
}
