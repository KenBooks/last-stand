// (--class ranger) a part of the furniture's checks, chosen by its name (uiFurnitureKit.ts): the barn owl alone,
// pictured from the views its reference photographs take (front, three-quarter, side, back, its face close), to be
// set beside them (uiFurnitureOwl.ts). From play: "Owl has too much bloom", then "it looks lame".
import { furnitureState, inHome, pieceHidden } from '../furniture/uiFurnitureKit';
import type { Steps } from '../uiKit';
import { owlViews } from '../furniture/uiFurnitureOwl';

const STATE: Steps = furnitureState({
  order: 207,
  screen: '1024x1024@1',
  run: (lab) => inHome(lab, () => owlViews(lab)),
  canary: pieceHidden('aviary isn\'t placed', 'barnOwl'),
});
export default STATE;
