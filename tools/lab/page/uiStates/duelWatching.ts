// `lab ui`'s `duelWatching` state (`../uiKit.ts` `Steps`): a duel watched, the watching bar clear under the duel's
// score, its buttons pressed by the mouse alone and the page never in touch mode (`../uiDuelWatching.ts`).
import { closeDuelWatching, DUEL_WATCHING_CANARIES, duelWatchingChecked, openDuelWatching } from '../uiDuelWatching';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 323,
  inRun: true,
  open: (lab) => openDuelWatching(lab, false),
  close: closeDuelWatching,
  check: (canary, lab) => duelWatchingChecked(canary, lab, false),
  canary: caught(DUEL_WATCHING_CANARIES.place, DUEL_WATCHING_CANARIES.pointer),
};
export default STATE;
