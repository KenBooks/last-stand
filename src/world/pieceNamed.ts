// The stage of a room's build a piece of it ran in, by name (#1522): each stage names itself as it begins
// (`pieceIn`), and `stepsOf` (houses.ts) keeps each piece's stages beside its time (`PIECES_NAMED`). A harness's
// (`lab ui --states roomsHeld`): a piece over a frame is told by its stages, where the profile reads whole frames and
// a piece inside one is never told apart.

/** the stage the build is in now */
export const PIECE = { now: '' };

/** The build's stage named `name` from here on. */
export function pieceIn(name: string): void {
  PIECE.now = name;
}
