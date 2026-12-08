// `lab ui`'s `inProgress` state (`../uiKit.ts` `Steps`): Game in progress, a party's run met by a joiner
// (`../uiScreens.ts`).
import { closeInProgressState, IN_PROGRESS, openInProgressState, SCREEN_CANARY, screenShown } from '../uiScreens';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 246,
  open: openInProgressState,
  close: closeInProgressState,
  check: (canary, lab) => screenShown('inProgress', IN_PROGRESS, canary, lab),
  canary: caught(SCREEN_CANARY),
};
export default STATE;
