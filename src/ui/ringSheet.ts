// The tutorial's ring round what a step points at (`#tut-ring`, `placeRing` in `training.ts`) drawn by the engine
// (ui/kit's sheet; #973), from `_training.scss`'s rule: a gold border, its corners rounded (its amber glow left out), its
// opacity breathing from 1 to .4 over 1.4 s and back (the kit's `pulse`, still for reduced motion). `placeRing`
// still writes where it stands as the page's left, top, width and height (css px), read here as the lobby's px.
import { Panel, layer } from './kit/panel';
import { SheetTree, type Sheet } from './kit/sheet';
import { HIGHLIGHT } from './kit/theme';
import { uiScales } from './scale';

/** its layer (`z-index: 45`): over the HUD and the lobby's panels, under a modal's */
const LAYER = 45;

/** One of the ring's page style's lengths (css px) as px of the lobby's scale. */
const styled = (element: Element, side: 'left' | 'top' | 'width' | 'height'): number =>
  (parseFloat((element as HTMLElement).style[side]) || 0) / uiScales.ui;

const SHEET: Sheet = [
  { at: '#tut-ring', box: { display: 'none' } },
  {
    at: '#tut-ring.on',
    box: (element) => ({ display: 'flex', position: 'absolute',
      inset: [styled(element, 'top'), 'auto', 'auto', styled(element, 'left')],
      width: styled(element, 'width'), height: styled(element, 'height'), border: 2 }),
    // (no glow: the engine draws a panel's shadow under its whole box, and it washed the skill bar's icons gold)
    look: { border: HIGHLIGHT, radius: 7 },
    pulse: { period: 1.4, from: 1, to: 0.4 },
  },
];

/** The ring drawn by the engine from now on, its page element out of sight. */
export function drawRing(page: HTMLElement): void {
  page.classList.add('kit-mirror');
  const room = new Panel(layer(LAYER), { position: 'absolute', inset: 0 }, {}, 'ui');
  new SheetTree(page, SHEET, 'ui', room);
}
