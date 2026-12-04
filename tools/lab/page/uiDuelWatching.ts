// `lab ui`'s `duelWatching` and `duelWatchingTouch`: a duel watched (from play, Kenneth): the duel's score at the top
// (the names, the round's points, its time) and the watching bar (‹ Watching David › Free camera, the keys under it)
// written onto the page as `src/ui/duelHud.ts` and `src/ui/coop.ts` write them. The bar must stand clear under the
// score, both within the window and centred. Then its buttons are pressed as the player presses them: with the mouse
// alone, the page never in touch mode at any step (from play: "switching between mobile buttons and pc mode" as he
// clicked them); with a finger alone, the page in touch mode throughout, whatever else the device sends beside (a pen's
// press among the mouse's, the mouse's echo of each tap). Each press must reach its button. Its canaries: the bar at
// its old place, over the score (`WATCH_PLACE.clearsDuel`), and a real press of the other input's among the presses
// (a finger's among the mouse's, the mouse moved off among the finger's), each of which must be found.
import { boxOf, middleOf, type Lab } from './lab';
import type { Found } from './uiKit';
import { touchMode } from './uiTouch';

/** The watching bar's place as the commit lays it, where it says (`src/ui/downedPanels.ts`). */
interface DownedPanels { WATCH_PLACE?: { clearsDuel: boolean } }
const DOWNED = Object.values(import.meta.glob<DownedPanels>('../../../src/ui/downedPanels.ts', { eager: true }))[0];

/** frames for the page's writing to be drawn */
const SETTLE = 3;
/** frames after a press, for the page to follow it */
const AFTER_PRESS = 3;
/** how far from the button the canary's press of the other input lands (css px: past a tap's echo) */
const OTHER_AWAY = 80;
/** the most px the bar and the score may share (none) and the least gap between them */
const LEAST_GAP = 0;
/** what each part says: Kenneth's duel */
const WORDS: Record<string, string> = {
  '#duel-score .ds-a': 'Andrey', '#duel-score .ds-b': 'David', '#duel-score .ds-points': '0 : 0',
  '#duel-score .ds-note': '0:50', '#spectate .sp-name': 'Watching David',
  '#spectate .sp-keys': 'LMB next · RMB previous · Q / E turn · F free camera', '#spectate .sp-free': 'Free camera',
};
/** the pieces kept shown while the state is up: the game hides each, each frame, with no duel watched */
const KEPT = ['#duel-score', '#spectate'];
/** the bar's buttons, pressed in turn */
const BUTTONS = ['.sp-prev', '.sp-next', '.sp-free'];
/** the problems the canaries must raise */
export const DUEL_WATCHING_CANARIES = {
  place: { name: 'lies over the duel', what: 'the watching bar at its old place' },
  pointer: { name: 'touch mode', what: 'a press of the other input\'s among the presses' },
};

/** The page's `selector`. */
const element = (selector: string): HTMLElement => document.querySelector<HTMLElement>(selector)!;

/** `selector`'s class list kept from being hidden while the state is up (by a toggle or an add). */
function keepShown(selector: string): void {
  const classes = element(selector).classList;
  const toggle = classes.toggle.bind(classes);
  const add = classes.add.bind(classes);
  classes.toggle = (token: string, force?: boolean): boolean => (token === 'hidden' ? false : toggle(token, force));
  classes.add = (...tokens: string[]): void => add(...tokens.filter((token) => token !== 'hidden'));
  classes.remove('hidden');
}

/** `selector`'s class list as it was, hidden again. */
function letHide(selector: string): void {
  const classes = element(selector).classList as Partial<DOMTokenList>;
  delete classes.toggle;
  delete classes.add;
  element(selector).classList.add('hidden');
}

/** The bar laid where it was (the canary) or as the commit lays it. */
function oldPlace(old: boolean): void {
  if (DOWNED?.WATCH_PLACE) DOWNED.WATCH_PLACE.clearsDuel = !old;
}

/** The score and the watching bar written and shown, in touch mode where asked. */
export async function openDuelWatching(lab: Lab, touch: boolean): Promise<void> {
  if (touch) await touchMode(lab);
  for (const [selector, words] of Object.entries(WORDS)) element(selector).textContent = words;
  for (const selector of KEPT) keepShown(selector);
  await lab.step(SETTLE);
}

/** Both put away again, the bar where the commit lays it. */
export function closeDuelWatching(): void {
  for (const selector of KEPT) letHide(selector);
  oldPlace(false);
}

/** A box as words. */
const boxWords = (box: DOMRect): string =>
  `${box.width.toFixed(0)}x${box.height.toFixed(0)} px at ${box.left.toFixed(0)}, ${box.top.toFixed(0)}`;

/** Whether `inner` lies within `outer` (to half a px). */
const within = (inner: DOMRect, outer: DOMRect): boolean => inner.left >= outer.left - 0.5
  && inner.right <= outer.right + 0.5 && inner.top >= outer.top - 0.5 && inner.bottom <= outer.bottom + 0.5;

