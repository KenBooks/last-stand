// `lab decor`'s placement menu read on every screen the UI is checked at (src/ui/AGENTS.md: desktops, a small
// window, a tablet each way, phones each way, the last four by a finger). Its cards' words: none may be clipped (a
// name wider than its box, or past its two lines; a badge wider than its pill) or end in an ellipsis (from review,
// the PC Manager's of Kenneth's round 9: "Bookcase by the door, ..." stood four times over, and the word that told
// the four apart was the one the ellipsis took), and the cards stay one size. Its room (`decorMenuRoom.ts`): on a
// phone's tabs the room's tab is turned to and pictured. `--canary` writes a curio's name too long for two lines into
// its card; it must be seen.
import type { Lab, Screen } from './lab';
import type { Findings } from './decorStand';
import { menuRoomRead } from './decorMenuRoom';
import { moreBelowRead, picturesCome } from './decorPictures';
import { boxOf, revealOf } from './lab';
import { wordsSpill } from './uiButtonRead';
import { putAway } from '../../../src/perf/consent';
import { drawnFor } from '../../../src/ui/kit/press';
import { uiScales } from '../../../src/ui/scale';
import type { Panel } from '../../../src/ui/kit/panel';

/** a screen the menu is read on, and whether it's played by a finger (touch mode, its markers a finger's size) */
export interface MenuScreen { screen: Screen; touch: boolean }

/** the screens: by the mouse first, then by a finger (a mouse's move after the first tap would end touch mode) */
export const SCREENS: readonly MenuScreen[] = [
  { screen: { width: 1920, height: 1080, ratio: 1 }, touch: false },
  { screen: { width: 1280, height: 720, ratio: 1 }, touch: false },
  { screen: { width: 1024, height: 700, ratio: 1 }, touch: false },
  { screen: { width: 1180, height: 820, ratio: 2 }, touch: true },
  { screen: { width: 820, height: 1180, ratio: 2 }, touch: true },
  { screen: { width: 844, height: 390, ratio: 3 }, touch: true },
  { screen: { width: 390, height: 844, ratio: 3 }, touch: true },
  { screen: { width: 360, height: 640, ratio: 3 }, touch: true },
];
/** what the canary writes as a curio's name: more than two lines in any card */
const CANARY_NAME = 'A curio whose name runs on well past anything a card of the menu could hold, past two lines of '
  + 'it at any screen this menu is drawn on, so the check must find it cut';
/** how far a box may be off (px: its edges' rounding) */
const SLACK = 1;
/** frames stepped after a screen is changed or a finger tapped */
const LAID_OUT = 3;

const menu = (): HTMLElement => document.getElementById('curios')!;

/** The widest line of words drawn squeezed into a box narrower than they are, inside `panel` (px of the lobby's
 *  scale it lacks), or 0: the kit squeezes a line too long for its box, never spills it, so its box alone reads
 *  nothing wrong. */
function squeezed(panel: Panel): number {
  const own = panel.wordsWide;
  const box = own === null ? null : panel.rect();
  let most = own !== null && box && box.w > 0 ? Math.max(0, own - box.w / uiScales.ui) : 0;
  for (const inside of panel.inside) most = Math.max(most, squeezed(inside));
  return most;
}

/** Why `part`, drawn by the engine in its place, shows its words cut, or null when they're whole: its words
 *  drawn past its box or squeezed into it, or its box past its card's. */
function cutAsDrawn(part: HTMLElement, card: DOMRect): string | null {
  const panel = drawnFor(part);
  if (!panel) return 'not drawn';
  const box = boxOf(part);
  const spill = wordsSpill(panel, box);
  if (spill > SLACK) return `words drawn ${spill.toFixed(1)} px past their box`;
  const lacking = squeezed(panel);
  if (lacking > SLACK) return `words squeezed into a box ${lacking.toFixed(1)} px short of them`;
  if (box.top < card.top - SLACK || box.bottom > card.bottom + SLACK) return 'past its card';
  return null;
}

/** Why `part` (a card's `.cu-name` or `.cu-where`) shows its words cut, or null when they're whole. */
export function cutIn(part: HTMLElement, card: DOMRect): string | null {
  if (part.closest('.kit-mirror')) return cutAsDrawn(part, card);
  const style = getComputedStyle(part);
  const box = part.getBoundingClientRect();
  if (style.textOverflow === 'ellipsis' && style.overflowX !== 'visible') return 'ends in an ellipsis';
  if (part.scrollWidth > part.clientWidth + SLACK) return `${part.scrollWidth} px of words in ${part.clientWidth}`;
  if (part.scrollHeight > part.clientHeight + SLACK) return `${part.scrollHeight} px of lines in ${part.clientHeight}`;
  if (box.top < card.top - SLACK || box.bottom > card.bottom + SLACK) return 'past its card';
  return null;
}

/** Each part of each card whose words are cut, as "<words>: why". */
function cutWords(): string[] {
  const cut: string[] = [];
  for (const card of menu().querySelectorAll<HTMLElement>('.cu-pieces .cu-item')) {
    const box = boxOf(card);
    for (const part of card.querySelectorAll<HTMLElement>('.cu-name, .cu-where')) {
      const why = cutIn(part, box);
      if (why) cut.push(`"${part.textContent}": ${why}`);
    }
  }
  return cut;
}

/** The cards' sizes, as "w x h" each. */
function cardSizes(): { said: string; uneven: boolean } {
  const cards = [...menu().querySelectorAll<HTMLElement>('.cu-pieces .cu-item')];
  const sizes = new Set(cards.map((card) => {
    const box = boxOf(card);
    return `${Math.round(box.width)}x${Math.round(box.height)}`;
  }));
  return { said: [...sizes].join('/'), uneven: sizes.size > 1 };
}

