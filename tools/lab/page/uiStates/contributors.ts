// `lab ui`'s `contributors` state (`../uiKit.ts` `Steps`): the contributors' board inspected (`../uiContributors.ts`).
import {
  BOX_CANARY, closeContributors, FACE_CANARY, contributorsPictures, contributorsShown, openContributors, REL_CANARY,
} from '../uiContributors';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 298,
  open: (lab) => openContributors(lab, false),
  close: closeContributors,
  check: (canary, lab) => contributorsShown('contributors', canary, lab),
  pictures: contributorsPictures,
  canary: caught(BOX_CANARY, REL_CANARY, FACE_CANARY),
};
export default STATE;
