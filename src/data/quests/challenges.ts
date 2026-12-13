// Hollis offers the medallion on the first clear. One stone lights per distinct challenge across the slot.
import { CHALLENGE_IDS } from '../challenges';

const energyPerClear = 1;

export const CHALLENGE_REWARD = {
  title: 'The Marshal’s Medallion',
  giver: 'Brother Hollis',
  energyPerClear,
  rewardShort: `+${energyPerClear}% max energy for every hero per distinct challenge, up to +${energyPerClear * CHALLENGE_IDS.length}%`,
  rewardItem: 'The Marshal’s Medallion',
  /** its name where a line names it ("Hollis hands you ..."): its own article */
  rewardNamed: 'the Marshal’s Medallion',
} as const;
