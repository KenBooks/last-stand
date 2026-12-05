// `lab ui`'s `skillBar` state (`../uiKit.ts` `Steps`): the run's bottom bar in close-up (the skill bar redesign:
// `src/ui/bottomBar.ts`, `hotbarPanel.ts`, its sculpted pieces `barPieces.ts`): the band along the screen's foot
// where it stands, then its left end, its middle and its right end magnified, so its ornaments (the orbs' fans and
// mouldings, the bars' rails, the tray's frame, crest and jewel, the slots' frames) can be judged at a glance where
// the whole screen's picture shrinks them. And each ornament that stands on a middle is held on it as laid out
// (`../uiBarOrnaments.ts`).
import type { Clip, Lab, Pictured } from '../lab';
import { ORNAMENTS_PLANTED, closeOrnaments, openOrnaments, ornamentsCentred } from '../uiBarOrnaments';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

/** the band pictured along the screen's foot (a share of its height), and the close-ups' magnification */
const BAND = 0.24;
const MAGNIFY = 2;

/** A part of the foot's band: from `left` to `right` as shares of the window's width. */
function bandPart(left: number, right: number): Clip {
  const height = Math.round(innerHeight * BAND);
  const x = Math.round(innerWidth * left);
  return { x, y: innerHeight - height, width: Math.round(innerWidth * right) - x, height, magnify: MAGNIFY };
}

/** The foot's band whole, then its thirds in close-up. */
async function pictures(lab: Lab): Promise<Pictured[]> {
  const whole = { ...bandPart(0, 1), magnify: 1 };
  return [
    await lab.screen('skillBarWhole', ['the bottom bar along the screen\'s foot'], whole),
    await lab.screen('skillBarLeft', ['its left end: the health, close up'], bandPart(0, 0.4)),
    await lab.screen('skillBarMiddle', ['its middle: the skill bar, close up'], bandPart(0.3, 0.7)),
    await lab.screen('skillBarRight', ['its right end: the energy, close up'], bandPart(0.6, 1)),
  ];
}

const STATE: Steps = {
  order: 334,
  inRun: true,
  open: openOrnaments,
  close: closeOrnaments,
  check: ornamentsCentred,
  pictures,
  canary: caught(...ORNAMENTS_PLANTED),
};
export default STATE;
