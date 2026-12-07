// Where a house of the village ends behind its cottage, for the checks that stand the hero behind one (`lab village`'s
// walk round each house, `village.ts`; the fog's reading at a back wall, `villageSight.ts`). A house is a cottage and
// the wing built onto its back, if it has one (`wingOf` in data/village.ts: the living room's behind the house of
// records since #1076). Both checks stood him a little behind cottage 0's own back wall, which is inside that wing
// now: the walk stopped at the wing's side 4.9 m short, and the fog's reading fell off the frame, in every run since.

/** A cottage as these read it: its size (a share of a cottage's depth), and the cottage it's a wing of, if one. */
export interface Built {
  size: number;
  wingOf?: number;
}

/** How far behind the middle of cottage `index` its house's back wall stands (m), every cottage `deep` before its
 *  size: its own back wall, or that of the wing built onto it, their walls meeting. */
export function houseBack(cottages: readonly Built[], index: number, deep: number): number {
  const wing = cottages.find((other) => other.wingOf === index);
  return (deep / 2) * cottages[index].size + (wing ? deep * wing.size : 0);
}

/** Whether cottage `index` is a house's wing: walked round and read with its house, never on its own. */
export function isWing(cottages: readonly Built[], index: number): boolean {
  return cottages[index].wingOf !== undefined;
}
