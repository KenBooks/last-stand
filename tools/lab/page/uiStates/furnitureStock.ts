// The shop's catalogue at any viewport, every page, then the next day's first page.
import { clockHeld, furnitureState } from '../furniture/uiFurnitureKit';
import { checkStock } from '../furniture/uiFurnitureOrder';
import type { Steps } from '../uiKit';

const STATE: Steps = furnitureState({
  order: 222,
  run: checkStock,
  canary: clockHeld('Stale order across a daily refresh'),
});
export default STATE;
