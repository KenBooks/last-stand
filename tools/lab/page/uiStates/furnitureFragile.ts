// a part of the furniture's checks, chosen by its name (uiFurnitureKit.ts): two curios bought after a piece: their
// fragile cases come in two minutes and are opened by E, each curio shown on its spot, the piece's case unstamped
// after.
import { clockShort, furnitureState } from '../furniture/uiFurnitureKit';
import type { Steps } from '../uiKit';
import { CURIO_MS, fragileDelivery } from '../furniture/uiFurnitureShop';

const STATE: Steps = furnitureState({
  order: 302,
  screen: '1152x672@1',
  run: (lab) => fragileDelivery(lab),
  canary: clockShort('Expected delivery', CURIO_MS),
});
export default STATE;
