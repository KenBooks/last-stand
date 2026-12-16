// Wordwatch at the Ember & Oak. The Wisp draws four pairs, with decoys from other families.
import { THEMES } from './wordwatchWords.ts';

// Only the concrete groups have practice clues. Never deal the clue itself.
export const FAMILIES = THEMES.filter(row => row.length >= 9)
  .map(([name, ...words]) => [name, ...words.filter(w => w !== name.toLowerCase())]);

export const SEALS = { sun: 'Sun', moon: 'Moon', fog: 'Fog', crow: 'Crow' } as const;
export const GOAL = 8;
export const DAWN = 6;
export const SIDE = 5;
