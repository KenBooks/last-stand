// `lab ui`'s `drink` state (`../uiKit.ts` `Steps`): the ale's buttons and its boost's line (`../uiScreens.ts`).
import { closeDrinkState, DRINK, openDrinkState, SCREEN_CANARY, screenShown } from '../uiScreens';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 245,
  open: openDrinkState,
  close: closeDrinkState,
  check: (canary, lab) => screenShown('drink', DRINK, canary, lab),
  canary: caught(SCREEN_CANARY),
};
export default STATE;
