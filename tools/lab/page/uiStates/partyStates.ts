// `lab ui`'s `partyStates` state (`../uiKit.ts` `Steps`): the run's party frames in every status they say, each
// inside its frame on one line, no frame growing for it (`../uiPartyStates.ts`).
import { closePartyStates, openPartyStates, PARTY_STATES, PARTY_STATES_CANARY } from '../uiPartyStates';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 372,
  inRun: true,
  open: (lab) => openPartyStates(lab, false),
  close: closePartyStates,
  check: PARTY_STATES.check,
  pictures: PARTY_STATES.pictures,
  canary: caught(PARTY_STATES_CANARY),
};
export default STATE;
