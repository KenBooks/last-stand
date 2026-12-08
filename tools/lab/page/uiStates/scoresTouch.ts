// `lab ui`'s `scoresTouch` state (`../uiKit.ts` `Steps`): a party of four's scores pinned by the touch scores
// button (`../uiScores.ts`).
import { closeScoresTouch, openScoresTouch, SCORES_CANARIES, scoresShown } from '../uiScores';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 552,
  inRun: true,
  open: openScoresTouch,
  close: closeScoresTouch,
  check: (canary, lab) => scoresShown('scoresTouch', canary, lab),
  canary: caught(SCORES_CANARIES.outside, SCORES_CANARIES.hidden),
};
export default STATE;