/** The page put in touch mode by a finger's tap on the menu's title (a tap on the world would land on the menu). */
export async function tappedIn(lab: Lab): Promise<boolean> {
  // (scrolled into view first: on an upright phone the menu's box scrolls, and the title's place lay over a card)
  revealOf(menu().querySelector<HTMLElement>('.sm-title')!, 'start');
  await lab.step(LAID_OUT);
  await window.__labClock.realFrame();
  const title = boxOf(menu().querySelector<HTMLElement>('.sm-title')!);
  await lab.tap({ x: title.left + title.width / 2, y: title.top + title.height / 2 });
  await lab.step(LAID_OUT);
  return document.body.classList.contains('touch');
}

/** Whether the room's panel is out of sight (a phone's tabs showing the cards'). */
export const roomHidden = (): boolean => menu().querySelector<HTMLElement>('.cu-room')!.offsetParent === null;

/** A phone's tab `tab` turned to, as its player does (a tap by a finger, else a click), where it isn't shown. */
export async function turnTo(lab: Lab, tab: 'pieces' | 'spots', touch: boolean): Promise<void> {
  const panel = menu().querySelector<HTMLElement>(tab === 'spots' ? '.cu-room' : '.cu-pieces')!;
  if (panel.offsetParent !== null) {
    await drawnNow(lab, panel);
    return;
  }
  const button = menu().querySelector<HTMLElement>(`.cu-tab[data-tab="${tab}"]`)!;
  if (touch) {
    // (the engine's hits laid out where it draws the tab, as `tappedIn` waits for them)
    await window.__labClock.realFrame();
    const at = boxOf(button);
    await lab.tap({ x: at.left + at.width / 2, y: at.top + at.height / 2 });
  } else await lab.clickOn(button);
  await lab.step(LAID_OUT);
  await drawnNow(lab, panel);
}

/** the most rounds waited for a panel just shown to be drawn by the engine */
const DRAWN_ROUNDS = 10;

/** Waits till the engine draws `panel`, just shown on the page: its room's walls are pictures it makes first (read
 *  at once, a phone's room read its markers 0 px and every wall wider than its view). */
async function drawnNow(lab: Lab, panel: HTMLElement): Promise<void> {
  await lab.madeWhole();
  for (let round = 0; round < DRAWN_ROUNDS && boxOf(panel).width < 1; round++) {
    await window.__labClock.realFrame();
    await lab.step(LAID_OUT);
  }
}

/** The menu (open, every curio owned) read on each screen for words cut and its room, the canaries planted on each;
 *  the screen and the mouse put back as they were. */
export async function menuTextRead(lab: Lab, f: Findings, canary: boolean): Promise<void> {
  const was: Screen = { width: innerWidth, height: innerHeight, ratio: devicePixelRatio };
  const planted = menu().querySelector<HTMLElement>('.cu-pieces .cu-item .cu-name')!;
  const name = planted.textContent;
  await picturesCome(lab, f, canary);
  for (const { screen, touch } of SCREENS) {
    await lab.showOn(screen);
    // (the lab's boot, judged slow, asks for a report, again as the screen changes: the prompt stands over every
    // modal, as its z-index has it on the page, and over a phone's tabs, which a tap then missed)
    putAway();
    await lab.step(LAID_OUT);
    const size = `${screen.width}x${screen.height}`;
    if (touch && !await tappedIn(lab)) {
      f.problems.push(`the curios menu at ${size}: a tap left the page out of touch mode`);
    }
    await turnTo(lab, 'pieces', touch);
    // (the kit lays the planted name out a frame or two later)
    if (canary) {
      planted.textContent = CANARY_NAME;
      await lab.step(LAID_OUT);
    }
    const cut = cutWords();
    const cards = cardSizes();
    if (canary) {
      planted.textContent = name;
      await lab.step(LAID_OUT);
    }
    f.lines.push(`the menu's words at ${size}${touch ? ' by touch' : ''}: ${cut.length} cut, cards ${cards.said} px`);
    for (const each of cut) f.problems.push(`the curios menu at ${size}: words cut: ${each}`);
    if (cards.uneven) f.problems.push(`the curios menu at ${size}: its cards aren't one size (${cards.said})`);
    await moreBelowRead(lab, f, size, canary);
    f.moments.push(await lab.screen(`decor-menu-${size}`, [`the curios menu at ${size}`], '#curios .cu-box'));
    const tabbed = roomHidden();
    await turnTo(lab, 'spots', touch);
    await menuRoomRead(lab, f, size, touch, canary);
    if (tabbed) {
      f.moments.push(await lab.screen(`decor-menu-room-${size}`, [`the curios menu's room tab at ${size}`],
        '#curios .cu-box'));
      await turnTo(lab, 'pieces', touch);
    }
  }
  await lab.showOn(was);
  await mouseBack(lab);
}

/** The mouse back after a finger: moved, so touch mode ends, and a click on the menu's title, which draws the room
 *  again for the mouse at once (else it's drawn a moment later by the browser's clock, maybe under a click). */
export async function mouseBack(lab: Lab): Promise<void> {
  await lab.mouseTo({ x: 2, y: 2 });
  await lab.mouseTo({ x: 4, y: 4 });
  await lab.clickOn(menu().querySelector<HTMLElement>('.sm-title')!);
  await lab.step(LAID_OUT);
}

/** Whether the planted name too long for its card was seen. */
export function menuTextCanaries(f: Findings): Record<string, boolean> {
  return { 'a curio\'s name too long for its card': f.problems.some((p) => p.includes('words cut: "A curio whose')) };
}
