// `lab ui`'s `pauseReport` state (`../uiKit.ts` `Steps`): the pause menu's Performance tab as it opens, nothing
// recorded or profiled: Start recording and Send last minute side by side under their note (`../uiPause.ts`;
// `pausePerformance` is the tab as a profile and a recording leave it, where Send last minute is hidden).
import { boxOf, seenOf, type Lab } from '../lab';
import { closePause, openPause, PAUSE_CANARY, pauseShown } from '../uiPause';
import { asked, caught } from '../uiKit';
import type { Found, Steps } from '../uiKit';

/** the row's two buttons with nothing recorded, by what a player reads on them */
const BUTTONS: [string, string][] = [['#btn-recording', 'Start recording'], ['#btn-report-now', 'Send last minute']];

/** Whether two boxes share any of the screen. */
function overlap(one: DOMRect, other: DOMRect): boolean {
  return one.left < other.right && other.left < one.right && one.top < other.bottom && other.top < one.bottom;
}

/** The tab within the window, and its two buttons shown, ready and clear of each other. */
async function reportChecked(_canary: boolean, lab: Lab): Promise<Found> {
  const found = await pauseShown(lab, 'performance');
  const boxes: DOMRect[] = [];
  for (const [selector, name] of BUTTONS) {
    const button = document.querySelector<HTMLButtonElement>(selector);
    if (!button || !seenOf(button)) {
      found.problems.push(`pause, performance: ${name} isn't shown with nothing recorded`);
      continue;
    }
    if (button.disabled) found.problems.push(`pause, performance: ${name} is disabled with nothing recorded`);
    boxes.push(boxOf(button));
  }
  if (boxes.length === 2 && overlap(boxes[0], boxes[1])) {
    found.problems.push('pause, performance: Start recording and Send last minute overlap');
  }
  found.lines.push(`performance tab, nothing recorded: ${boxes.length} of ${BUTTONS.length} buttons shown`);
  return found;
}

const STATE: Steps = {
  order: 422,
  inRun: true,
  open: () => openPause('performance', asked.canary),
  close: closePause,
  check: reportChecked,
  canary: caught(PAUSE_CANARY),
};
export default STATE;
