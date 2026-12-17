// a part of the furniture's checks, chosen by its name (uiFurnitureKit.ts): the order filmed for review: the
// preview turned over 60 frames by a drag, each receipt, both orders and the pieces collected and placed pictured.
import { clockHeld, furnitureState } from '../furniture/uiFurnitureKit';
import type { Steps } from '../uiKit';
import { playOrder } from '../furniture/uiFurnitureOrder';

const STATE: Steps = furnitureState({
  order: 293,
  screen: '1152x720@1',
  run: (lab, found) => playOrder(lab, found, { film: true }),
  canary: clockHeld('Frozen receipt countdown', 'bought'),
});
export default STATE;
