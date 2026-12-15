// One step from each party page. Read only what the player has in the kit, including the card buttons' names.
import type { Lab } from './lab';
import { G } from '../../../src/state';
import { cells, part, sitDown } from './uiStates/wordwatch';

export function coopWordwatch(_lab: Lab, action: { sit?: boolean; go?: boolean; clue?: string; pick?: number; leave?: boolean; role?: number }) {
  if (action.sit) sitDown();
  if (action.role !== undefined) part('roles').querySelectorAll('button')[action.role].click();
  if (action.clue) {
    const field = part('word') as HTMLInputElement;
    field.value = action.clue;
    field.dispatchEvent(new Event('input', { bubbles: true }));
  }
  if (action.go) part('go').click();
  if (action.pick !== undefined) cells()[action.pick].click();
  if (action.leave) { part('leave').click(); part('end').click(); }
  return {
    here: G.arena.room === 'tavern',
    cards: cells().map(c => c.ariaLabel || ''),
    score: part('score').textContent,
    turn: part('turn').textContent,
    active: cells().filter(c => !c.disabled).length,
  };
}
