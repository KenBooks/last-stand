// `lab ui`'s `pausePerformanceTouch` state (`../uiKit.ts` `Steps`): the pause menu's Performance tab at its fullest
// (`pausePerformance`'s: a recording waiting to be sent, a profile's costliest parts and Send shown) in touch mode, as
// a phone shows it. Its buttons are a finger's height there, and on a phone's short screen the tab ran past the menu:
// it scrolled 13.5 px at 832x384 (the S25 at full screen), found when a full run left `pausePerformance` in touch mode.
import { closePauseProfiled, openPauseProfiled, PAUSE_CANARY, pauseShown } from '../uiPause';
import { touchMode } from '../uiTouch';
import { asked, caught } from '../uiKit';
import type { Lab } from '../lab';
import type { Steps } from '../uiKit';

/** frames for the menu to be laid out in touch mode */
const LAID_FRAMES = 3;

/** The tab at its fullest, the page put in touch mode first. */
async function open(lab: Lab): Promise<void> {
  await touchMode(lab);
  openPauseProfiled(asked.canary);
  await lab.step(LAID_FRAMES);
}

const STATE: Steps = {
  order: 421,
  inRun: true,
  open,
  close: closePauseProfiled,
  check: (_canary, lab) => pauseShown(lab, 'performance'),
  canary: caught(PAUSE_CANARY),
};
export default STATE;
