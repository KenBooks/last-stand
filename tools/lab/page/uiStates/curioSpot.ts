// `lab ui`'s `curioSpot` state (`../uiKit.ts` `Steps`): a display spot's card, in the hero's house (`../uiScreens.ts`).
import { closeCurioSpotState, CURIO_SPOT, openCurioSpotState, SCREEN_CANARY, screenShown } from '../uiScreens';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 243,
  open: openCurioSpotState,
  close: closeCurioSpotState,
  check: (canary, lab) => screenShown('curioSpot', CURIO_SPOT, canary, lab),
  canary: caught(SCREEN_CANARY),
};
export default STATE;
