// `lab ui`'s `skillBar` state's measure: every ornament of the bottom bar that stands on a middle is laid on it
// (`barOrnaments` in `../../../src/ui/bottomBar.ts`: each orb's glass in its metalwork's ring, the tray's crest and
// jewel over its middle slot). From the owner, of a jewel sculpted 2 px left of its orb's middle: "can you make sure
// that all decorative elements are centered where they're supposed to be centered ?". The forms' own middles are
// unit-tested (`../test/barOrnaments.test.mjs`); this holds where the game lays them, at every screen. Its canary
// lays the tray's crest a few px off its slot, which must be found.
import { barOrnaments } from '../../../src/ui/bottomBar';
import { TRAY_ORNAMENTS } from '../../../src/ui/hotbarPanel';
import type { Lab } from './lab';
import { asked } from './uiKit';
import type { Found, Planted } from './uiKit';

/** how far off its middle an ornament may be laid (css px), and how far the canary lays the crest off (px) */
const NEAR = 0.5;
const PLANT_OFF = 4;
/** frames for the bar to be laid out again */
const SETTLE = 3;
/** the fewest ornaments a desktop's bar has: two orbs' glass each way, the crest and the jewel */
const FEWEST = 6;

/** the canary's plant */
export const ORNAMENTS_PLANTED: Planted[] = [{ name: 'the tray\'s crest', what: 'crest laid off its slot\'s middle' }];

/** The bar laid out, the canary's crest off its middle. */
export async function openOrnaments(lab: Lab): Promise<void> {
  TRAY_ORNAMENTS.crestOff = asked.canary ? PLANT_OFF : 0;
  await lab.step(SETTLE);
}

/** The crest back on its middle. */
export async function closeOrnaments(lab: Lab): Promise<void> {
  TRAY_ORNAMENTS.crestOff = 0;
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
  return { lines, problems };
}
