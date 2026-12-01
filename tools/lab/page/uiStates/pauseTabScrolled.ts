// `lab ui`'s `pauseTabScrolled` state (`../uiKit.ts` `Steps`): the pause menu's scrolling cell (developer mode)
// shown from each tab's top as it's chosen, and never scrolled into blank room (`../uiTabScrolled.ts`).
import { closeTabScrolled, openTabScrolled, TAB_SCROLLED_CANARY, tabsScrolled } from '../uiTabScrolled';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 457,
  inRun: true,
  open: (lab) => openTabScrolled(lab),
  close: closeTabScrolled,
  check: (canary, lab) => tabsScrolled(lab, canary),
  canary: caught(TAB_SCROLLED_CANARY),
};
export default STATE;
