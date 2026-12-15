import type { Steps } from '../uiKit';
import { homeGame } from '../uiVillagerChess';

const STATE: Steps = {
  order: 276,
  ...homeGame(),
};
export default STATE;
