// `lab ui`'s `devPanel` state (`../uiKit.ts` `Steps`): the developer panel drawn by the engine (`../uiDev.ts`).
import { closeDevPanel, devPanelChecked, LIST_CANARY, openDevPanel, SPILL_CANARY } from '../uiDev';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 300,
  open: openDevPanel,
  close: closeDevPanel,
  check: (canary, lab) => devPanelChecked(lab, 'devPanel', canary),
  canary: caught(SPILL_CANARY, LIST_CANARY),
};
export default STATE;
