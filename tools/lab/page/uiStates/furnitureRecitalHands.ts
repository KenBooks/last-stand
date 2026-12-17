// a part of the furniture's checks, chosen by its name (uiFurnitureKit.ts): the recital's hands filmed close for
// review (15 frames a second from its cue, `cue-<ms>`).
import { furnitureState, inHome } from '../furniture/uiFurnitureKit';
import type { Steps } from '../uiKit';
import { recital, SPINET_UNSEATED } from '../furniture/uiFurnitureRecital';

const STATE: Steps = furnitureState({
  order: 308,
  screen: '672x672@1',
  run: (lab) => inHome(lab, () => recital(lab, 'close')),
  canary: SPINET_UNSEATED,
});
export default STATE;
