// `lab ui`'s `statusMany` state (`../uiKit.ts` `Steps`): the run's status row with every effect a hero can have at
// once, which must stay in the window and clear of the bottom bar as drawn (`../uiStatusMany.ts`).
import { closeStatusMany, MANY_CANARIES, openStatusMany, statusManyShown } from '../uiStatusMany';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 338,
  inRun: true,
  open: (lab) => openStatusMany(lab, false),
  close: closeStatusMany,
  check: (canary, lab) => statusManyShown(canary, false, lab),
  canary: caught(...MANY_CANARIES),
};
export default STATE;
