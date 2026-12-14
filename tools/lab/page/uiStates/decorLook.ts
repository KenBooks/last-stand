// Odo's stand before a conversation, with both the close-up and its price card in view.
import { closeDecorState, DECOR_LOOK, openDecorLook, SCREEN_CANARY, screenShown } from '../uiScreens';
import { caught, type Steps } from '../uiKit';

const STATE: Steps = {
  order: 255,
  open: openDecorLook,
  close: closeDecorState,
  check: (canary, lab) => screenShown('decorLook', DECOR_LOOK, canary, lab),
  canary: caught(SCREEN_CANARY),
};
export default STATE;
