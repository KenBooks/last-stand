// `lab ui`'s `kitMotion` state (`../uiKit.ts` `Steps`): the UI kit's animations, moving and stilled (`../uiMotion.ts`).
import { kitMotion } from '../uiMotion';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 385,
  inRun: true,
  open: () => undefined,
  close: () => undefined,
  check: (canary, lab) => kitMotion(lab, canary),
  // (the moving side read stilled too: every animation must read as not drawn)
  canary: caught(
    { name: 'flaring as it opens isn\'t drawn', what: 'the choice\'s flare stilled' },
    { name: 'swept across the choice isn\'t drawn', what: 'the choice\'s sweep stilled' },
    { name: 'from its rest) isn\'t drawn', what: 'the save slots\' fade stilled' },
    { name: 'gliding (px from its place) isn\'t drawn', what: 'a save slot\'s glide stilled' },
  ),
};
export default STATE;
