// The four guide sections in the pause dialog, before opening the book.
import { closePause, openPause, PAUSE_CANARY, pauseShown } from '../uiPause';
import { boxOf, elementUnder, middleOf } from '../lab';
import { asked, caught, type Steps } from '../uiKit';

const STATE: Steps = {
  order: 445,
  inRun: true,
  open: () => openPause('guide', asked.canary),
  close: closePause,
  check: async (canary, lab) => {
    const found = await pauseShown(lab, 'guide');
    if (canary) return found;
    const doors = document.querySelectorAll('.pb-guide [data-guide-open]');
    if (doors.length !== 4) found.problems.push('Missing guide sections');
    for (const door of doors) {
      const at = middleOf(door);
      if (!boxOf(door).width || !door.contains(elementUnder(at.x, at.y))) {
        found.problems.push('Cannot open ' + door.textContent + ' from pause');
      }
    }
    return found;
  },
  canary: caught(PAUSE_CANARY),
};
export default STATE;
