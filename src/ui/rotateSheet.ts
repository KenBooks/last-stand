// A phone held upright told to turn it (`#rotate`, `landscape.ts`) drawn by the engine (ui/kit's sheet; #973), rule
// for rule from `_responsive.scss`: over everything, the whole screen dark, the phone and its arrow and the words in
// the accent. It shows where the page's rule would show it: on a phone's upright screen once the lobby is entered
// (`body.landscape-only.loaded`) but in the hall, or as a hero is chosen there (`turn-asked`); a class of its own,
// `.on`, follows those as the body's classes and the screen's shape change, so the kit hears it.
import { accent } from './diagFrame';
import { Panel, layer } from './kit/panel';
import { SheetTree, type Sheet } from './kit/sheet';
import { uiScales } from './scale';

/** its layer (`z-index: 200`): over every other, the Alt cursor's too */
const LAYER = 200;
/** where the page's rule shows it: an upright phone's screen */
const UPRIGHT_PHONE = '(orientation: portrait) and (max-width: 600px)';
/** the body's classes it shows under (the page's rule's selectors) */
const SHOWN_UNDER = 'body.landscape-only.loaded:not(.in-hall), body.turn-asked';

/** A length of the page's css px as px of the lobby's scale (the page's rule isn't zoomed). */
const css = (px: number): number => px / uiScales.ui;

const SHEET: Sheet = [
  { at: '#rotate', box: { display: 'none' } },
  {
    at: '#rotate.on',
    flex: true,
    hits: true,
    box: () => ({ display: 'flex', position: 'absolute', inset: 0, direction: 'column', alignItems: 'center',
      justify: 'center', gap: css(18), padding: css(24) }),
    look: { fill: '#050303' },
    text: () => ({ face: 'display', size: css(20), color: accent(), align: 'center' }),
  },
  { at: '#rotate svg', box: () => ({ width: css(84), height: css(84), shrink: 0 }), picture: () => [css(84), css(84)] },
];

/** Whether the page's rule shows the notice now. */
const shownNow = (): boolean => matchMedia(UPRIGHT_PHONE).matches && document.body.matches(SHOWN_UNDER);

/** The notice drawn by the engine from now on, its page element out of sight, its `.on` following the page. */
export function drawRotate(): void {
  const page = document.getElementById('rotate');
  if (!page) return;
  page.classList.toggle('kit-mirror', true);
  const follow = (): void => {
    page.classList.toggle('on', shownNow());
  };
  new MutationObserver(follow).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  matchMedia(UPRIGHT_PHONE).addEventListener('change', follow);
  follow();
  const room = new Panel(layer(LAYER), { position: 'absolute', inset: 0 }, {}, 'ui');
  new SheetTree(page, SHEET, 'ui', room);
}
