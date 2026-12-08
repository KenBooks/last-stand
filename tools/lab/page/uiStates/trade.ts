// `lab ui`'s `trade` state (`../uiKit.ts` `Steps`): the trade window between two players (`../uiScreens.ts`).
import { closeTradeState, openTradeState, SCREEN_CANARY, screenShown, TRADE } from '../uiScreens';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 248,
  open: openTradeState,
  close: closeTradeState,
  check: (canary, lab) => screenShown('trade', TRADE, canary, lab),
  canary: caught(SCREEN_CANARY),
};
export default STATE;
