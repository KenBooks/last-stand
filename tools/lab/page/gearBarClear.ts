// tools/lab ui `gearBetween`: the run's bottom bar with the inventory open between waves, read where the engine
// draws it against the bag's panel. In the window's middle the bar lay under the panel, its energy's orb and half
// its bar hidden (from play, of a desktop); it stands whole in the room the panel leaves it, as the lobby's bag has
// it (src/ui/barRoom.ts `besideBag`). The canary leaves it in the window's middle (`BAR_ASIDE.asideOff`).
import * as barRoom from '../../../src/ui/barRoom';
import type { Lab } from './lab';
import { boxOf } from './uiTouch';

/** the game's hold for the canary, where the commit has it (an A/B's other side may not: read off the module, a
 *  named import of an export it hasn't got stops the page loading there) */
const HOLD = (barRoom as { BAR_ASIDE?: { asideOff: boolean } }).BAR_ASIDE;

/** the bar's parts that must stand clear of the bag's panel, by what a problem calls each: the bars and the keys
 *  where the engine draws them, and the bar's whole row, which the orbs stand at the ends of (they have no element
 *  of the page's to read them by) */
const PARTS: Record<string, string> = {
  '.bar.life': 'the health bar',
  '.bar.energy': 'the energy bar',
  '#hotbar': 'the skill keys',
  '#bottombar': 'the bar\'s row, its orbs at its ends',
};
/** the parts drawn at any size: a room too narrow for the bars keeps the keys alone (`NARROW.bare`) */
const ALWAYS = ['#hotbar', '#bottombar'];
/** the bag's panel, as the page has it */
const PANEL = '.menu-right';
/** how long the bar takes to stand at a new width (frames: its width eases) */
const BAR_SETTLES = 40;
/** the canary's plant: a problem's words must hold its name */
export const GEAR_BAR_CANARY = { name: 'bar left under the bag', what: 'the bar left in the window\'s middle' };

/** How far `box` reaches under the bag's panel `panel` (css px). */
const underBag = (box: DOMRect, panel: DOMRect): number => Math.round(box.right - panel.left);

/** Each part of the bar that isn't drawn, or lies over the bag's panel or out of the window, said with `tag` after
 *  it; and a line of where the bar's row and the panel stand. Null where the page shows no panel. */
function barRead(say: (problem: string) => void, tag: string): string | null {
  const panel = boxOf(PANEL);
  if (!panel) {
    say(`the bag's panel isn't shown${tag}`);
    return null;
  }
  for (const [selector, name] of Object.entries(PARTS)) {
    const box = boxOf(selector);
    if (!box && ALWAYS.includes(selector)) say(`${name} isn't drawn with the inventory open${tag}`);
    if (!box) continue;
    if (box.right > panel.left + 0.5) say(`${name} lies ${underBag(box, panel)} px under the bag${tag}`);
    else if (box.left < 0) say(`${name} leaves the window${tag}`);
  }
  const row = boxOf('#bottombar');
  const ends = row ? `${Math.round(row.left)} to ${Math.round(row.right)}` : 'not drawn';
  const bars = boxOf('.bar.life') && boxOf('.bar.energy') ? 'its bars drawn' : 'its keys alone';
  return `  the bar's row: ${ends} px, ${bars}, the bag's panel from ${Math.round(panel.left)}`;
}

/** The bar read against the bag's panel, each fault a problem; with the canary, again with the bar left in the
 *  window's middle, which must be found. */
export async function barClearOfBag(lab: Lab, canary: boolean, lines: string[], problems: string[]): Promise<void> {
  await lab.step(BAR_SETTLES);
  const line = barRead((problem) => problems.push(`gearBetween: ${problem}`), '');
  if (line) lines.push(line);
  if (!canary || !HOLD) return;
  HOLD.asideOff = true;
  await lab.step(BAR_SETTLES);
  barRead((problem) => problems.push(`gearBetween: ${problem}`), ` (${GEAR_BAR_CANARY.name} planted)`);
  HOLD.asideOff = false;
  await lab.step(BAR_SETTLES);
}
