// a part of the furniture's checks, chosen by its name (uiFurnitureKit.ts): the mantel's necklace and the lit
// hearth close up, the stairs' three rails with their finishes, the chart and the aviary's dove perched.
import { furnitureState, inHome, pieceHidden } from '../furniture/uiFurnitureKit';
import type { Steps } from '../uiKit';
import { details, gallery } from '../furniture/uiFurniturePieces';

const STATE: Steps = furnitureState({
  order: 315,
  screen: '880x880@1',
  run: (lab) => inHome(lab, async () => {
    await details(lab);
    await gallery(lab, ['chart', 'aviary'], 'perched');
  }),
  canary: pieceHidden('Missing delivery: chart', 'chart'),
});
export default STATE;
