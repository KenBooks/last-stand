// `lab ui`'s `pauseTabSwitch` state (`../uiKit.ts` `Steps`): the pause menu's tabs switched in turn, each page drawn
// whole from its first frame (`../uiTabSwitch.ts`).
import {
  closePauseTabs, firstSwitchPictured, openPauseTabs, pauseTabsSwitched, TAB_SWITCH_CANARY,
} from '../uiTabSwitch';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 455,
  inRun: true,
  open: (lab) => openPauseTabs(lab),
  close: closePauseTabs,
  check: (canary, lab) => pauseTabsSwitched(lab, canary),
  pictures: firstSwitchPictured,
  canary: caught(TAB_SWITCH_CANARY),
};
export default STATE;
