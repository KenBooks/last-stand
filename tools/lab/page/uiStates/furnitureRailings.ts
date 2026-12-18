// a part of the furniture's checks, chosen by its name (uiFurnitureKit.ts): each style of the stairs' rails filmed
// along a moving shot, shown alone.
import { furnitureState, inHome } from '../furniture/uiFurnitureKit';
import type { Steps } from '../uiKit';
import { finishes, RAILS_ALL } from '../furniture/uiFurnitureRooms';

const STATE: Steps = furnitureState({
  order: 317,
  screen: '800x800@1',
  run: (lab) => inHome(lab, () => finishes(lab, true)),
  canary: RAILS_ALL,
});
export default STATE;
