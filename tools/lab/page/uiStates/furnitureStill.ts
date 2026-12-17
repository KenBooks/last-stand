// a part of the furniture's checks, chosen by its name (uiFurnitureKit.ts): the baker's counter and the tide
// globe, then the still used by E: the cup filled, carried and drunk by Drink, and the walk made again with empty
// hands to tell the gait from the carry.
import { furnitureState } from '../furniture/uiFurnitureKit';
import type { Steps } from '../uiKit';
import { WALK_STOPPED, workshop } from '../furniture/uiFurnitureStill';

const STATE: Steps = furnitureState({
  order: 303,
  screen: '960x544@1',
  run: (lab) => workshop(lab, false),
  canary: WALK_STOPPED,
});
export default STATE;