/** The score and the bar: each shown, within the window, centred, the bar under the score and clear of it. */
function placesChecked(found: Found): void {
  const window_ = new DOMRect(0, 0, innerWidth, innerHeight);
  const score = boxOf(element('#duel-score'));
  const bar = boxOf(element('#spectate'));
  found.lines.push(`  the score: ${boxWords(score)}`, `  the watching bar: ${boxWords(bar)}`);
  for (const [name, box] of [['score', score], ['watching bar', bar]] as const) {
    if (box.width < 1) {
      found.problems.push(`duelWatching: no ${name} shown`);
      continue;
    }
    if (!within(box, window_)) found.problems.push(`duelWatching: the ${name} reaches past the window`);
    if (Math.abs(box.left + box.width / 2 - innerWidth / 2) > 2) {
      found.problems.push(`duelWatching: the ${name} not centred`);
    }
  }
  const gap = bar.top - score.bottom;
  found.lines.push(`  the bar ${gap.toFixed(0)} px under the score`);
  if (gap < LEAST_GAP) {
    found.problems.push(`duelWatching: the watching bar lies over the duel's score (${(-gap).toFixed(0)} px into it)`);
  }
  for (const button of BUTTONS) {
    if (!within(boxOf(element(`#spectate ${button}`)), bar)) {
      found.problems.push(`duelWatching: ${button} runs out of the bar`);
    }
  }
}

/** A pointer event of `pointerType` sent at `at` as the browser sends one (untrusted: the game's mode reads it). */
function sendPointer(type: string, pointerType: string, at: { x: number; y: number }, moved = false): void {
  const init: PointerEventInit = {
    bubbles: true, composed: true, clientX: at.x, clientY: at.y, pointerType, isPrimary: true,
    movementX: moved ? 3 : 0, movementY: moved ? 2 : 0,
  };
  window.dispatchEvent(new PointerEvent(type, init));
}

/** What a device sends beside the input in hand, which must leave the mode as it is: with the mouse a pen's press (a
 *  touch laptop's pen held over it), with a finger the mouse's echo of the tap where it lifted (the system's). */
function sendNoise(at: { x: number; y: number }, touch: boolean): void {
  if (touch) {
    sendPointer('pointermove', 'mouse', at, true);
    sendPointer('pointerdown', 'mouse', at);
    sendPointer('pointerup', 'mouse', at);
    return;
  }
  sendPointer('pointerdown', 'pen', at);
  sendPointer('pointerup', 'pen', at);
}

/** The canary's plant: a real press of the other input's, away from the button (a finger's, or the mouse moved off). */
function sendOther(at: { x: number; y: number }, touch: boolean): void {
  const away = { x: at.x, y: at.y + OTHER_AWAY };
  if (touch) {
    sendPointer('pointermove', 'mouse', away, true);
    return;
  }
  sendPointer('pointerdown', 'touch', away);
  sendPointer('pointerup', 'touch', away);
}

/** One button pressed by the mouse (or a finger) and the noise beside it: the clicks it took, the mode after. */
async function pressed(lab: Lab, button: HTMLElement, touch: boolean, canary: boolean): Promise<[number, boolean]> {
  let clicks = 0;
  const count = (): void => {
    clicks++;
  };
  button.addEventListener('click', count);
  const at = middleOf(button);
  if (touch) await lab.tap(at);
  else await lab.click(at);
  sendNoise(at, touch);
  if (canary) sendOther(at, touch);
  await lab.step(AFTER_PRESS);
  button.removeEventListener('click', count);
  return [clicks, document.body.classList.contains('touch')];
}

/** Each button pressed by the mouse (or a finger): each reached, and the page's mode the input's at every step. */
async function pressesChecked(lab: Lab, touch: boolean, canary: boolean, found: Found): Promise<void> {
  const mode = touch ? 'a finger' : 'the mouse';
  for (const selector of BUTTONS) {
    const [clicks, inTouch] = await pressed(lab, element(`#spectate ${selector}`), touch, canary);
    found.lines.push(`  ${selector} pressed by ${mode}: ${clicks} click${clicks === 1 ? '' : 's'}, `
      + `${inTouch ? 'touch' : 'mouse'} mode`);
    if (clicks !== 1) found.problems.push(`duelWatching: ${selector} pressed by ${mode} clicked ${clicks} times`);
    if (inTouch !== touch) {
      const went = touch ? 'left touch mode' : 'went into touch mode';
      found.problems.push(`duelWatching: ${selector} pressed by ${mode} ${went}`);
    }
  }
}

/** The places, then the presses; with the canaries, the bar at its old place and the other input's press among them. */
export async function duelWatchingChecked(canary: boolean, lab: Lab, touch: boolean): Promise<Found> {
  const found: Found = { lines: [], problems: [] };
  if (canary && !DOWNED?.WATCH_PLACE) found.problems.push('duelWatching: no canary hold (WATCH_PLACE) to plant');
  oldPlace(canary);
  await lab.step(SETTLE);
  placesChecked(found);
  oldPlace(false);
  await lab.step(SETTLE);
  await pressesChecked(lab, touch, canary, found);
  return found;
}
