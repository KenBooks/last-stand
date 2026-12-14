// The gear revealed on winning against Hollis.
import type { Steps } from '../uiKit';
import { villagerGame } from '../uiVillagerChess';

const STATE: Steps = {
  order: 275,
  ...villagerGame('hollis', 'victory'),
};
export default STATE;
