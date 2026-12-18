// (--class ranger) a part of the furniture's checks, chosen by its name (uiFurnitureKit.ts): every design and curio
// alone in the Homestead's light, its bloom and its blown share held to a limit (uiFurnitureGlare.ts). From play:
// the pearl necklace and the navigator's board "overbloom", "check all".
import { furnitureState, inHome } from '../furniture/uiFurnitureKit';
import type { Steps } from '../uiKit';
import { furnitureGlare, plantGlare, TOO_BRIGHT } from '../furniture/uiFurnitureGlare';

const STATE: Steps = furnitureState({
  order: 208,
  screen: '640x640@1',
  run: (lab, found) => inHome(lab, () => furnitureGlare(lab, found)),
  canary: { name: TOO_BRIGHT, what: 'the first design read glowing by its own colour', plant: plantGlare },
});
export default STATE;
