// `lab ui`'s `merchant` state (`../uiKit.ts` `Steps`): Odo's trade (`../uiScreens.ts`).
import { closeMerchantState, MERCHANT, openMerchantState, SCREEN_CANARY, screenShown } from '../uiScreens';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 247,
  open: openMerchantState,
  close: closeMerchantState,
  check: (canary, lab) => screenShown('merchant', MERCHANT, canary, lab),
  canary: caught(SCREEN_CANARY),
};
export default STATE;
