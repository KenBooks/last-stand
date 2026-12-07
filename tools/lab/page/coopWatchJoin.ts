// `lab coop --scenarios watch-join`: a player who joins the party in the middle of its run (#956, from play: a clear
// "Game in progress" as he joins, standing in the village, with the run to spectate). What the joiner's popup shows
// and where it lies, its Spectate pressed by a finger as a phone's player presses it, and what each game makes of
// the watcher once he watches (tools/lab/node/coopWatchJoin.mjs drives and judges it).
import { G } from '../../../src/state';
import { keepWatchUnsaid } from '../../../src/net/watchJoin';
import { ABANDON_HOLD_MS, showPause } from '../../../src/ui/menus';
import { putAway, setTraceConsent } from '../../../src/perf/consent';
import { boxOf, elementUnder, middleOf, realWait, seenOf, type Lab, type Screen } from './lab';

/** how much longer than its hold Leave the run is held (ms): its timer runs on the browser's clock */
const HOLD_SLACK_MS = 300;
/** how far down the screen the tap into touch mode lands, as a share of its height (below the left's tab and panels) */
const BESIDE_AT = 0.75;
/** frames run after that tap, for the touch controls to show */
const TOUCH_FRAMES = 2;
/** the least a touch button's height, css px (a finger's: `src/ui/AGENTS.md`) */
const FINGER_PX = 44;

/** What the joiner's popup shows, and whether it fits and takes its presses. */
export interface InProgressSeen {
  /** it shows */
  shown: boolean;
  title: string;
  /** its line saying what the party is doing */
  what: string;
  /** Spectate offered */
  watch: boolean;
  /** its box wholly inside the window */
  inside: boolean;
  /** each button shown found at its own middle (nothing over it) */
  pressable: boolean;
  /** each button shown at least a finger's height (judged in touch mode alone) */
  fingerHigh: boolean;
  touch: boolean;
}

/** The popup's element, or an error: a tree without it has no popup to judge. */
function popup(): HTMLElement {
  const box = document.getElementById('in-progress');
  if (!box) throw new Error('lab: coop: watch-join: no #in-progress on this page');
  return box;
}

/** The popup's buttons that show. */
function shownButtons(box: HTMLElement): HTMLButtonElement[] {
  return [...box.querySelectorAll<HTMLButtonElement>('.ip-buttons .btn')].filter((button) => seenOf(button));
}

/** Whether `element`'s own middle finds it (or what's in it): nothing lies over it there. */
function foundAtMiddle(element: Element): boolean {
  const at = middleOf(element);
  const top = elementUnder(at.x, at.y);
  return !!top && (top === element || element.contains(top));
}

/** What the joiner's popup shows now. */
export function coopInProgress(): InProgressSeen {
  const box = popup();
  const touch = document.body.classList.contains('touch');
  const shown = !box.classList.contains('hidden');
  const frame = boxOf(box.querySelector('.modal-box')!);
  const buttons = shownButtons(box);
  const text = (selector: string): string => (box.querySelector(selector)?.textContent ?? '').trim();
  return {
    shown,
    title: text('.sm-title'),
    what: text('.ip-what'),
    watch: buttons.some((button) => button.classList.contains('ip-watch')),
    inside: frame.left >= 0 && frame.top >= 0 && frame.right <= innerWidth && frame.bottom <= innerHeight,
    pressable: shown && buttons.length > 0 && buttons.every(foundAtMiddle),
    fingerHigh: !touch || buttons.every((button) => boxOf(button).height >= FINGER_PX - 0.5),
    touch,
  };
}

/** This page put on `screen`, and in touch mode where `touch`: a finger's tap on the popup's backdrop beside its box
 *  (the screen's middle, where `uiTouch.ts` taps, is the popup's own on a phone). Throws if touch mode didn't take. */
export async function coopPopupOn(lab: Lab, { screen, touch }: { screen: Screen; touch: boolean }): Promise<void> {
  // (the performance report's prompt off: the lab's screen changes read as a slow stretch, and it came up over the
  // popup's top and the watching bar; this page is the scenario's own, closed after it)
  setTraceConsent('off');
  putAway();
  await lab.showOn(screen);
  if (!touch || document.body.classList.contains('touch')) return;
  const box = boxOf(popup().querySelector('.modal-box')!);
  await lab.tap({ x: box.left / 2, y: innerHeight * BESIDE_AT });
  await lab.step(TOUCH_FRAMES);
  if (!document.body.classList.contains('touch')) throw new Error('lab: coop: watch-join: a tap left no touch mode');
}

/** The page as it shows now, on the screen it's on, as a PNG data URL (the DevTools protocol's capture:
 *  Playwright's own screenshot puts its 1920 by 1080 viewport back first). */
export async function coopScreenPicture(): Promise<string> {
  if (!window.__labScreenshot) throw new Error('lab: coop: watch-join: this page has no screenshots');
  return window.__labScreenshot();
}

/** Spectate pressed: tapped by a finger (`touch`), else clicked by the mouse. No frame runs. */
export async function coopSpectate(lab: Lab, { touch }: { touch: boolean }): Promise<void> {
  const button = popup().querySelector<HTMLButtonElement>('.ip-watch');
  if (!button?.offsetParent) throw new Error('lab: coop: watch-join: no Spectate to press');
  if (touch) await lab.tap(middleOf(button));
  else await lab.clickOn(button);
}

/** What a game makes of the party's watcher (slot `slot`) and of its own hero. */
export interface WatchSeen {
  /** its own hero's way out of the run ('' in it) */
  out: string;
  /** its own hero shown */
  shown: boolean;
  /** the watcher as this game has him: out of the run ('' in it), his hero shown */
  watcherOut: string;
  watcherShown: boolean;
  /** how many heroes this game counts in the run */
  inRun: number;
  /** the run's wave here (0 out of one) */
  wave: number;
}

/** What this game makes of the watcher in slot `slot` and of its own hero. */
export function coopWatchSeen(_lab: Lab, { slot }: { slot: number }): WatchSeen {
  const watcher = G.players.find((player) => player.slot === slot && !player.local) ?? null;
  return {
    out: G.player.out ?? '',
    shown: G.player.obj.visible,
    watcherOut: watcher?.out ?? '',
    watcherShown: !!watcher?.obj.visible,
    inRun: G.players.filter((player) => player.inRun).length,
    wave: G.run?.wave ?? 0,
  };
}

/** The watcher leaves the run he watches from the pause menu, Leave the run held through as a player holds it: he
 *  goes straight back to the village (`abandon` in main.ts), his way out of it forgotten there. */
export async function coopLeaveWatching(lab: Lab): Promise<void> {
  if (G.player.out !== 'watching') throw new Error('lab: coop: watch-join: leaving, and the joiner was not watching');
  showPause(true);
  // (the kit draws the menu a frame or more after the page shows it, the button where it's drawn: read at once, its
  // box was none and the press went to the screen's corner, as `coopLobby.ts` found)
  await lab.madeWhole();
  const at = middleOf(document.getElementById('btn-abandon')!);
  await lab.mouseDown(at);
  await realWait(ABANDON_HOLD_MS + HOLD_SLACK_MS);
  await lab.mouseUp(at);
  showPause(false);
}

/** The canary: this game's state never says it watches, while `on`. */
export function coopWatchUnsaid(_lab: Lab, { on }: { on: boolean }): void {
  keepWatchUnsaid(on);
}
