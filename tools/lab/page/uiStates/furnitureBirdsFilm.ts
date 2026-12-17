// (--class ranger) a part of the furniture's checks, chosen by its name (uiFurnitureKit.ts): the macaw and the
// blue tit in their aviaries filmed frame by frame for review (20 frames a second), each house in turn (the owl is
// `furnitureOwlFilm`: the three are too many pictures for one state).
import { furnitureState, inHome, pieceHidden } from '../furniture/uiFurnitureKit';
import type { Steps } from '../uiKit';
import { aviaries } from '../furniture/uiFurnitureRooms';

const STATE: Steps = furnitureState({
  order: 319,
  screen: '940x940@1',
  run: (lab) => inHome(lab, () => aviaries(lab, true, ['macaw', 'blueTit'])),
  canary: pieceHidden('missing perch action', 'macaw'),
});
export default STATE;
