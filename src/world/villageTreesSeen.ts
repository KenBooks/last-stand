// Where the village's trees stand, as its build placed them (world/village.ts `treeSpots`), for the minimap to draw
// their crowns (ui/villageMinimap.ts): the groves inside the palisade and the wood round it.

/** A tree as the minimap shows it: where it stands and its crown's radius (m). */
export interface TreeSeen { x: number; z: number; crown: number }

/** the village's trees, empty until the village is built */
export const villageTrees: TreeSeen[] = [];

/** Keeps where the village's trees stand, each crown about two fifths of its height across its radius. */
export function seeVillageTrees(spots: readonly { x: number; z: number; height: number }[]): void {
  villageTrees.length = 0;
  for (const spot of spots) villageTrees.push({ x: spot.x, z: spot.z, crown: spot.height * 0.3 });
}
