// `lab ui`'s `onlineRun` state (`../uiKit.ts` `Steps`): a friend come online in a solo run, by the mouse, under the
// HUD's top, Y keeping the invite for the run's end (`../uiInvite.ts`).
import { closeInvite, INVITE_CANARY, inviteChecked, openInvite } from '../uiInvite';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 546,
  inRun: true,
  open: (lab) => openInvite(lab, { touch: false, kind: 'online' }),
  close: closeInvite,
  check: (canary, lab) => inviteChecked(lab, 'onlineRun', canary, 'accept', 'online'),
  canary: caught(INVITE_CANARY),
};
export default STATE;
