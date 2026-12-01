// `lab ui`'s `coopSwitch` state (`../uiKit.ts` `Steps`): Play together's tabs switched as a player clicks them,
// each drawn whole from its first frame (`../uiFlicker.ts`; from play: "in play together when switching tabs there
// is noticeable flicker and/or layout shift").
import { closeCoopDialog, openCoopDialog } from '../uiCoop';
import { plantInCoop } from '../coopPlant';
import { clickOn, FLICKER_CANARY, switchesShown, worstSwitchPictured, type Switches } from '../uiFlicker';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const SCREEN: Switches = {
  state: 'coopSwitch',
  cell: '#coop .modal-box',
  switches: [
    { name: 'Browse rooms to Create room', go: clickOn('#coop .coop-tab-create') },
    { name: 'Create room to Friends', go: clickOn('#coop .coop-tab-friends') },
    { name: 'Friends to Your hero', go: clickOn('#coop .coop-tab-hero') },
    { name: 'Your hero to Browse rooms', go: clickOn('#coop .coop-tab-browse') },
    { name: 'Browse rooms to Your hero', go: clickOn('#coop .coop-tab-hero') },
    { name: 'Your hero to Create room', go: clickOn('#coop .coop-tab-create') },
  ],
  hide: () => plantInCoop([{ at: '#coop .modal-box', look: { opacity: 0 } }]) ?? (() => undefined),
};

const STATE: Steps = {
  order: 77,
  open: async (lab) => {
    await openCoopDialog(lab);
    await lab.step(3);
  },
  close: closeCoopDialog,
  check: (canary, lab) => switchesShown(lab, SCREEN, canary),
  pictures: worstSwitchPictured,
  canary: caught(FLICKER_CANARY),
};
export default STATE;
