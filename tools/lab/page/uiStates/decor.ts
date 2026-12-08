// `lab ui`'s `decor` state (`../uiKit.ts` `Steps`): a curio's buy card, in Odo's shop (`../uiScreens.ts`).
import { closeDecorState, DECOR_BUY, openDecorState, SCREEN_CANARY, screenShown } from '../uiScreens';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 244,
  open: openDecorState,
  close: closeDecorState,
  check: (canary, lab) => screenShown('decor', DECOR_BUY, canary, lab),
  canary: caught(SCREEN_CANARY),
};
export default STATE;
