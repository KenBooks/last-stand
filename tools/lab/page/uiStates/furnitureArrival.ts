// a part of the furniture's checks, chosen by its name (uiFurnitureKit.ts): the order's two cases falling onto
// their stack and opened top down by E, frame by frame, motion on.
import { DELIVERY_MS } from '../../../../src/furniture/data/joinery';
import { clockShort, furnitureState } from '../furniture/uiFurnitureKit';
import type { Steps } from '../uiKit';
import { playOrder } from '../furniture/uiFurnitureOrder';

const STATE: Steps = furnitureState({
  order: 289,
  screen: '1152x704@1',
  run: (lab, found) => playOrder(lab, found, { arrival: true }),
  canary: clockShort('No falling crate', DELIVERY_MS, 'bought'),
});
export default STATE;
