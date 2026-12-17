// a part of the furniture's checks, chosen by its name (uiFurnitureKit.ts): the still's use filmed frame by frame
// for review, drunk from by F.
import { furnitureState } from '../furniture/uiFurnitureKit';
import type { Steps } from '../uiKit';
import { WALK_STOPPED, workshop } from '../furniture/uiFurnitureStill';

const STATE: Steps = furnitureState({
  order: 304,
  screen: '1152x648@1',
  run: (lab) => workshop(lab, true),
  canary: WALK_STOPPED,
});
export default STATE;
