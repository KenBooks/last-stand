// tools/lab ui `statusAlt`: the status row's tooltip in a close view, where mouse look holds the pointer locked and
// the page gets no hover of its own: with Alt held the game draws its cursor and sends the page's hover to what lies
// under it (src/ui/altCursor.ts), as for the hotbar's tooltips. Over the shoulder, the pointer locked as a player's
// click takes it, three vines holding him (`uiStatus.ts`), Alt held and the mouse moved onto the vines' icon in hops,
// as the lab's `cursor` moves it: the tooltip must open and name them. Its canary holds Ctrl instead, which frees no
// cursor: no tooltip must open, and that must be found.
import type { Lab, PagePoint, Pictured } from './lab';
import type { Found, Planted } from './uiKit';
import { STATUS } from '../../../src/data/statusEffects';
import { hideTooltip } from '../../../src/ui/tooltip';
import { hopsTo, takeLock } from './cursor';
import { closeStatus, iconAt, openStatus, tooltipName } from './uiStatus';

/** A key held for the cursor: its code as the keyboard sends it and the game's name for it (`Frame.keys`). */
interface Held {
  code: string;
  name: string;
}

/** Alt frees the drawn cursor; Ctrl, the canary's, frees nothing */
const ALT: Held = { code: 'AltLeft', name: 'altleft' };
const CTRL: Held = { code: 'ControlLeft', name: 'controlleft' };
/** the canary's plant */
export const STATUS_ALT_CANARY: Planted = { name: 'drawn cursor', what: 'Ctrl held in Alt\'s place' };

/** the screen round the icon pictured with the tooltip open (css px), and that picture, the state's own */
const PICTURED = { width: 420, height: 260 };
let tooltipShot: Pictured | null = null;

/** The state's picture of the tooltip under the drawn cursor, taken as its check moved onto the icon. */
export const statusAltPictures = async (): Promise<Pictured[]> => (tooltipShot ? [tooltipShot] : []);

/** The middle of the window, where the crosshair is and the drawn cursor starts. */
const centre = (): PagePoint => ({ x: innerWidth / 2, y: innerHeight / 2 });

/** Over the shoulder in a run, the pointer locked for mouse look, three vines holding him. */
export async function openStatusAlt(lab: Lab): Promise<void> {
  tooltipShot = null;
  await lab.setup({ view: 'third' });
  await takeLock(lab);
  await openStatus(lab, false);
}

/** Back to the run as the other states have it: top-down, the lock let go, what the state put on him taken off. */
export async function closeStatusAlt(lab: Lab): Promise<void> {
  await lab.setup({ view: 'top' });
  lab.pointerLock(false);
  await closeStatus(lab);
}

/** Alt (the canary's Ctrl) held and the mouse moved onto the vines' icon: the tooltip it opened, if any. */
export async function statusAltShown(canary: boolean, lab: Lab): Promise<Found> {
  const held = canary ? CTRL : ALT;
  const step = (): Promise<unknown> => lab.step(1, () => ({ keys: [held.name] }));
  const problems: string[] = [];
  const icon = iconAt('vines');
  if (!icon) return { lines: ['  no vines\' icon'], problems: ['statusAlt: the row shows no vines over the shoulder'] };
  await lab.keyDown(held.code);
  await step();
  for (const hop of hopsTo(centre(), icon)) {
    await lab.mouseTo(hop);
    await step();
  }
  const named = tooltipName();
  const clip = { x: Math.max(0, icon.x - 60), y: Math.max(0, icon.y - PICTURED.height + 40), ...PICTURED };
  tooltipShot = await lab.screen(`statusAlt: ${canary ? 'Ctrl' : 'Alt'} held over the vines`, [], clip);
  await lab.mouseTo(centre());
  await lab.keyUp(held.code);
  await lab.step(1);
  hideTooltip();
  if (named !== STATUS.vines.name) {
    const opened = named ? `"${named}"` : 'no tooltip';
    problems.push(`statusAlt: the ${STATUS_ALT_CANARY.name} over the vines opened ${opened}, not ${STATUS.vines.name}`);
  }
  const line = `  over the shoulder, ${canary ? 'Ctrl' : 'Alt'} held over the vines: ${named || 'no tooltip'}`;
  return { lines: [line], problems };
}
