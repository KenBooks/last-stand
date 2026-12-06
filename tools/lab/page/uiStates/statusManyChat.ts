// `lab ui`'s `statusManyChat` state (`../uiKit.ts` `Steps`): the run's status row with every effect a hero can have
// at once and the co-op chat's lines shown beside it: in the window's corner the row's columns stack up to where the
// chat's lines stand, which start right of them there (`../uiStatusMany.ts`).
import { closeStatusMany, openStatusMany, STATUS_CHAT_CANARY, statusChatShown } from '../uiStatusMany';
import { closeChat, openChat } from '../uiChat';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 339,
  inRun: true,
  async open(lab) {
    await openStatusMany(lab, false);
    await openChat(lab, false, false);
  },
  async close(lab) {
    closeChat();
    await closeStatusMany(lab);
  },
  check: (canary, lab) => statusChatShown(canary, lab),
  canary: caught(STATUS_CHAT_CANARY),
};
export default STATE;
