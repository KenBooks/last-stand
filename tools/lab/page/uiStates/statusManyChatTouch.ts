// `lab ui`'s `statusManyChatTouch` state (`../uiKit.ts` `Steps`): `statusManyChat` in touch mode. There the row
// stacks down from under the bars and the chat's lines up from over the touch pad, both in the window's left column,
// and on a phone in landscape (832x384 at 3.75) the row's third line lay over the chat's first two: the chat shows
// only the lines that stand under the row (`statusRowFoot`, `chatPanels.ts`).
import { closeStatusMany, openStatusMany, STATUS_CHAT_CANARY, statusChatShown } from '../uiStatusMany';
import { closeChat, openChat } from '../uiChat';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 541,
  inRun: true,
  async open(lab) {
    await openStatusMany(lab, true);
    await openChat(lab, false, true);
  },
  async close(lab) {
    closeChat();
    await closeStatusMany(lab);
  },
  check: (canary, lab) => statusChatShown(canary, lab, true),
  canary: caught(STATUS_CHAT_CANARY),
};
export default STATE;
