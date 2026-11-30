// `lab ui`'s `statusTouch` state (`../uiKit.ts` `Steps`): the status row in touch mode, under the bars at the top,
// the vines' tooltip opened by a tap (`../uiStatus.ts`).
import { closeStatus, openStatus, statusShown, STATUS_CANARIES } from '../uiStatus';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 535,
  inRun: true,
  open: (lab) => openStatus(lab, true),
  close: closeStatus,
  check: (canary, lab) => statusShown(canary, true, lab),
  canary: caught(STATUS_CANARIES.status, STATUS_CANARIES.words),
};
export default STATE;
