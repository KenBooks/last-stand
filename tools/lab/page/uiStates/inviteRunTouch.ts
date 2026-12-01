// `lab ui`'s `inviteRunTouch` state (`../uiKit.ts` `Steps`): a friend's invite in a run on touch, under the HUD's top
// and between the party's frames and the minimap, declined by N (`../uiInvite.ts`).
import { closeInvite, INVITE_CANARY, inviteChecked, openInvite } from '../uiInvite';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 547,
  inRun: true,
  open: (lab) => openInvite(lab, { touch: true }),
  close: closeInvite,
  check: (canary, lab) => inviteChecked(lab, 'inviteRunTouch', canary, 'decline'),
  canary: caught(INVITE_CANARY),
};
export default STATE;
