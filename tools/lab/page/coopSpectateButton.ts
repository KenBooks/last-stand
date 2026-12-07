// `lab coop --scenarios watch-join`'s Spectate button (#956, from Kenneth: after "Stay in the village" the player must
// still be able to spectate, by a small button always there while the party's run goes on). The popup's Stay pressed,
// the button read where it stands (inside the window, under the room's badge, over none of the village's top, found at
// its own middle, a finger's height on touch, its key shown with a mouse alone), and pressed by its key as a player
// presses it. Its canary hides it, which must be found (tools/lab/node/coopWatchJoin.mjs drives and judges it).
import { boxOf, elementUnder, middleOf, seenOf, type Lab, type Screen } from './lab';

/** the least a touch button's height, css px (a finger's: `src/ui/AGENTS.md`) */
const FINGER_PX = 44;
/** what the button may not lie over: the village's crest and the controls along the screen's top */
const AROUND = ['#coop-bar', '.menu-crest .logo', '#minimap-wrap', '#touch-village', '#btn-pause', '#btn-full',
  '#btn-view', '#btn-scores', '#party', '#in-progress'];
/** the canary's plant: whether the button was hidden as it was planted, put back as it ends (`hidden`, the class
 *  the engine's sheet reads: a page style reached only the page's copy, out of sight) */
let hiddenBefore: boolean | null = null;

/** What the button shows and where. */
export interface SpectateButtonSeen {
  shown: boolean;
  text: string;
  /** its box wholly inside the window */
  inside: boolean;
  /** found at its own middle: nothing over it */
  pressable: boolean;
  /** what of `AROUND` it lies over */
  over: string[];
  /** a finger's height (judged in touch mode alone) */
  fingerHigh: boolean;
  /** its key's cap shows */
  keyShown: boolean;
  touch: boolean;
}

/** The element `selector` names, where it shows (where the engine draws it, for one it draws), if it does. */
function shownBox(selector: string): DOMRect | null {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element || !seenOf(element)) return null;
  const box = boxOf(element);
  return box.width >= 1 && box.height >= 1 ? box : null;
}

const overlap = (a: DOMRect, b: DOMRect): boolean =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/** The button as it shows now. */
export function coopSpectateButton(): SpectateButtonSeen {
  const button = document.getElementById('watch-run');
  if (!button) throw new Error('lab: coop: watch-join: no #watch-run on this page');
  const touch = document.body.classList.contains('touch');
  const box = shownBox('#watch-run');
  const key = shownBox('#watch-run .k');
  const text = (button.textContent ?? '').replace(/\s+/g, ' ').trim();
  if (!box) {
    return { shown: false, text, inside: false, pressable: false, over: [], fingerHigh: false, keyShown: false, touch };
  }
  const top = elementUnder(middleOf(button).x, middleOf(button).y);
  return {
    shown: true,
    text,
    inside: box.left >= 0 && box.top >= 0 && box.right <= innerWidth && box.bottom <= innerHeight,
    pressable: !!top && (top === button || button.contains(top)),
    over: AROUND.filter((selector) => {
      const other = shownBox(selector);
      return other !== null && overlap(box, other);
    }),
    fingerHigh: !touch || box.height >= FINGER_PX - 0.5,
    keyShown: key !== null,
    touch,
  };
}

/** The popup's Stay in the village pressed: tapped by a finger (`touch`), else clicked. No frame runs. */
export async function coopStay(lab: Lab, { touch }: { touch: boolean }): Promise<void> {
  const stay = document.querySelector<HTMLButtonElement>('#in-progress .ip-stay');
  if (!stay?.offsetParent) throw new Error('lab: coop: watch-join: no Stay in the village to press');
  if (touch) await lab.tap(middleOf(stay));
  else await lab.clickOn(stay);
}

/** This page put on `screen`, a mouse moved over its foot where `!touch` (touch mode follows the last pointer), so the
 *  button shows as that pointer's player sees it. Throws if touch mode stayed on. */
export async function coopButtonOn(lab: Lab, { screen, touch }: { screen: Screen; touch: boolean }): Promise<void> {
  await lab.showOn(screen);
  if (touch) return;
  // (two moves: touch mode ends on a mouse's move with movement in it, which its first has none of: src/ui/touch.ts)
  await lab.mouseTo({ x: innerWidth * 0.5, y: innerHeight * 0.95 });
  await lab.mouseTo({ x: innerWidth * 0.52, y: innerHeight * 0.95 });
  if (document.body.classList.contains('touch')) throw new Error('lab: coop: watch-join: the mouse left touch mode on');
}

/** The button's key, O, pressed as a player presses it (heard at the next frame). */
export async function coopSpectateKey(lab: Lab): Promise<void> {
  await lab.press('KeyO');
}

/** The canary: the button kept from showing while `on`. */
export function coopHideSpectateButton(_lab: Lab, { on }: { on: boolean }): void {
  const button = document.getElementById('watch-run');
  if (!button) return;
  if (on && hiddenBefore === null) {
    hiddenBefore = button.classList.contains('hidden');
    button.classList.add('hidden');
  } else if (!on && hiddenBefore !== null) {
    button.classList.toggle('hidden', hiddenBefore);
    hiddenBefore = null;
  }
}
