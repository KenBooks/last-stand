// (720x720@1 for the dove alone in the sound pavilion) a part of the furniture's checks, chosen by its name
// (uiFurnitureKit.ts): the aviary's dove and the fountain's lily through a whole cycle, filmed for review (20
// frames a second).
import { furnitureState, inHome, pieceHidden } from '../furniture/uiFurnitureKit';
import type { Steps } from '../uiKit';
import { gallery } from '../furniture/uiFurniturePieces';

const STATE: Steps = furnitureState({
  order: 316,
  screen: '900x900@1',
  run: (lab) => inHome(lab, () => gallery(lab, ['aviary', 'fountain'], 'film')),
  canary: pieceHidden('Missing delivery: fountain', 'fountain'),
});
export default STATE;
