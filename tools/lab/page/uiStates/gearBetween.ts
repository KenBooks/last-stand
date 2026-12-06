// `lab ui`'s `gearBetween` state (`../uiKit.ts` `Steps`): the inventory opened by I between a run's waves
// (`../uiGearBetween.ts`).
import { closeGearBetween, gearBetweenShown, gearCanariesCaught, openGearBetween } from '../uiGearBetween';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 386,
  inRun: true,
  open: openGearBetween,
  close: closeGearBetween,
  check: (canary, lab) => gearBetweenShown(lab, canary, true),
  canary: gearCanariesCaught,
};
export default STATE;
