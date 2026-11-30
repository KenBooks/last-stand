// `lab ui`'s `status` state (`../uiKit.ts` `Steps`): the run's status row over the health bar with three vines holding
// the hero, his ward up and the ale in him (`../uiStatus.ts`).
import { closeStatus, openStatus, statusShown, STATUS_CANARIES } from '../uiStatus';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 335,
  inRun: true,
  open: (lab) => openStatus(lab, false),
  close: closeStatus,
  check: (canary, lab) => statusShown(canary, false, lab),
  canary: caught(STATUS_CANARIES.status, STATUS_CANARIES.words),
};
export default STATE;
