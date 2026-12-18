// (390x842@1, 844x390@1 on a phone) a part of the furniture's checks, chosen by its name (uiFurnitureKit.ts): the
// order placed with six more pieces owned: Arrange Home's stored and placed shelves, their photos and prices,
// paged each way.
import { furnitureState } from '../furniture/uiFurnitureKit';
import type { Steps } from '../uiKit';
import { playOrder, SHELVES_EMPTIED } from '../furniture/uiFurnitureOrder';

const STATE: Steps = furnitureState({
  order: 292,
  screen: '1152x680@1',
  run: (lab, found) => playOrder(lab, found, { showcase: true }),
  canary: SHELVES_EMPTIED,
});
export default STATE;
