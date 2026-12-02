// The lobby's line about a co-op room drawn by the engine (ui/kit's sheet; #973), rule for rule from `_coop.scss`'s
// `#coop-bar`: the room's code and who's in it, under the village's crest. The crest stays on the page (its letters
// are the loading screen's logo gathered into it), so the bar's element stays laid out under it and takes the click
// (`.kit-ghost`, painting nothing), `coop.ts` writing it as before, and its panel stands at the element's box each
// frame, gone where the element shows nothing (solo, or the crest hidden under a screen the kit draws). Sizes are px
// of the lobby's scale.
import { Panel, LAYERS, layer, onFrame } from './kit/panel';
import { SheetTree, type Sheet } from './kit/sheet';
import { shownOnPage } from './kit/shownOnPage';
import { INK, INK_DIM } from './kit/theme';
import { uiScales } from './scale';

/** `$ally-text`, the room's code */
const ALLY_TEXT = '#9ccfff';
/** the bar's fill and border, and both brightened by its hover's `filter: brightness(1.25)` */
const FILL: [string, string] = ['#141a22', '#0a0d12'];
const FILL_LIT: [string, string] = ['#19202b', '#0c1017'];
const BORDER = 'rgba(106,184,255,.45)';
const BORDER_LIT = 'rgba(132,230,255,.5)';

const hovered = (element: Element): boolean => element.matches(':hover');

const BAR: Sheet = [
  { at: '#coop-bar', flex: true, box: { direction: 'row', alignItems: 'baseline', justify: 'between', gap: 10,
    width: '100%', height: '100%', padding: [6, 10], border: 1 },
  look: (element) => ({ fill: hovered(element) ? FILL_LIT : FILL, border: hovered(element) ? BORDER_LIT : BORDER,
    radius: 3 }), text: { size: 15, color: INK } },
  { at: '#coop-bar .cb-room', box: { shrink: 0 }, text: { whole: true } },
  { at: '#coop-bar .cb-room b', text: { face: 'display', spacing: 2, color: ALLY_TEXT } },
  { at: '#coop-bar .cb-who', box: { minWidth: 0, overflow: 'hidden' }, text: { color: INK_DIM, whole: true } },
];

/** The bar drawn by the engine from now on, where the page lays it out. */
export function drawCoopBar(): void {
  const page = document.getElementById('coop-bar');
  if (!page) return;
  page.classList.add('kit-ghost');
  const room = new Panel(layer(LAYERS.lobby), { position: 'absolute', inset: 0 }, {}, 'ui');
  let tree: SheetTree | null = null;
  let at = '';
  onFrame(() => {
    const shown = shownOnPage(page) && page.checkVisibility({ visibilityProperty: true });
    if (!shown) {
      tree?.remove();
      tree = null;
      at = '';
      return;
    }
    const box = page.getBoundingClientRect();
    const k = uiScales.ui;
    const place = `${box.left},${box.top},${box.width},${box.height},${k}`;
    if (place !== at) {
      room.style({ position: 'absolute', inset: [box.top / k, 'auto', 'auto', box.left / k], width: box.width / k,
        height: box.height / k });
      at = place;
    }
    tree ??= new SheetTree(page, BAR, 'ui', room);
  });
}
