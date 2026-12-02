// Hollis's hunt's card drawn by the engine (ui/kit; #973, #929): in the minimap's column under the spoils and the
// training's tracker (`minimapColumn.ts`), beside the minimap on a short screen, left of the training's. It was only
// `#quest`, styled by `_quest.scss`: inside `#minimap-wrap`, which the kit keeps out of sight (`.kit-mirror`), so no
// player ever saw it while `lab quest` read its words off the page and passed (from play: the card was never
// there). The page's `#quest` stays, out of sight: `questTracker.ts` writes it as before (shown or hidden, its words,
// `found`), and the panels here follow it each frame.
import { Panel, onFrame } from './kit/panel';
import { standIn } from './kit/press';
import { input } from '../core/input';
import { minimapColumnPanels, minimapZoom, zoomed } from './minimapColumn';
import { uiScales } from './scale';
import type { Shadow, TextStyle } from './overlay/paint';
import { shownOnPage } from './kit/shownOnPage';

const GOLD = '#ffc85a';
const SHADE: Shadow[] = [{ x: 0, y: 1, blur: 2, color: '#000' }];
const TITLE: TextStyle = { face: 'display', size: 13, weight: 700, spacing: 0.26, color: GOLD, shadows: SHADE };
const COUNT: TextStyle = { face: 'body', size: 12, weight: 700, line: 1.4, color: '#e6dcc8', shadows: SHADE };
const HINT: TextStyle = { face: 'body', size: 12, italic: true, line: 1.35, color: '#b3a890', shadows: SHADE };
const NEXT: TextStyle = { face: 'body', size: 12, weight: 700, line: 1.35, color: GOLD, shadows: SHADE };
const FILL = 'rgba(16,14,13,.92)';
const EDGE = 'rgba(160,124,70,.6)';
const EDGE_FOUND = 'rgba(255,200,90,.9)';
/** the screens' heights (css px) the page's rules change it at */
const SHORT_PX = 520;
const SHORTER_PX = 340;

/** A harness's hold: the drawn card hidden whatever the page says (`lab quest --canary`: a card the player can't
 *  see must fail it). */
export const QUEST_CARD = { hidden: false };

/** The card drawn for a place: in its column, or beside the minimap on a short screen. */
interface Drawn {
  beside: boolean;
  zoom: number;
  root: Panel;
  title: Panel;
  count: Panel;
  hint: Panel;
  next: Panel;
}

let drawn: Drawn | null = null;
let page: { root: HTMLElement; title: HTMLElement; count: HTMLElement; hint: HTMLElement; next: HTMLElement } | null =
  null;

/** Where it stands beside the minimap (`_quest.scss`'s short screen: left of the training's tracker, further on the
 *  shortest screen while the skill buttons' arc reaches up). */
function besideAt(z: number): [number, number, 'auto', 'auto'] {
  const armed = input.touchMode && innerHeight <= SHORTER_PX && !document.body.classList.contains('unarmed');
  return [42 / uiScales.hud * z, (armed ? 548 : 492) * z, 'auto', 'auto'];
}

/** The card built in the minimap's column (none before the column is drawn). */
function build(beside: boolean, z: number): Drawn | null {
  const column = minimapColumnPanels();
  if (!column) return null;
  const width = (beside ? 220 : 250) * z;
  const look = { fill: FILL, border: EDGE, radius: 3 * z };
  const root = beside
    ? new Panel(column.root, {
      position: 'absolute', inset: besideAt(z), width, padding: [8 * z, 10 * z], border: z, direction: 'column',
    }, look, 'hud')
    : new Panel(column.below, {
      width, margin: [8 * z, 6 * z, 0, 0], padding: [8 * z, 10 * z], border: z, direction: 'column',
    }, look, 'hud');
  // (a text's words are drawn across its box: the title and count stand at their start, the rest wrap)
  const title = new Panel(root, { alignSelf: 'start' });
  const count = new Panel(root, { alignSelf: 'start', margin: [2 * z, 0, 0, 0] });
  const hint = new Panel(root, { alignSelf: 'stretch', margin: [2 * z, 0, 0, 0] });
  const next = new Panel(root, { alignSelf: 'stretch', margin: [4 * z, 0, 0, 0] });
  standIn(page!.root, root);
  return { beside, zoom: z, root, title, count, hint, next };
}

/** The card brought up to the page's `#quest`. */
function follow(): void {
  if (!page) return;
  const shown = !QUEST_CARD.hidden && !page.root.classList.contains('hidden') && shownOnPage(page.root);
  const beside = innerHeight <= SHORT_PX;
  const zoom = minimapZoom();
  if (drawn && (drawn.beside !== beside || drawn.zoom !== zoom || drawn.root.gone)) {
    drawn.root.remove();
    drawn = null;
  }
  if (!shown) {
    drawn?.root.show(false);
    return;
  }
  drawn ??= build(beside, zoom);
  const d = drawn;
  if (!d) return;
  d.root.show(true);
  d.title.say(page.title.textContent ?? '', zoomed(TITLE, zoom));
  d.count.say(page.count.textContent ?? '', zoomed(COUNT, zoom));
  d.hint.say(page.hint.textContent ?? '', zoomed(HINT, zoom), 'left');
  const next = page.next.textContent ?? '';
  d.next.show(next !== '');
  if (next) d.next.say(`▸ ${next}`, zoomed(NEXT, zoom), 'left');
  d.root.look({ border: page.root.classList.contains('found') ? EDGE_FOUND : EDGE });
  if (beside) d.root.style({ inset: besideAt(zoom) });
}

/** The card drawn by the engine from now on, the page's own out of sight. */
export function initQuestPanel(): void {
  const root = document.querySelector<HTMLElement>('#quest')!;
  const part = (selector: string): HTMLElement => root.querySelector<HTMLElement>(selector)!;
  page = { root, title: part('.q-title'), count: part('.q-count'), hint: part('.q-hint'), next: part('.q-next') };
  root.classList.toggle('kit-mirror', true);
  onFrame(follow);
}

/** The card's box as drawn (css px), if it's shown: what a harness reads the screen in. */
export function questCardDrawn(): { x: number; y: number; w: number; h: number } | null {
  const d = drawn;
  if (!d || !d.root.seen) return null;
  return d.root.rect();
}
