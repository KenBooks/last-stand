// The link to the game's source on GitHub (`.gh-link` in the pause menu and How to play, `.ld-gh` on the loading
// screen): `lab ui`'s `loading`, `help` and `pause` states check it's shown whole, clear of every other control
// beside it, and a finger's height on touch. The canary pushes it out of the window.
import { boxText, describe } from './uiKit';
import type { Found, Planted } from './uiKit';

/** the links, wherever they are */
const LINKS = '.gh-link, .ld-gh';
/** what else takes a click or a tap near a link: it mustn't lie over any of them */
const CONTROLS = 'button, a[href], input, select, summary, [role="tab"]';
/** text a link stands beside, which it mustn't cover either (the loading screen's tip, the link under it) */
const BESIDE = '.ld-tip, .ld-sub, .ld-bar';
/** a finger's height on touch, in css px as the screen shows it (the controls' least, `src/ui/AGENTS.md`) */
const FINGER_PX = 28;
/** how far the canary moves a link, in its own css px: past any window, however its modal is zoomed */
const CANARY_SHIFT_PX = 20000;
/** the canary's plant: a link moved out of the window */
export const GITHUB_CANARY: Planted = { name: 'GitHub link out of the window', what: 'the GitHub link pushed out' };

/** `box` as `boxText` takes it */
function placed(box: DOMRect): string {
  return boxText({ x: box.left, y: box.top, w: box.width, h: box.height });
}

/** whether `element` is drawn: a box of its own and not hidden by the page */
function drawn(element: Element): boolean {
  const box = element.getBoundingClientRect();
  if (box.width === 0 || box.height === 0) return false;
  const style = getComputedStyle(element);
  return style.visibility !== 'hidden' && Number(style.opacity) > 0;
}

/** whether two boxes overlap by more than a pixel's rounding */
function overlap(a: DOMRect, b: DOMRect): boolean {
  const across = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const down = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  return across > 1 && down > 1;
}

/** the box round `link` that scrolls it, if one does (How to play's on a short screen, its Got it under it too) */
function scrollerOf(link: HTMLElement): HTMLElement | null {
  for (let box = link.parentElement; box; box = box.parentElement) {
    const overflow = getComputedStyle(box).overflowY;
    const scrolls = overflow === 'auto' || overflow === 'scroll';
    if (scrolls && box.scrollHeight > box.clientHeight) return box;
  }
  return null;
}

/**
 * `measure` run with `link` scrolled into its box's view, as a player would scroll it to reach it (How to play's Got it
 * lies under the fold with it on a short screen), the scroll put back after.
 */
function scrolledTo<T>(link: HTMLElement, measure: () => T): T {
  const scroller = scrollerOf(link);
  if (!scroller) return measure();
  const before = scroller.scrollTop;
  const view = scroller.getBoundingClientRect();
  const own = link.getBoundingClientRect();
  // in the box's own pixels: the modals are zoomed by --ui, and a scroll by the screen's fell short
  const zoomed = view.height / scroller.offsetHeight;
  if (own.bottom > view.bottom) scroller.scrollTop += (own.bottom - view.bottom) / zoomed;
  if (own.top < view.top) scroller.scrollTop -= (view.top - own.top) / zoomed;
  const measured = measure();
  scroller.scrollTop = before;
  return measured;
}

/** the problems of one shown link `link`, in `state`, as it shows scrolled to */
function linkProblems(link: HTMLElement, state: string): string[] {
  const problems: string[] = [];
  const box = link.getBoundingClientRect();
  const inside = box.left >= 0 && box.top >= 0 && box.right <= innerWidth && box.bottom <= innerHeight;
  if (!inside) problems.push(`${state}: GitHub link out of the window (${placed(box)})`);
  const room = link.closest('.modal-box, #loading') ?? document.body;
  for (const other of room.querySelectorAll(`${CONTROLS}, ${BESIDE}`)) {
    if (other === link || link.contains(other) || other.contains(link) || !drawn(other)) continue;
    if (overlap(box, other.getBoundingClientRect())) problems.push(`${state}: GitHub link over ${describe(other)}`);
  }
  if (document.body.classList.contains('touch') && box.height < FINGER_PX) {
    problems.push(`${state}: GitHub link ${box.height.toFixed(1)} css px tall on touch, under ${FINGER_PX}`);
  }
  const target = link.getAttribute('target');
  const rel = link.getAttribute('rel') ?? '';
  if (target !== '_blank' || !rel.includes('noopener') || !rel.includes('noreferrer')) {
    problems.push(`${state}: GitHub link opens with target=${target} rel="${rel}"`);
  }
  return problems;
}

/**
 * Every GitHub link shown: within the window, over no other control beside it, a finger's height on touch, opened in
 * a new tab without an opener. `canary`: the first shown moved out of the window.
 */
export function githubFits(state: string, canary: boolean): Found {
  const shown = [...document.querySelectorAll<HTMLElement>(LINKS)].filter(drawn);
  if (shown.length === 0) return { lines: ['  no GitHub link shown'], problems: [`${state}: no GitHub link shown`] };
  const lines = shown.map((link) => `  GitHub link ${placed(link.getBoundingClientRect())}`);
  // a fixed shift past any window: one of the window's width, zoomed with its modal by --ui, stayed in it
  if (canary) shown[0].style.translate = `${CANARY_SHIFT_PX}px 0`;
  const problems = shown.flatMap((link) => scrolledTo(link, () => linkProblems(link, state)));
  if (canary) shown[0].style.translate = '';
  return { lines, problems };
}
