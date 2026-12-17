// a part of the furniture's checks, chosen by its name (uiFurnitureKit.ts): the order placed, then the loft toured
// and its bed swapped for each of four, undone and done again.
import { furnitureState, pieceHidden } from '../furniture/uiFurnitureKit';
import type { Steps } from '../uiKit';
import { playOrder } from '../furniture/uiFurnitureOrder';

const STATE: Steps = furnitureState({
  order: 291,
  screen: '1024x640@1',
  run: (lab, found) => playOrder(lab, found, { tour: true }),
  canary: pieceHidden('Bed swap failed', 'moonBed'),
});
export default STATE;
