// (390x844@1 on a phone, by touch) a part of the furniture's checks, chosen by its name (uiFurnitureKit.ts): the
// order's cases followed: the door's label and notice, the room's directions, a battle's notice, the later order
// and Odo's own packing crates from three sides.
import { DELIVERY_MS } from '../../../../src/furniture/data/joinery';
import { clockShort, furnitureState } from '../furniture/uiFurnitureKit';
import type { Steps } from '../uiKit';
import { playOrder } from '../furniture/uiFurnitureOrder';

const STATE: Steps = furnitureState({
  order: 285,
  screen: '1152x688@1',
  run: (lab, found) => playOrder(lab, found, { directions: true }),
  canary: clockShort('Missing delivery notice', DELIVERY_MS, 'bought'),
});
export default STATE;
