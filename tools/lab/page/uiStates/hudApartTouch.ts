// `lab ui`'s `hudApartTouch` state (`../uiKit.ts` `Steps`): the touch HUD at its choice after a wave, the Bag row
// and the performance overlay shown, every part clear of every other (`../uiHudApart.ts`).
import { APART_CANARY, closeHudApart, hudApartShown, openHudApartTouch } from '../uiHudApart';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 536,
  inRun: true,
  open: openHudApartTouch,
  close: closeHudApart,
  check: hudApartShown,
  canary: caught(APART_CANARY),
};
export default STATE;
