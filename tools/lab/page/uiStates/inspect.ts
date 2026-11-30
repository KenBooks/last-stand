// `lab ui`'s `inspect` state (`../uiKit.ts` `Steps`): a partner inspected in the village (`../uiInspect.ts`).
import { ASK_CANARY, closeInspectState, INSPECT_CANARY, inspectShown, openInspectState } from '../uiInspect';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 296,
  open: (lab) => openInspectState(lab, false),
  close: closeInspectState,
  check: (canary, lab) => inspectShown(lab, 'inspect', canary),
  canary: caught(INSPECT_CANARY, ASK_CANARY),
};
export default STATE;
