// `lab ui`'s `curios` state (`../uiKit.ts` `Steps`): the curios' placement menu, in the hero's house
// (`../uiScreens.ts`).
import { closeCuriosState, CURIOS, openCuriosState, SCREEN_CANARY, screenShown } from '../uiScreens';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 242,
  open: openCuriosState,
  close: closeCuriosState,
  check: (canary, lab) => screenShown('curios', CURIOS, canary, lab),
  canary: caught(SCREEN_CANARY),
};
export default STATE;
