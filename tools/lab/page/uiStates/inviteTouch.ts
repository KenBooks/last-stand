// `lab ui`'s `inviteTouch` state (`../uiKit.ts` `Steps`): a friend's invite over the village on touch, left to fade
// (`../uiInvite.ts`).
import { closeInvite, inviteChecked, openInvite, VILLAGE_CANARY } from '../uiInvite';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 165,
  open: (lab) => openInvite(lab, { touch: true }),
  close: closeInvite,
  check: (canary, lab) => inviteChecked(lab, 'inviteTouch', canary, 'fade'),
  canary: caught(VILLAGE_CANARY),
};
export default STATE;
