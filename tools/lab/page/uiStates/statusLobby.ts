// `lab ui`'s `statusLobby` state (`../uiKit.ts` `Steps`): the hero held by a vine in the village, where the status
// row shows nothing (a fight's alone, `../uiStatus.ts`).
import { G } from '../../../../src/state';
import { openStatusLobby, statusLobbyShown, STATUS_CANARIES } from '../uiStatus';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 236,
  open: openStatusLobby,
  close: () => G.player.letGo(),
  check: statusLobbyShown,
  canary: caught(STATUS_CANARIES.lobby),
};
export default STATE;
