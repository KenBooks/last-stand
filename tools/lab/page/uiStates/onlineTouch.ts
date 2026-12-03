// `lab ui`'s `onlineTouch` state (`../uiKit.ts` `Steps`): a friend come online over the village, on touch, left to
// fade after its 8 s (`../uiInvite.ts`).
import { closeInvite, inviteChecked, openInvite, VILLAGE_CANARY } from '../uiInvite';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 167,
  open: (lab) => openInvite(lab, { touch: true, kind: 'online' }),
  close: closeInvite,
  check: (canary, lab) => inviteChecked(lab, 'onlineTouch', canary, 'fade', 'online'),
  canary: caught(VILLAGE_CANARY),
};
export default STATE;
