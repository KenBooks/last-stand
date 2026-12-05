// The light in the air's switch (`AIR.on`, src/engine/air.ts) where the commit has the air, and a switch of its own
// where it hasn't: an A/B copies the lab's page code into the other commit's tree, and a module imported by name
// that the tree hasn't got stops every command loading there.
type AirModule = typeof import('../../../src/engine/air');

const found = Object.values(import.meta.glob<AirModule>('../../../src/engine/air.ts', { eager: true }))[0];

/** The air's switch a measure turns it off and on by: the game's, or none drawn where the commit has no air. */
export const AIR_SWITCH: { on: number } = found?.AIR ?? { on: 0 };

/** The air's cells across the engine was last told: none where it's off, or where the commit has no air. */
export const airCellsTold = (): number => found?.AIR_TOLD.cells ?? 0;
