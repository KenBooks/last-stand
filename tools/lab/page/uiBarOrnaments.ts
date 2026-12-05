// `lab ui`'s `skillBar` state's measure: every ornament of the bottom bar that stands on a middle is laid on it
// (`barOrnaments` in `../../../src/ui/bottomBar.ts`: each orb's glass in its metalwork's ring; the tray had a crest
// and a jewel over its middle slot, gone with its frame). From the owner, of a jewel sculpted 2 px left of its
// orb's middle: "can you make sure that all decorative elements are centered where they're supposed to be
// centered ?". The forms' own middles are unit-tested (`../test/barOrnaments.test.mjs`); this holds where the game
// lays them, at every screen. Its canary lays the health's glass a few px off its ring, which must be found.
// And every slot's face has a black ground under the whole of it (`barSlotsOnGround`): the energy's rails run on
// under the potion's slot, and showed as specks in the hairline between the frame's moulding and the slot's face
// (from the owner, of that and of the wire's ends on the frames' sides: "few pixels, but visible, need to fix").
// Its canary hides the grounds, and every slot must be found bare.
import { BAR_ORNAMENTS, barOrnaments, barSlotsOnGround } from '../../../src/ui/bottomBar';
import type { Lab } from './lab';
import { asked } from './uiKit';
import type { Found, Planted } from './uiKit';

/** how far off its middle an ornament may be laid (css px), and how far the canary lays the glass off (px) */
const NEAR = 0.5;
const PLANT_OFF = 4;
/** frames for the bar to be laid out again */
const SETTLE = 3;
/** the fewest ornaments a desktop's bar has: two orbs' glass each way */
const FEWEST = 4;

/** the canary's plants */
export const ORNAMENTS_PLANTED: Planted[] = [
  { name: 'the health\'s glass', what: 'glass laid off its ring\'s middle' },
  { name: 'no ground under', what: 'slots with no ground under them' },
];

/** The bar laid out, the canary's glass off its middle. */
export async function openOrnaments(lab: Lab): Promise<void> {
  BAR_ORNAMENTS.glassOff = asked.canary ? PLANT_OFF : 0;
  BAR_ORNAMENTS.slotsBare = asked.canary;
  await lab.step(SETTLE);
}

/** The glass back on its middle. */
export async function closeOrnaments(lab: Lab): Promise<void> {
  BAR_ORNAMENTS.glassOff = 0;
  BAR_ORNAMENTS.slotsBare = false;
  await lab.step(SETTLE);
}

/** Each ornament's place against its middle: a line each, and a problem for each off it. */
export function ornamentsCentred(): Found {
  const lines: string[] = [];
  const problems: string[] = [];
  const ornaments = barOrnaments();
  // (touch has no orbs or tray ornaments: its pills are checked by the touch states)
  const touch = document.body.classList.contains('touch');
  if (!touch && ornaments.length < FEWEST) {
    problems.push(`skillBar: only ${ornaments.length} of the bar's ${FEWEST} centred ornaments are laid out`);
  }
  for (const { what, axis, at, middle } of ornaments) {
    const off = at - middle;
    const way = axis === 'x' ? 'across' : 'down';
    lines.push(`  ${what} ${way}: ${off.toFixed(2)} px off its middle`);
    if (Math.abs(off) > NEAR) problems.push(`skillBar: ${what} is ${off.toFixed(2)} px off its middle ${way}`);
  }
  const ground = barSlotsOnGround();
  if (ground) {
    lines.push(`  the slots: ${ground.slots}, ${ground.bare} with no ground under the whole of its face`);
    if (ground.bare > 0) problems.push(`skillBar: ${ground.bare} of the slots have no ground under their face`);
    if (!touch && ground.slots === 0) problems.push('skillBar: no slot is drawn to check its ground');
  }
  return { lines, problems };
}
