// a part of the furniture's checks, chosen by its name (uiFurnitureKit.ts): every piece Odo sells placed alone and
// pictured: it stands, seats, holds its exhibits, shows one tabletop, and the dove's and the lily's whole cycles
// read.
import { designs } from '../../../../src/furniture/data/joinery';
import { furnitureState, inHome, pieceHidden } from '../furniture/uiFurnitureKit';
import type { Steps } from '../uiKit';
import { gallery } from '../furniture/uiFurniturePieces';

const STATE: Steps = furnitureState({
  order: 309,
  screen: '1200x1200@1',
  run: (lab) => inHome(lab, () => gallery(lab, designs, 'check')),
  canary: pieceHidden('Missing delivery: trestle', 'trestle'),
});
export default STATE;
