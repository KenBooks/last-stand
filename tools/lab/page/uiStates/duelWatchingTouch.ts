// `lab ui`'s `duelWatchingTouch` state (`../uiKit.ts` `Steps`): a duel watched in touch mode, the watching bar clear
// under the duel's score, its buttons tapped by a finger alone and the page in touch mode throughout
// (`../uiDuelWatching.ts`).
import { closeDuelWatching, DUEL_WATCHING_CANARIES, duelWatchingChecked, openDuelWatching } from '../uiDuelWatching';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 538,
  inRun: true,
  open: (lab) => openDuelWatching(lab, true),
  close: closeDuelWatching,
  check: (canary, lab) => duelWatchingChecked(canary, lab, true),
  canary: caught(DUEL_WATCHING_CANARIES.place, DUEL_WATCHING_CANARIES.pointer),
};
export default STATE;
