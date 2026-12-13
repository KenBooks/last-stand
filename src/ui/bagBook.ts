// The skill book over the run's bottom bar with the bag open on a desktop, drawn by the kit (#973; main's #1041:
// `_hud.scss`'s `.bb-above` and `#hud.bag .bb-book`, `_loadout.scss`'s book). There the bottom bar is the bag's key
// bar (`barInBag` in `menus.ts`, `#hud.bag`), and `loadoutEditor.ts` moves the page's book into `#bottombar
// .bb-book` (`placeBook`); the chevron beside the keys opens it (`#hud.book-open`). It stands in the room the bag's
// panel leaves at the window's left, centred over the bar, under the Frenzy's pips (`bottomBar.ts` raises them by its
// height, `bagBookHeight`). Its tiles take the pointer as the lobby's book does (`kit/forward.ts`): a click picks, a
// drag binds or clears. Sizes are px of the HUD's scale.
import { SheetTree, type Sheet } from './kit/sheet';
import { CONTROLS } from './controlsSheet';
import { LOADOUT } from './loadoutSheet';
import { bookTrim } from './fernTrim';
import { easeOut } from './kit/motion';
import { uiScales } from './scale';
import { shownBox } from './kit/press';
import type { PanelStyle } from '../engine/ui';

/** the book's room under the bar's top and from the window's left edge (px: `.bb-above`'s `bottom: 100% + 6px`) */
const ABOVE_BAR = 6;
/** the book's least margin from the room's sides (`max-width: calc(var(--bag-room) / var(--hud) - 40px)`) */
const SIDES = 40;

/** the top of the bottom bar's row on the screen (css px), told by `bottomBar.ts` as it lays it out */
let barTop: number | null = null;

/** The bottom bar's row stands with its top at `top` css px (none: not shown). */
export function barTopIs(top: number | null): void {
  barTop = top;
}

/** The room the bag's panel leaves at the window's left (css px): the window less the panel's width as the kit draws
 *  it. The page's `--bag-room` (`fitBagBar` in `hud.ts`) reads the page's panel, kept out of sight and 0 wide here, so
 *  the bar stood in the window's middle, 137 px into the panel. */
export function bagRoom(): number {
  const panel = document.querySelector('#menu .menu-right');
  const drawn = panel ? shownBox(panel).width : 0;
  if (drawn > 0) return innerWidth - drawn;
  const room = parseFloat(document.getElementById('hud')?.style.getPropertyValue('--bag-room') ?? '');
  return Number.isFinite(room) ? room : innerWidth;
}

/** Whether the book shows over the bar: the bag open where the bar is its key bar, and the book opened. */
function bookShown(): boolean {
  const hud = document.getElementById('hud');
  return !!hud && hud.classList.contains('bag') && hud.classList.contains('book-open') && barTop !== null;
}

/** `.bb-above` placed: across the bag's room, its foot `ABOVE_BAR` over the bar's top, what's in it centred. */
function placeAbove(): PanelStyle {
  if (!bookShown()) return { display: 'none' };
  const scale = uiScales.hud || 1;
  const right = (innerWidth - bagRoom()) / scale;
  const bottom = (innerHeight - (barTop ?? innerHeight)) / scale + ABOVE_BAR;
  return {
    display: 'flex', position: 'absolute', inset: ['auto', right, bottom, 0], direction: 'column',
    alignItems: 'center',
  };
}

/** the book's own box over the bar: as wide as its skills, no wider than its room */
function bookBox(): PanelStyle {
  const scale = uiScales.hud || 1;
  return { display: 'flex', padding: [12, 12, 12, 12], border: 1, maxWidth: bagRoom() / scale - SIDES };
}

const SHEET: Sheet = [
  ...CONTROLS,
  { at: '.bb-above', flex: true, box: placeAbove },
  // (the Frenzy's pips are the bottom bar's own: `frenzyPips.ts`)
  { at: '#frenzy', apart: true },
  { at: '.bb-book', flex: true, box: { direction: 'column', alignItems: 'center' } },
  ...LOADOUT,
  { at: '#hud.bag .lo-title', text: { color: '#ffedbe', weight: 700, size: 17 } },
  { at: '#hud.bag .lo-hint', text: { color: '#dccab1' } },
  { at: '#hud.bag .lo-style', text: { color: '#efa955' } },
  { at: '#hud.bag #spellbook .slot', box: { margin: [2, 1], width: 46, height: 46 },
    look: { radius: 2, border: '#291909', fill: '#030205' }, ring: '#986134',
    hover: { ring: '#fff0ac', lit: 1.2 } },
  {
    at: '#hud.bag.book-open .bb-book .lo-book',
    box: bookBox,
    look: { fill: ['#1d1210', '#040305'], border: '#331d0b', radius: 8,
      shadow: { blur: 14, y: 5, color: 'rgba(0,0,0,.86)' } },
    paint: bookTrim,
    ring: '#000',
    hits: true,
    enters: { time: 0.18, opacity: 0, shift: [0, 10], curve: easeOut },
  },
  // (`width: 0; min-width: 100%` on the page, so its words never widen the book: a wrapped text asks for no width
  // here already, and at 0 wide taffy sized the book's height with the hint wrapped, 26 px taller than main's)
  { at: '#hud.bag .bb-book .lo-head', box: { minWidth: '100%' } },
];

let tree: SheetTree | null = null;

/** The book over the bottom bar drawn by the kit from now on (the page's kept out of sight with the bar). */
export function drawBagBook(): void {
  const above = document.querySelector('#bottombar .bb-above');
  if (!above || tree) return;
  tree = new SheetTree(above, SHEET, 'hud');
}

/** How tall the book over the bar is drawn (px of the HUD's scale), 0 while it isn't. */
export function bagBookHeight(): number {
  if (!tree || !bookShown()) return 0;
  const box = tree.panel.rect();
  return box ? box.h / (uiScales.hud || 1) : 0;
}
