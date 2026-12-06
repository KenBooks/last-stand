// `lab ui`'s `coop` state: ticking the create page's Dedicated server moves nothing under it (from play: "clicking
// dedicated server in coop create room, should not cause layout shift, which it does now, it moves open the room button
// down"). Its why in the note under the sliders is laid out ticked or not, shown only while ticked (`.coop-server-why`,
// src/ui/coop.ts). Open the room's box is read where the engine draws it (`boxOf`), a few frames after each tick so
// the kit has laid it out again, and the tick put back: read off the page, whose dialog is out of sight
// (`.kit-mirror`, 1 px and laid out strictly), it never moved, and the canary went unseen at every screen.
// `--canary` takes the why out of the layout while it's unticked, as it was (`hidden`: the kit leaves out an inline run
// by that, never by its `style.display`), which must be caught. On a short screen the create page leaves its note out
// (`coopSheet.ts`, `SHORT`), the why with it, so nothing there can move Open the room: the canary is planted, and
// looked for, only where the note is drawn (`whyPlanted`). A tree without the why (main) is measured as it is.
import { boxOf, kitDrawsItself, type Lab } from './lab';
import type { Planted } from './uiKit';

/** what the check found: its lines and its problems */
export interface TickFound { lines: string[]; problems: string[] }

/** the canary's plant, as `lab ui`'s state looks for it (`caught` in ../uiKit.ts) */
export const TICK_CANARY: Planted = { name: 'ticking Dedicated server moved', what: 'why laid out only while ticked' };

/** Whether the last check planted the canary: the why drawn on its screen (`tickCanaries`). */
let whyPlanted = false;

/** The state's canaries to look for, the tick's only where the last check planted it. */
export function tickCanaries(others: Planted[]): Planted[] {
  return whyPlanted ? [...others, TICK_CANARY] : others;
}

/** Whether the engine draws the note the why is in: a panel of its own, with a size (a note it leaves out reads the
 *  box of the dialog round it). */
function noteDrawn(why: HTMLElement): boolean {
  const note = why.closest('.coop-intro') ?? why;
  const box = boxOf(note);
  return kitDrawsItself(note) && box.width > 0 && box.height > 0;
}

/** how far Open the room may move as the tick changes (css px) */
const STILL = 0.5;
/** frames for the kit to lay the dialog out again after a tick */
const LAID_OUT = 3;

/** The tick clicked as a player clicks it, with `canary` the why laid out only while ticked, and the dialog laid
 *  out again. */
async function tickOnce(lab: Lab, tick: HTMLInputElement, why: HTMLElement | null, canary: boolean): Promise<void> {
  tick.click();
  if (canary && why) why.hidden = !tick.checked;
  await lab.step(LAID_OUT);
}

/** Open the room's place where the engine draws it (css px). */
function placeOf(button: HTMLElement): { top: number; left: number } {
  const box = boxOf(button);
  return { top: box.top, left: box.left };
}

/** Dedicated server ticked and put back on the create page (`showPage` shows the page Open the room is on), Open the
 *  room read before and after each. */
export async function serverTickStill(showPage: (selector: string) => Promise<HTMLElement | null>, canary: boolean,
  lab: Lab): Promise<TickFound> {
  const host = await showPage('#btn-coop-host');
  const tick = document.querySelector<HTMLInputElement>('#coop #coop-room-server');
  if (!host || !tick || tick.disabled) {
    return { lines: [], problems: ['coop: the create page has no Dedicated server to tick, or no Open the room'] };
  }
  const found = document.querySelector<HTMLElement>('#coop .coop-server-why');
  const why = found && noteDrawn(found) ? found : null;
  whyPlanted = canary && why !== null;
  if (canary && why) why.hidden = !tick.checked;
  await lab.step(LAID_OUT);
  const before = placeOf(host);
  await tickOnce(lab, tick, why, canary);
  const ticked = placeOf(document.querySelector<HTMLElement>('#coop #btn-coop-host') ?? host);
  await tickOnce(lab, tick, why, canary);
  if (why) why.hidden = false;
  await lab.step(LAID_OUT);
  const moved = Math.max(Math.abs(ticked.top - before.top), Math.abs(ticked.left - before.left));
  const note = found && !why ? ' (its note not drawn on this screen)' : '';
  const line = `coop: Dedicated server ticked, Open the room moved ${moved.toFixed(1)} px${note}`;
  const problems = moved > STILL ? [`coop: ticking Dedicated server moved Open the room ${moved.toFixed(1)} px`] : [];
  return { lines: [line], problems };
}
