// `lab ui`'s `inspectTouch` state (`../uiKit.ts` `Steps`): a partner inspected in the village, on touch
// (`../uiInspect.ts`).
import { ASK_CANARY, closeInspectState, INSPECT_CANARY, inspectShown, openInspectState } from '../uiInspect';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 297,
  open: (lab) => openInspectState(lab, true),
  close: closeInspectState,
  check: (canary, lab) => inspectShown(lab, 'inspectTouch', canary),
  canary: caught(INSPECT_CANARY, ASK_CANARY),
};
export default STATE;
