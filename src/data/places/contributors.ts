// The contributors' board beside the crypt's road, across the square from the notice board: the game's biggest
// contributors (data/contributors.ts), each told of by (E) Inspect, their links opened from there (from the owner:
// "people can read more details and nav to their socials via (E) Inspect"). Its spot, and its object, what the hero
// walks to and uses (its use, `contributors`, is registered by its owner, ui/screens/contributors/contributors.ts).
// Read by data/village.ts with every other place's file in this folder; built by world/places/contributors.ts.
import type { VillageObject } from '../village';
import { grown } from '../villageGrown';

/** the board's middle, and the way it faces (rad about y: 0 faces +z): on the crypt road's north side, facing the
 *  road and the square, as the notice board faces the Thornwood's */
export const BOARD = (() => {
  const [x, z] = grown([8.6, -4.6]);
  return { x, z, facing: -0.45 };
})();

/** Its object, made as data/village.ts lists every place's. */
export const place = (): VillageObject => ({
  id: 'contributors', use: 'contributors', at: [BOARD.x, BOARD.z], reach: 2.4,
  stand: [BOARD.x + Math.sin(BOARD.facing) * 1.4, BOARD.z + Math.cos(BOARD.facing) * 1.4], label: 1.45, tall: 2.7,
  name: 'Contributors', verb: 'Inspect',
});
