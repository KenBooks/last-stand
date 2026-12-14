// The gear revealed on winning against Bertram.
import type { Steps } from '../uiKit';
import { villagerGame } from '../uiVillagerChess';

const STATE: Steps = {
  order: 273,
  ...villagerGame('bertram', 'victory'),
};
export default STATE;
