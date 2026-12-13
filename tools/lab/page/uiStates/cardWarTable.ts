// The ten challenges and the medallion all share the War Table card.
import { chooseWarTable, setWarMode, warMode } from '../../../../src/game/warTable';
import { selectTraining } from '../../../../src/ui/menus';
import { cardCanary, cardChecked, closeCard, openCard } from '../uiVillageCard';
import type { Steps } from '../uiKit';

let before: ReturnType<typeof warMode>;
const STATE: Steps = {
  order: 249,
  async open(lab) {
    before = warMode();
    chooseWarTable(true);
    setWarMode('challenge');
    selectTraining(true);
    await openCard(lab, 'warTable');
  },
  close() {
    chooseWarTable(false);
    setWarMode(before);
    closeCard();
  },
  check: (canary, lab) => cardChecked(lab, 'warTable', canary),
  canary: cardCanary,
};
export default STATE;
