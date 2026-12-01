// `lab ui`'s `inviteTouch` state (`../uiKit.ts` `Steps`): a friend's invite over the village on touch, left to fade
// (`../uiInvite.ts`).
import { closeInvite, inviteChecked, openInvite } from '../uiInvite';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 165,
  open: (lab) => openInvite(lab, { touch: true }),
  close: closeInvite,
  check: (canary, lab) => inviteChecked(lab, 'inviteTouch', canary, 'fade'),
};
export default STATE;
