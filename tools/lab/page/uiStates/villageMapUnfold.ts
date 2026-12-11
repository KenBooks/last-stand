// `lab ui`'s `villageMapUnfold` state (`../uiKit.ts` `Steps`): the village's map as it unfolds, motion let run
// (`../uiVillageMapUnfold.ts`).
import {
  closeVillageMapUnfold, openVillageMapUnfold, VILLAGE_MAP_UNFOLD_CANARY, villageMapUnfoldPictures, villageMapUnfolds,
} from '../uiVillageMapUnfold';
import { VILLAGE_MAP_RIM_CANARY } from '../uiVillageMapRims';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 211,
  open: openVillageMapUnfold,
  close: closeVillageMapUnfold,
  check: villageMapUnfolds,
  pictures: villageMapUnfoldPictures,
  canary: caught(VILLAGE_MAP_UNFOLD_CANARY, VILLAGE_MAP_RIM_CANARY),
};
export default STATE;
