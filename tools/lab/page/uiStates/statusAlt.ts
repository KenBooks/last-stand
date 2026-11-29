// `lab ui`'s `statusAlt` state (`../uiKit.ts` `Steps`): the status row's tooltip opened under the cursor drawn while
// Alt is held, over the shoulder with the pointer locked (`../uiStatusAlt.ts`).
import { closeStatusAlt, openStatusAlt, statusAltPictures, statusAltShown, STATUS_ALT_CANARY } from '../uiStatusAlt';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 336,
  inRun: true,
  open: openStatusAlt,
  close: closeStatusAlt,
  check: statusAltShown,
  pictures: statusAltPictures,
  canary: caught(STATUS_ALT_CANARY),
};
export default STATE;
