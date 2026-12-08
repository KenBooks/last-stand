// `lab ui`'s `scores` state (`../uiKit.ts` `Steps`): the scores, shown while Tab is held (`../uiScores.ts`).
import { closeScores, openScores, SCORES_CANARIES, scoresShown, TAB } from '../uiScores';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

// (shown while Tab is held: read and pictured with it down, let go after)
const STATE: Steps = {
  order: 330,
  inRun: true,
  open: (lab) => openScores(lab, false),
  close: closeScores,
  held: TAB,
  check: (canary, lab) => scoresShown('scores', canary, lab),
  canary: caught(SCORES_CANARIES.outside, SCORES_CANARIES.hidden),
};
export default STATE;
