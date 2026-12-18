// a part of the furniture's checks, chosen by its name (uiFurnitureKit.ts): two pieces ordered at Odo's list,
// paid, their receipts counting down, their cases come to the Homestead after five minutes and collected by E, the
// trestle placed in Arrange Home with its tabletop and finishes.
import { DELIVERY_MS } from '../../../../src/furniture/data/joinery';
import { clockShort, furnitureState } from '../furniture/uiFurnitureKit';
import type { Steps } from '../uiKit';
import { playOrder } from '../furniture/uiFurnitureOrder';

const STATE: Steps = furnitureState({
  order: 283,
  screen: '1920x1080@1',
  run: (lab, found) => playOrder(lab, found),
  canary: clockShort('E at the delivery failed', DELIVERY_MS, 'bought'),
});
export default STATE;
