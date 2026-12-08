// `lab ui`'s `scoresParty` state (`../uiKit.ts` `Steps`): the scores of a party of four planted in the board's
// place, every state a row shows among them, while Tab is held (`../uiScores.ts`).
import { closeScores, openScores, SCORES_CANARIES, scoresShown, TAB } from '../uiScores';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 333,
  inRun: true,
  open: (lab) => openScores(lab, true),
  close: closeScores,
  held: TAB,
  check: (canary, lab) => scoresShown('scoresParty', canary, lab),
  canary: caught(SCORES_CANARIES.outside, SCORES_CANARIES.hidden),
};
export default STATE;
