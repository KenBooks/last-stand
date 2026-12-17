// Pip built with the tavern's room: his cage on the east wall and his body in it, as a worker builds the room (#1506).
// What moves him and lets him sing is the page's (`finchFlight` in hearthfinch.ts, set going by the tavern's life,
// world/roomLives/tavern.ts): it reads the game's state and plays sounds, which a worker has none of.
import type { Node } from '../engine/api/index.ts';
import { birdhouse, PERCH } from './finchCage';
import { plumage } from './finchPlumage';
import type { Mats } from './rooms';

/** Pip's parts that move, as built. */
export type FinchParts = ReturnType<typeof plumage>;

/** Pip's cage hung on the east wall's frame `east`, `along` it, and Pip in it on his perch: his parts that move. */
export function buildFinch(east: Node, M: Mats, along: number): FinchParts {
  const cage = birdhouse(east, M, along);
  return plumage(cage, PERCH);
}
