// `lab ui`'s `statusGuard` state (`../uiKit.ts` `Steps`): the broken guard's tooltip in the hero's own words, its
// shield spoken of exactly when he holds one (`../uiStatusGuard.ts`).
import {
  closeStatusGuard, openStatusGuard, statusGuardPictures, statusGuardShown, STATUS_GUARD_CANARY,
} from '../uiStatusGuard';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 337,
  inRun: true,
  open: openStatusGuard,
  close: closeStatusGuard,
  check: statusGuardShown,
  pictures: statusGuardPictures,
  canary: caught(STATUS_GUARD_CANARY),
};
export default STATE;
