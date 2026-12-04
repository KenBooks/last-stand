// `lab ui`'s `partyStatesTouch` state (`../uiKit.ts` `Steps`): the party frames in every status in touch mode, beside
// the touch controls' corner buttons, tighter on a phone held sideways (`../uiPartyStates.ts`).
import { closePartyStates, openPartyStates, PARTY_STATES, PARTY_STATES_CANARY } from '../uiPartyStates';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 537,
  inRun: true,
  open: (lab) => openPartyStates(lab, true),
  close: closePartyStates,
  check: PARTY_STATES.check,
  pictures: PARTY_STATES.pictures,
  canary: caught(PARTY_STATES_CANARY),
};
export default STATE;
