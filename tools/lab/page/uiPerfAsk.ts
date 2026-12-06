// `lab ui`'s states of the prompt asking to send a performance report (src/perf/consent.ts): over the lobby, over the
// choice after a wave, and over it on touch. The prompt must lie inside the window, each button's label on one line
// and a finger's height on touch, and over none of what the screen shows round it (the choice, the touch HUD's
// corners, the bars). Its canary moves it up onto the choice, which must be found: the engine draws it, at the top
// `perf/consent.ts` writes as `calc(Npx / var(--ui, 1))` (`toastSheet.ts` reads no other form) and a frame later, so
// the plant is written so and read after the frames that draw it. Read at once as `0px`, the drawn prompt stood under
// the choice still, and the canary went unseen at every screen. Its buttons are read as drawn too: their labels'
// lines and heights were read off the page's out-of-sight copy, which the player never sees.
import { boxOf as drawnBox, kitDrawsItself, middleOf, type Lab } from './lab';
import { G } from '../../../src/state';
import { drawnFor } from '../../../src/ui/kit/press';
import type { Panel } from '../../../src/ui/kit/panel';
import { showDecision } from '../../../src/ui/hud';
import { askNow, putAway } from '../../../src/perf/consent';
import { recorder } from '../../../src/perf/recorder';
import { closeDecision, linesOf, unfolded } from './uiDecision';

/** What a state found besides its boxes: lines for its report, and its problems. */
export interface AskFound {
  lines: string[];
  problems: string[];
}

/** what the prompt may not lie over */
const AROUND = ['#decision', '#wavebadge', '#bottombar', '#btn-pause', '#btn-full', '#btn-scores', '#minimap-wrap',
  '#touch-skills', '#party', '#lobby-rail'];
/** the least height of its buttons on touch (css px): a finger's */
const BUTTON_PX = 28;
/** where a finger taps the world to put the page in touch mode, as shares of the window (clear of every control) */
const TAP_AT = { x: 0.5, y: 0.4 };
const TOUCH_FRAMES = 2;
/** the canary's prompt, moved to the window's top, where the choice stands (moved down to the middle, as it was, took
 *  it away from the choice: under it already on a 1080 screen, it was never planted there) */
const CANARY_TOP = 'calc(0px / var(--ui, 1))';
/** frames for the drawn prompt to follow its page's top */
const FOLLOWED = 3;
/** the problem the canary must raise */
export const ASK_CANARY = { name: 'lies over', what: 'the prompt moved up onto the choice' };
/** the label canary's problem: its long label drawn past its button */
export const LABEL_CANARY = { name: '"the canary\'s long label"', what: 'a label too long for its button' };
/** the label the canary gives Not now: wider than the prompt on any screen */
const LONG_LABEL = 'Not now, ask me again some other time '.repeat(4).trim();
/** how far past its button a label's box may reach (css px): its text shadows' reach and rounding */
const SPILL_SLACK = 2;

function boxOf(selector: string): DOMRect | null {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element?.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return null;
  // (where the engine draws it, for a page's element it draws in its place)
  const box = drawnBox(element);
  return box.width >= 1 && box.height >= 1 ? box : null;
}

const overlap = (a: DOMRect, b: DOMRect): boolean =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/** The prompt shown over the lobby: any slow stretch the game found itself let go first, as the game's look at it
 *  each second puts away a prompt asked for another (the lab's stepped frames read slow: on the lent laptop one was
 *  found before `perfAsk`, and its prompt was put away under the check, "the prompt isn't shown"). Asked, the
 *  session asks no more, so none is found after. */
export async function openPerfAsk(lab: Lab): Promise<void> {
  recorder.release();
  await askNow();
  await lab.step(1);
}

/** The prompt shown over the choice after a wave (the run's state). */
export async function openPerfAskBreak(lab: Lab): Promise<void> {
  showDecision();
  for (const animation of document.getElementById('decision')!.getAnimations({ subtree: true })) animation.finish();
  await unfolded(lab);
  await openPerfAsk(lab);
}

