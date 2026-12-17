// a part of the furniture's checks, chosen by its name (uiFurnitureKit.ts): the spinet played: each strike by the
// pad of the finger the score names, wrists, thumbs and gaze held to a pianist's, the camera free to orbit, the
// keys let go as he stands.
import { furnitureState, inHome } from '../furniture/uiFurnitureKit';
import type { Steps } from '../uiKit';
import { recital, SPINET_UNSEATED } from '../furniture/uiFurnitureRecital';

const STATE: Steps = furnitureState({
  order: 306,
  screen: '840x840@1',
  run: (lab) => inHome(lab, () => recital(lab, 'check')),
  canary: SPINET_UNSEATED,
});
export default STATE;
