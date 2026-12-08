// `lab ui`'s `artifact` state (`../uiKit.ts` `Steps`): the artifact found, Hollis's circlet's card (`../uiScreens.ts`).
import { ARTIFACT, closeArtifactState, openArtifactState, SCREEN_CANARY, screenShown } from '../uiScreens';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 241,
  open: openArtifactState,
  close: closeArtifactState,
  check: (canary, lab) => screenShown('artifact', ARTIFACT, canary, lab),
  canary: caught(SCREEN_CANARY),
};
export default STATE;
