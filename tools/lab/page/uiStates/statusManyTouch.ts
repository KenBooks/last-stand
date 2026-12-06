// `lab ui`'s `statusManyTouch` state (`../uiKit.ts` `Steps`): the status row in touch mode with every effect a hero
// can have at once, under the bars at the top and clear of the touch controls (`../uiStatusMany.ts`).
import { closeStatusMany, MANY_TOUCH_CANARIES, openStatusMany, statusManyShown } from '../uiStatusMany';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 539,
  inRun: true,
  open: (lab) => openStatusMany(lab, true),
  close: closeStatusMany,
  check: (canary, lab) => statusManyShown(canary, true, lab),
  canary: caught(...MANY_TOUCH_CANARIES),
};
export default STATE;