/** The same in touch mode, put there by a finger's tap on the world. */
export async function openPerfAskTouch(lab: Lab): Promise<void> {
  if (!document.body.classList.contains('touch')) {
    await lab.tap({ x: innerWidth * TAP_AT.x, y: innerHeight * TAP_AT.y });
    await lab.step(TOUCH_FRAMES);
  }
  await openPerfAskBreak(lab);
}

export function closePerfAsk(): void {
  putAway();
  if (G.run) closeDecision();
}

/** A button as the player sees it: where the engine draws it, its box drawn, how far its words reach past it, and
 *  one line (the kit keeps a button's words whole: `whole` on `.btn`); else the page's own box and lines. */
function buttonRead(button: HTMLElement): { lines: number; box: DOMRect; spill: number } {
  const panel = kitDrawsItself(button) ? drawnFor(button) : null;
  if (!panel) return { lines: linesOf(button), box: button.getBoundingClientRect(), spill: 0 };
  const box = drawnBox(button);
  return { lines: 1, box, spill: wordsSpill(panel, box) };
}

/** How far past `box` (css px) the furthest of `panel`'s texts (it and those inside it) is drawn: a line of runs
 *  kept whole (a button's words) is centred in its box however long, and a label too long for its button was drawn
 *  out past both its sides, 1629 px of words in a 525 px button, read as one line and as wide as its words. */
function wordsSpill(panel: Panel, box: DOMRect): number {
  const drawn = panel.said ? panel.rect() : null;
  let most = 0;
  if (drawn && drawn.w > 0) {
    const past = [box.left - drawn.x, drawn.x + drawn.w - box.right, box.top - drawn.y, drawn.y + drawn.h - box.bottom];
    most = Math.max(0, ...past);
  }
  for (const inside of panel.inside) most = Math.max(most, wordsSpill(inside, box));
  return most;
}

/** whether `inner` lies inside `outer`, to half a px */
const inside = (inner: DOMRect, outer: DOMRect): boolean => inner.left >= outer.left - 0.5
  && inner.right <= outer.right + 0.5 && inner.top >= outer.top - 0.5 && inner.bottom <= outer.bottom + 0.5;

/** The prompt's box, buttons and what's round it: lines and problems, as `state`'s. */
function askFound(state: string): AskFound {
  const box = boxOf('#perf-ask');
  if (!box) return { lines: [], problems: [`${state}: the prompt isn't shown`] };
  const lines = [`  the prompt: ${box.width.toFixed(0)}x${box.height.toFixed(0)} px, from ${box.top.toFixed(0)} px down`];
  const problems: string[] = [];
  if (box.left < 0 || box.top < 0 || box.right > innerWidth || box.bottom > innerHeight) {
    problems.push(`${state}: the prompt reaches past the window`);
  }
  const touch = document.body.classList.contains('touch');
  for (const button of document.querySelectorAll<HTMLElement>('#perf-ask .pa-buttons .btn')) {
    const label = button.textContent?.trim() ?? '';
    const { lines: count, box: drawn, spill } = buttonRead(button);
    const height = drawn.height;
    const fits = spill > SPILL_SLACK ? `its words ${spill.toFixed(0)} px past it` : 'its words inside it';
    const shownLabel = label === LONG_LABEL ? 'the canary\'s long label' : label;
    lines.push(`  ${shownLabel}: ${count} line${count === 1 ? '' : 's'}, ${fits}, ${height.toFixed(1)} px tall`);
    if (count > 1) problems.push(`${state}: the button "${shownLabel}" runs onto ${count} lines`);
    if (spill > SPILL_SLACK) {
      problems.push(`${state}: the button "${shownLabel}" has its words drawn ${spill.toFixed(0)} px past its edge`);
    }
    if (!inside(drawn, box)) problems.push(`${state}: the button "${shownLabel}" reaches past the prompt`);
    if (touch && height < BUTTON_PX) problems.push(`${state}: "${label}" is ${height.toFixed(1)} px tall (${BUTTON_PX} at least)`);
  }
  if (!document.querySelector('#perf-ask .pa-size')?.textContent?.endsWith('KB')) problems.push(`${state}: no size said`);
  for (const selector of AROUND) {
    const other = boxOf(selector);
    if (other && overlap(box, other)) problems.push(`${state}: the prompt lies over ${selector}`);
  }
  return { lines, problems };
}

