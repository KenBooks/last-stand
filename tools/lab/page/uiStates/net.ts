// `lab ui`'s `net` state (`../uiKit.ts` `Steps`): the network overlay, its words drawn no wider than written
// (`../uiNet.ts`).
import { closeNet, netShown, NET_PLANTED, openNet } from '../uiNet';
import { plantsCaught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 345,
  inRun: true,
  open: openNet,
  close: closeNet,
  check: netShown,
  canary: (found, state) => plantsCaught(found, state, NET_PLANTED),
};
export default STATE;
