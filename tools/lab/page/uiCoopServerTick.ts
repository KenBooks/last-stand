// `lab ui`'s `coop` state: ticking the create page's Dedicated server moves nothing under it (from play: "clicking
// dedicated server in coop create room, should not cause layout shift, which it does now, it moves open the room button
// down"). Its why in the note under the sliders is laid out ticked or not, shown only while ticked (`.coop-server-why`,
// src/ui/coop.ts). Open the room's box is read before and after the tick, and the tick put back. `--canary` takes the
// why out of the layout while it's unticked, as it was, which must be caught. A tree without the why (main) is
// measured as it is.

/** what the check found: its lines and its problems */
export interface TickFound { lines: string[]; problems: string[] }

/** the canary's plant, as `lab ui`'s state looks for it (`caught` in ../uiKit.ts) */
export const TICK_CANARY = { name: 'ticking Dedicated server moved', what: 'why laid out only while ticked' };

/** how far Open the room may move as the tick changes (css px) */
const STILL = 0.5;

/** The tick clicked as a player clicks it, and with `canary` the why laid out only while ticked. */
function tickOnce(tick: HTMLInputElement, why: HTMLElement | null, canary: boolean): void {
  tick.click();
  if (canary && why) why.style.display = tick.checked ? '' : 'none';
}

/** Open the room's place on the page (css px). */
function placeOf(button: HTMLElement): { top: number; left: number } {
  const box = button.getBoundingClientRect();
  return { top: box.top, left: box.left };
}

/** Dedicated server ticked and put back on the create page (`showPage` shows the page Open the room is on), Open the
 *  room read before and after each. */
export async function serverTickStill(showPage: (selector: string) => Promise<HTMLElement | null>, canary: boolean):
  Promise<TickFound> {
  const host = await showPage('#btn-coop-host');
  const tick = document.querySelector<HTMLInputElement>('#coop #coop-room-server');
  if (!host || !tick || tick.disabled) {
    return { lines: [], problems: ['coop: the create page has no Dedicated server to tick, or no Open the room'] };
  }
  const why = document.querySelector<HTMLElement>('#coop .coop-server-why');
  if (canary && why) why.style.display = tick.checked ? '' : 'none';
  const before = placeOf(host);
  tickOnce(tick, why, canary);
  const ticked = placeOf(document.querySelector<HTMLElement>('#coop #btn-coop-host') ?? host);
  tickOnce(tick, why, canary);
  if (why) why.style.display = '';
  const moved = Math.max(Math.abs(ticked.top - before.top), Math.abs(ticked.left - before.left));
  const line = `coop: Dedicated server ticked, Open the room moved ${moved.toFixed(1)} px`;
  const problems = moved > STILL ? [`coop: ticking Dedicated server moved Open the room ${moved.toFixed(1)} px`] : [];
  return { lines: [line], problems };
}
