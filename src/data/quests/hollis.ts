// Hollis's lost-parchment scavenger hunt (issue #929): pure tuning data, no behaviour.
// Ten parchments scattered round the village and its houses' rooms; find them all and
// the House of Records' shelf bears Hollis's Circlet: +2% movement speed, every hero, forever.
import type { RoomId } from '../houses';

export interface ParchmentSpot {
  id: string;
  /** short hint Hollis gives (never a coordinate dump: a place as the village names it) */
  hint: string;
  /** where it lies: the village, or a house's room (its frame, x across, z back(-) to door(+)) */
  room?: RoomId;
  at: [number, number];
}

/** the ten, in a fixed order (the tracker's count is of these: collected of ten) */
export const PARCHMENTS: readonly ParchmentSpot[] = [
  { id: 'fountain', hint: 'where the water remembers', at: [2.2, 6.2] },
  { id: 'notice', hint: 'beside the board that teaches', at: [-7.4, -1.2] },
  { id: 'campfire', hint: 'where parties gather', at: [-8.0, 9.2] },
  { id: 'yardgate', hint: 'by the yard where shades spar', at: [6.75, 8.25] },
  { id: 'cryptway', hint: 'on the road to the crypt', at: [16.0, -6.4] },
  { id: 'forestway', hint: 'on the road to the thornwood', at: [-15.2, 5.4] },
  { id: 'hallstair', hint: 'at the foot of the great stair', at: [2.2, -5.7] },
  { id: 'library', hint: 'among Hollis’s own shelves', room: 'library', at: [3.4, -2.2] },
  { id: 'records', hint: 'where the ledgers sleep', room: 'records', at: [-2.6, 0.6] },
  { id: 'tavern', hint: 'behind Bertram’s bar', room: 'tavern', at: [1.8, -1.4] },
];

export const HOLLIS_QUEST = {
  id: 'hollis-parchment',
  title: 'Hollis’s Lost Parchments',
  giver: 'Brother Hollis',
  need: 10,
  rewardShort: '+2% movement speed, every hero, forever',
  rewardItem: 'Hollis’s Circlet',
  blurb: 'Ten pages torn from the charters lie scattered round the village and its houses. Bring them all home.',
} as const;
