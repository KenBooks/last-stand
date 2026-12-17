// a part of the furniture's checks, chosen by its name (uiFurnitureKit.ts): each loft bed's layout allowed, every
// finish of the room from one sight line, and the loft's beds, tables and weaves placed alone.
import { designs } from '../../../../src/furniture/data/joinery';
import { furnitureState, inHome, pieceHidden } from '../furniture/uiFurnitureKit';
import type { Steps } from '../uiKit';
import { gallery, loftLayouts } from '../furniture/uiFurniturePieces';
import { finishes } from '../furniture/uiFurnitureRooms';

const STATE: Steps = furnitureState({
  order: 314,
  screen: '920x920@1',
  run: (lab) => inHome(lab, async () => {
    loftLayouts();
    await finishes(lab);
    const loft = designs.filter((id) => id.endsWith('Bed') || id.endsWith('Table') || id.endsWith('Weave'));
    await gallery(lab, loft, 'check');
  }),
  canary: pieceHidden('Missing delivery: briarBed', 'briarBed'),
});
export default STATE;
