// (--class ranger) a part of the furniture's checks, chosen by its name (uiFurnitureKit.ts): the barn owl in its
// aviary filmed frame by frame for review (20 frames a second).
import { furnitureState, inHome, pieceHidden } from '../furniture/uiFurnitureKit';
import type { Steps } from '../uiKit';
import { aviaries } from '../furniture/uiFurnitureRooms';

const STATE: Steps = furnitureState({
  order: 312,
  screen: '950x950@1',
  run: (lab) => inHome(lab, () => aviaries(lab, true, ['barnOwl'])),
  canary: pieceHidden('missing perch action', 'barnOwl'),
});
export default STATE;
