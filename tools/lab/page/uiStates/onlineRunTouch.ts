// `lab ui`'s `onlineRunTouch` state (`../uiKit.ts` `Steps`): a friend come online in a run, on touch, under the HUD's
// top, let go by N (`../uiInvite.ts`).
import { closeInvite, INVITE_CANARY, inviteChecked, openInvite } from '../uiInvite';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 548,
  inRun: true,
  open: (lab) => openInvite(lab, { touch: true, kind: 'online' }),
  close: closeInvite,
  check: (canary, lab) => inviteChecked(lab, 'onlineRunTouch', canary, 'decline', 'online'),
  canary: caught(INVITE_CANARY),
};
export default STATE;
