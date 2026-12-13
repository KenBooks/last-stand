// Touch controls beside Odo's stand.
import { closeDecorState, DECOR_LOOK, openDecorLook, SCREEN_CANARY, screenShown } from '../uiScreens';
import { caught, type Steps } from '../uiKit';
import { touchMode } from '../uiTouch';

const STATE: Steps = {
  order: 255,
  async open(lab) {
    await openDecorLook(lab);
    await touchMode(lab);
  },
  close: closeDecorState,
  check: (canary, lab) => screenShown('decorLookTouch', DECOR_LOOK, canary, lab),
  canary: caught(SCREEN_CANARY),
};
export default STATE;