/** a tap that made no click is waited for this long (ms of the browser's), then counted as lost */
const TAP_LOST_MS = 1500;

/** The page's element under a point, named by its id or class: what a finger there lands on as the page sees it. */
function nameAt(x: number, y: number): string {
  const element = document.elementFromPoint(x, y);
  if (!element) return 'nothing';
  return element.id ? `#${element.id}` : `${element.tagName.toLowerCase()}.${element.classList[0] ?? ''}`;
}

/** Whether `tap` ends within `TAP_LOST_MS` (a tap whose click the page never made doesn't). */
async function tapEnds(tap: Promise<void>): Promise<boolean> {
  const lost = new Promise<boolean>((resolve) => setTimeout(() => resolve(false), TAP_LOST_MS));
  return Promise.race([tap.then(() => true, () => false), lost]);
}

/**
 * Each of the prompt's buttons tapped by a finger where the engine draws it, its handler swapped for a recorder the
 * while (so Send sends nothing): every tap must press its button. From play: "on mobile cannot tap on send perf
 * report... nothing happens, it clicks under it instead": over the touch stick's pad (the screen's left half) the
 * stick took the finger and walked the hero.
 */
export async function promptTapped(lab: Lab, state: string): Promise<AskFound> {
  const lines: string[] = [];
  const problems: string[] = [];
  for (const button of document.querySelectorAll<HTMLElement>('#perf-ask .btn')) {
    if (!button.checkVisibility()) continue;
    const label = button.textContent?.trim() || button.className;
    const own = button.onclick;
    let pressed = false;
    button.onclick = () => { pressed = true; };
    const at = middleOf(button);
    const under = nameAt(at.x, at.y);
    try {
      await tapEnds(lab.tap(at));
      await lab.step(1);
    } finally {
      button.onclick = own;
    }
    lines.push(`  tapped "${label}" over ${under}: ${pressed ? 'pressed' : 'not pressed'}`);
    if (!pressed) problems.push(`${state}: a tap on "${label}" (over ${under}) didn't press it`);
  }
  return { lines, problems };
}

/** The prompt checked with Not now saying the canary's long label, which the kit draws as it follows the page. */
async function longLabelFound(state: string, lab: Lab): Promise<AskFound> {
  const later = document.querySelector<HTMLElement>('#perf-ask .pa-later');
  if (!later) return { lines: [], problems: [] };
  const said = later.textContent;
  later.textContent = LONG_LABEL;
  await lab.step(FOLLOWED);
  const planted = askFound(state);
  later.textContent = said;
  await lab.step(FOLLOWED);
  return planted;
}

/** The prompt checked; with the canary, again moved up onto the choice, and again with a label too long for its
 *  button (the run's states: the lobby has none). */
export async function perfAskShown(state: string, canary: boolean, lab: Lab): Promise<AskFound> {
  const found = askFound(state);
  if (!canary || !G.run) return found;
  const box = document.getElementById('perf-ask')!;
  const top = box.style.top;
  box.style.top = CANARY_TOP;
  await lab.step(FOLLOWED);
  const planted = askFound(state);
  box.style.top = top;
  await lab.step(FOLLOWED);
  const long = await longLabelFound(state, lab);
  return { lines: found.lines, problems: [...found.problems, ...planted.problems, ...long.problems] };
}
