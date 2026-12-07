// `lab ui`'s `hudApart` state (`../uiKit.ts` `Steps`): the run's HUD at its choice after a wave, the performance
// overlay open, every part clear of every other (`../uiHudApart.ts`).
import { APART_CANARY, closeHudApart, hudApartShown, openHudApart } from '../uiHudApart';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 384,
  inRun: true,
  open: openHudApart,
  close: closeHudApart,
  check: hudApartShown,
  canary: caught(APART_CANARY),
};
export default STATE;
