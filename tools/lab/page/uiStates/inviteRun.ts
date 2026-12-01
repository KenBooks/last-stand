// `lab ui`'s `inviteRun` state (`../uiKit.ts` `Steps`): a friend's invite in a run, by the mouse, under the HUD's top,
// accepted by Y for the run's end (`../uiInvite.ts`).
import { closeInvite, INVITE_CANARY, inviteChecked, openInvite } from '../uiInvite';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 545,
  inRun: true,
  open: (lab) => openInvite(lab, { touch: false }),
  close: closeInvite,
  check: (canary, lab) => inviteChecked(lab, 'inviteRun', canary, 'accept'),
  canary: caught(INVITE_CANARY),
};
export default STATE;
