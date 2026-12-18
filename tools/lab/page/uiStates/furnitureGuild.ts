// a part of the furniture's checks, chosen by its name (uiFurnitureKit.ts): the guild's pieces placed alone and
// pictured, its chairs checked to seat him.
import { designs } from '../../../../src/furniture/data/joinery';
import { guildPieces } from '../../../../src/furniture/world/joinery/joineryGuild';
import { furnitureState, inHome, pieceHidden } from '../furniture/uiFurnitureKit';
import type { Steps } from '../uiKit';
import { gallery } from '../furniture/uiFurniturePieces';

const STATE: Steps = furnitureState({
  order: 313,
  screen: '1080x1080@1',
  run: (lab) => inHome(lab, () => gallery(lab, designs.filter((id) => id in guildPieces), 'check')),
  canary: pieceHidden('Missing delivery: lancet', 'lancet'),
});
export default STATE;
