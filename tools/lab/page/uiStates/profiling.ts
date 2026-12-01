// `lab ui`'s `profiling` state (`../uiKit.ts` `Steps`): the profiler at work: every panel hidden, its pane at the top
// (`../uiPause.ts`).
import { closeProfiling, openProfiling, PROFILING_CANARY, profilingShown } from '../uiPause';
import { asked, caught } from '../uiKit';
import { PANE_CANARY, profilingPaneSteady } from '../uiProfilingPane';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 440,
  inRun: true,
  open: () => openProfiling(asked.canary),
  close: closeProfiling,
  check: async (canary, lab) => {
    const shown = profilingShown();
    const steady = await profilingPaneSteady(lab, canary);
    return { lines: [...shown.lines, ...steady.lines], problems: [...shown.problems, ...steady.problems] };
  },
  canary: caught(PROFILING_CANARY, PANE_CANARY),
};
export default STATE;
