// A saved Homestead that fails its check on load (the review of #1463): a later change to the room can leave one
// piece clashing with a fixed box. That piece is put away and the rest of the plan kept; refused whole, every
// placement and the finishes were lost, and the next Save wrote the default house over them.
import { readLayout, READ_LAYOUT, problem } from '../../../../src/furniture/game/furniture';
import type { Layout } from '../../../../src/furniture/data/furniture';
import { caught, type Found, type Planted, type Steps } from '../uiKit';

/** The War Table stood on the stairs, where Arrange refuses it; the drawers stored; a finish chosen. */
const CLASHING: Layout = {
  war: { x: -1.4, z: 0, turn: 0 },
  drawers: { x: 4.34, z: -2.3, turn: 0, stored: true },
  palette: { floor: 1 },
};
const LOAD_CANARY: Planted = { name: 'Lost the whole plan', what: 'a failing plan refused whole (READ_LAYOUT off)' };

/** Reads the clashing plan back and says what was kept. */
function readClashing(found: Found): void {
  if (!problem(CLASHING, false)) throw new Error('arrangeLoad: the planted plan passes its check, so tests nothing');
  if (readLayout(CLASHING, 'exact')) found.problems.push('A named layout silently dropped a piece');
  const kept = readLayout(structuredClone(CLASHING));
  if (!kept) {
    found.problems.push('Lost the whole plan for one clashing piece');
    return;
  }
  found.lines.push(`kept: ${Object.keys(kept).sort().join(', ')}`);
  if (kept.war && !kept.war.stored) found.problems.push('Kept the War Table on the stairs');
  if (!kept.drawers?.stored) found.problems.push('Lost the stored drawers');
  if (kept.palette?.floor !== 1) found.problems.push('Lost the chosen floor');
  if (problem(kept, false)) found.problems.push('Kept a plan that fails: ' + problem(kept, false));
}

const STATE: Steps = {
  order: 284,
  open() {},
  check(canary) {
    const found: Found = { lines: [], problems: [] };
    READ_LAYOUT.pieceByPiece = !canary;
    try {
      readClashing(found);
    } finally {
      READ_LAYOUT.pieceByPiece = true;
    }
    return found;
  },
  close() {},
  canary: caught(LOAD_CANARY),
};
export default STATE;
