// a part of the furniture's checks, chosen by its name (uiFurnitureKit.ts): the star-finder's order preview, Odo's
// armour stand under the shop's own lights, the star-finder at home.
import { furnitureState } from '../furniture/uiFurnitureKit';
import type { Steps } from '../uiKit';
import { shopDetails, STAND_GONE } from '../furniture/uiFurnitureShop';

const STATE: Steps = furnitureState({
  order: 294,
  screen: '1152x660@1',
  run: (lab) => shopDetails(lab),
  canary: STAND_GONE,
});
export default STATE;
