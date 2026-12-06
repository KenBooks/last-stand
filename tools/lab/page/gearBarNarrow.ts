// tools/lab ui `gearBetween`: the run's bottom bar in a row too narrow for its keys and both orbs at the HUD's size.
// Its orbs were left out there, under some 621 css px with the inventory open between waves and 450 without (from
// the owner: "we cannot just hide them, they are important game elements", then "just make the skills bar
// smaller"): the whole bar is drawn smaller instead (src/ui/barRoom.ts `barFit`), its keys and both orbs inside
// the row. The lab's screens are mostly wider than that, so the row is held narrow here (`BAR_ASIDE.rowHeld`), at
// every screen; a window narrow by itself is read as it is by `gearBarClear.ts`. The canary draws the bar at the
// HUD's size there (`fitOff`), as it was: its orbs go.
import * as barRoom from '../../../src/ui/barRoom';
import { uiScales } from '../../../src/ui/scale';
import type { Lab } from './lab';
import { orbsDrawn } from './gearBarClear';
import { boxOf } from './uiTouch';

/** the game's holds, where the commit has them (an A/B's other side may not: read off the module) */
interface Holds { rowHeld?: number; fitOff?: boolean }
const HOLD = (barRoom as { BAR_ASIDE?: Holds }).BAR_ASIDE;

/** the row held: this share of what the keys and both orbs take at the HUD's size */
const SHARE = 0.75;
/** what both orbs add to the keys' drawn width, an orb's room and its neck each side (px of the HUD) */
const ORBS_ADD = 220;
/** how long the bar takes to stand at a new size (frames) */
const SETTLES = 40;
/** how far over the held row the bar may read (css px: a box's rounding) */
const OVER_MOST = 1;
/** the canary: a problem's words must hold its name */
export const GEAR_FIT_CANARY = {
  name: 'isn\'t drawn smaller',
  what: 'the bar left at the HUD\'s size in a narrow row',
};

/** The bar's keys and its whole row as drawn (css px across), if both are. */
function widths(): { keys: number; row: number } | null {
  const keys = boxOf('#hotbar');
  const row = boxOf('#bottombar');
  return keys && row ? { keys: keys.width, row: row.width } : null;
}

/** The bar read in a row held `held` css px across, against its keys' width `before` at the HUD's size: each fault
 *  said with `tag` after it, and a line of what it reads. */
function narrowRead(say: (problem: string) => void, tag: string, held: number, before: number): string {
  const now = widths();
  if (!now) {
    say(`the bar isn't drawn in a row of ${held} px${tag}`);
    return `  in a row of ${held} px: the bar not drawn`;
  }
  const orbs = orbsDrawn();
  const where = `in a row of ${held} px${tag}`;
  if (!orbs || now.keys >= before - 0.5) say(`the bar ${GEAR_FIT_CANARY.name} for its orbs ${where}`);
  else if (now.row > held + OVER_MOST) say(`the bar's row is ${Math.round(now.row)} px wide ${where}`);
  const keys = `its keys ${Math.round(now.keys)} px (${Math.round(before)} at the HUD's size)`;
  const ends = orbs ? 'both orbs' : 'no orbs';
  return `  in a row of ${held} px: the bar ${Math.round(now.row)} px wide, ${keys}, ${ends}`;
}

/** The row held narrower than the keys and both orbs take at the HUD's size, and the bar read there: drawn
 *  smaller, both orbs at its keys' ends, inside the row; with the canary, again at the HUD's size, which must be
 *  found. Skipped where the commit has no hold for it. */
export async function barFitsNarrowRow(lab: Lab, canary: boolean, lines: string[], problems: string[]): Promise<void> {
  if (!HOLD || !('rowHeld' in HOLD)) return;
  const say = (problem: string): void => { problems.push(`gearBetween: ${problem}`); };
  const first = widths();
  if (!first) {
    say('the bar isn\'t drawn with the inventory open, so no narrow row was read');
    return;
  }
  const hud = uiScales.hud || 1;
  const bar = (uiScales as { bar?: number }).bar || hud;
  // (the keys at the HUD's size: a window narrow by itself has them smaller already)
  const before = first.keys * hud / bar;
  const held = Math.round(SHARE * (before + ORBS_ADD * hud));
  HOLD.rowHeld = held;
  await lab.step(SETTLES);
  lines.push(narrowRead(say, '', held, before));
  if (canary) {
    HOLD.fitOff = true;
    await lab.step(SETTLES);
    narrowRead(say, ' (planted)', held, before);
    HOLD.fitOff = false;
  }
  HOLD.rowHeld = 0;
  await lab.step(SETTLES);
}
