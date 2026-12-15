// The gear revealed on winning against Odo.
import type { Steps } from '../uiKit';
import { villagerGame } from '../uiVillagerChess';

const STATE: Steps = {
  order: 274,
  ...villagerGame('odo', 'victory'),
};
export default STATE;
