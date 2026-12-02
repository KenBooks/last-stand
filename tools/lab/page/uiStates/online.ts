// `lab ui`'s `online` state (`../uiKit.ts` `Steps`): a friend come online over the village, by the mouse, let go by
// N (`../uiInvite.ts`).
import { closeInvite, inviteChecked, openInvite, VILLAGE_CANARY } from '../uiInvite';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 162,
  open: (lab) => openInvite(lab, { touch: false, kind: 'online' }),
  close: closeInvite,
  check: (canary, lab) => inviteChecked(lab, 'online', canary, 'decline', 'online'),
  canary: caught(VILLAGE_CANARY),
};
export default STATE;
