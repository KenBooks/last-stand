// a part of the furniture's checks, chosen by its name (uiFurnitureKit.ts): every piece of furniture, the starter
// set too, pictured still in one light, none missing; then the stash chest moved: shut, full, opened by E at its
// new stand, emptied.
import { furnitureState, pieceHidden } from '../furniture/uiFurnitureKit';
import type { Steps } from '../uiKit';
import { catalogue } from '../furniture/uiFurniturePieces';

const STATE: Steps = furnitureState({
  order: 311,
  screen: '1000x1000@1',
  run: (lab, found) => catalogue(lab, found),
  canary: pieceHidden('Missing delivery: bed', 'bed'),
});
export default STATE;
