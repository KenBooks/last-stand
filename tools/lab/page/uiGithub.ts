// The link to the game's source on GitHub (`.gh-link` in the pause menu and How to play, `.ld-gh` on the loading
// screen): `lab ui`'s `loading`, `help` and `pause` states check it's shown whole, clear of every other control
// beside it, and a finger's height on touch. The canary pushes it out of the window. Every box is read where it's
// shown: the UI kit draws the pause menu and How to play, their page's elements kept out of sight (`boxOf`).
import { boxText, describe } from './uiKit';
import type { Found, Planted } from './uiKit';
import { boxOf, revealOf, seenOf, type Lab } from './lab';
import { plantLayout } from './kitPlant';

/** the links, wherever they are */
const LINKS = '.gh-link, .ld-gh';
/** what else takes a click or a tap near a link: it mustn't lie over any of them */
const CONTROLS = 'button, a[href], input, select, summary, [role="tab"]';
/** text a link stands beside, which it mustn't cover either (the loading screen's tip, the link under it) */
const BESIDE = '.ld-tip, .ld-sub, .ld-bar';
/** a finger's height on touch, in css px as the screen shows it (the controls' least, `src/ui/AGENTS.md`) */
const FINGER_PX = 28;
/** how far the canary moves a link down, in css px: past any window */
const CANARY_SHIFT_PX = 20000;
/** the canary's plant: a link moved out of the window */
export const GITHUB_CANARY: Planted = { name: 'GitHub link out of the window', what: 'the GitHub link pushed out' };

/** `box` as `boxText` takes it */
function placed(box: DOMRect): string {
  return boxText({ x: box.left, y: box.top, w: box.width, h: box.height });
}

/** whether `element` is drawn: a box of its own where it's shown, and seen */
function drawn(element: Element): boolean {
  const box = boxOf(element);
  if (box.width === 0 || box.height === 0) return false;
  return seenOf(element);
}

/** whether two boxes overlap by more than a pixel's rounding */
function overlap(a: DOMRect, b: DOMRect): boolean {
  const across = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const down = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  return across > 1 && down > 1;
}

/** `link` scrolled into its box's view where it's shown, as a player would scroll it to reach it (How to play's
 *  Got it lies under the fold with it on a short screen), and the frames run for it to show there. */
async function scrolledTo(lab: Lab, link: HTMLElement): Promise<void> {
  revealOf(link);
  await lab.step(2);
}

/** the problems of one shown link `link`, in `state`, as it shows scrolled to */
function linkProblems(link: HTMLElement, state: string): string[] {
  const problems: string[] = [];
  const box = boxOf(link);
  const inside = box.left >= 0 && box.top >= 0 && box.right <= innerWidth && box.bottom <= innerHeight;
  if (!inside) problems.push(`${state}: GitHub link out of the window (${placed(box)})`);
  const room = link.closest('.modal-box, #loading') ?? document.body;
  for (const other of room.querySelectorAll(`${CONTROLS}, ${BESIDE}`)) {
    if (other === link || link.contains(other) || other.contains(link) || !drawn(other)) continue;
    if (overlap(box, boxOf(other))) problems.push(`${state}: GitHub link over ${describe(other)}`);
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
export async function githubFits(state: string, canary: boolean, lab: Lab): Promise<Found> {
  const shown = [...document.querySelectorAll<HTMLElement>(LINKS)].filter(drawn);
  if (shown.length === 0) return { lines: ['  no GitHub link shown'], problems: [`${state}: no GitHub link shown`] };
  const problems: string[] = [];
  const lines: string[] = [];
  for (const link of shown) {
    await scrolledTo(lab, link);
    lines.push(`  GitHub link ${placed(boxOf(link))}`);
    // (planted through the kit where it draws the link: an inline style moves nothing it draws)
    const unplant = canary && link === shown[0] ? await plantLayout(lab, link, { down: CANARY_SHIFT_PX }) : null;
    problems.push(...linkProblems(link, state));
    await unplant?.();
  }
  return { lines, problems };
}
