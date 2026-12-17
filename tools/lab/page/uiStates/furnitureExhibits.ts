// a part of the furniture's checks, chosen by its name (uiFurnitureKit.ts): every class's weapons in the glass
// case, his suit on the stand and all on the rack as a guest's snapshot shows them, then the case following the
// hero's own weapon.
import { CASE_OVERFULL, exhibits } from '../furniture/uiFurnitureExhibits';
import { furnitureState, inHome } from '../furniture/uiFurnitureKit';
import type { Steps } from '../uiKit';

const STATE: Steps = furnitureState({
  order: 305,
  screen: '960x960@1',
  run: (lab) => inHome(lab, () => exhibits(lab)),
  canary: CASE_OVERFULL,
});
export default STATE;
