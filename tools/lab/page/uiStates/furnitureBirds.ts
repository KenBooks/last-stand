// (--class ranger) a part of the furniture's checks, chosen by its name (uiFurnitureKit.ts): the macaw, the blue
// tit and the barn owl each in its aviary: wing raised now and then, bill opened, head turned, the blue tit
// hopping.
import { furnitureState, inHome, pieceHidden } from '../furniture/uiFurnitureKit';
import type { Steps } from '../uiKit';
import { aviaries } from '../furniture/uiFurnitureRooms';

const STATE: Steps = furnitureState({
  order: 318,
  screen: '860x860@1',
  run: (lab) => inHome(lab, () => aviaries(lab, false)),
  canary: pieceHidden('missing perch action', 'macaw'),
});
export default STATE;
