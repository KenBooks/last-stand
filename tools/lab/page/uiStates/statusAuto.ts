// `lab ui`'s `statusAuto` state (`../uiKit.ts` `Steps`): autopickup's mark among a fight's status effects, from
// Victor's review of #1135: "If there is a skills bar, should it as a status effect, same style, same place. First
// icon, then other effects" (`../uiStatusAuto.ts`).
import { closeStatusAuto, openStatusAuto, statusAutoShown, ORDER_CANARY } from '../uiStatusAuto';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 341,
  inRun: true,
  open: (lab) => openStatusAuto(lab, false),
  close: closeStatusAuto,
  check: (canary, lab) => statusAutoShown(canary, false, lab),
  canary: caught(ORDER_CANARY),
};
export default STATE;
