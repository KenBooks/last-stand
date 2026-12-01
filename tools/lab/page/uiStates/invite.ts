// `lab ui`'s `invite` state (`../uiKit.ts` `Steps`): a friend's invite over the village, by the mouse, declined by N
// (`../uiInvite.ts`).
import { closeInvite, inviteChecked, openInvite, VILLAGE_CANARY } from '../uiInvite';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 160,
  open: (lab) => openInvite(lab, { touch: false }),
  close: closeInvite,
  check: (canary, lab) => inviteChecked(lab, 'invite', canary, 'decline'),
  canary: caught(VILLAGE_CANARY),
};
export default STATE;
