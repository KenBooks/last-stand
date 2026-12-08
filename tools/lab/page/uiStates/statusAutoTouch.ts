// `lab ui`'s `statusAutoTouch` state (`../uiKit.ts` `Steps`): `statusAuto` in touch mode (`../uiStatusAuto.ts`).
import { closeStatusAuto, openStatusAuto, statusAutoShown, ORDER_CANARY } from '../uiStatusAuto';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 542,
  inRun: true,
  open: (lab) => openStatusAuto(lab, true),
  close: closeStatusAuto,
  check: (canary, lab) => statusAutoShown(canary, true, lab),
  canary: caught(ORDER_CANARY),
};
export default STATE;
