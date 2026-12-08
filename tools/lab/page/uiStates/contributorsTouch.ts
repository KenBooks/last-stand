// `lab ui`'s `contributorsTouch` state (`../uiKit.ts` `Steps`): the contributors' board inspected on touch
// (`../uiContributors.ts`): every link and Close a finger's height.
import {
  BOX_CANARY, closeContributors, FACE_CANARY, contributorsShown, openContributors, REL_CANARY,
} from '../uiContributors';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 299,
  open: (lab) => openContributors(lab, true),
  close: closeContributors,
  check: (canary, lab) => contributorsShown('contributorsTouch', canary, lab),
  canary: caught(BOX_CANARY, REL_CANARY, FACE_CANARY),
};
export default STATE;
