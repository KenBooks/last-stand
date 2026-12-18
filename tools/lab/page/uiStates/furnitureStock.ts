// The shop's catalogue at any viewport, every page, then the next day's first page.
import { clockHeld, furnitureState } from '../furniture/uiFurnitureKit';
import { checkStock } from '../furniture/uiFurnitureOrder';

export default furnitureState({
  order: 222,
  run: checkStock,
  canary: clockHeld('Stale order across a daily refresh'),
});
