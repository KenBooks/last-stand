// `lab ui`'s `perfAskTouch` state (`../uiKit.ts` `Steps`): the performance report's prompt on touch
// (`../uiPerfAsk.ts`).
import { ASK_CANARY, LABEL_CANARY, closePerfAsk, openPerfAskTouch, perfAskShown, promptTapped } from '../uiPerfAsk';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 540,
  inRun: true,
  open: openPerfAskTouch,
  close: closePerfAsk,
  check: async (canary, lab) => {
    const shown = await perfAskShown('perfAskTouch', canary, lab);
    const tapped = await promptTapped(lab, 'perfAskTouch');
    return { lines: [...shown.lines, ...tapped.lines], problems: [...shown.problems, ...tapped.problems] };
  },
  canary: caught(ASK_CANARY, LABEL_CANARY),
};
export default STATE;
