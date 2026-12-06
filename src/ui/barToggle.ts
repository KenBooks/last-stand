// The chevron beside the bottom bar's keys with the bag open (`bottomBar.ts`, `#hud.bag #bb-toggle`): it opens the
// skill book over the keys (`bagBook.ts`). It stands on the energy's own rails, run on under it over a dark plate
// (`makeMetal` in `barMeter.ts`), its arrow painted ahead of the bag's opening and its glow beckoning while the book
// is shut.
import { Panel } from './kit/panel';
import { pressable, type PressState } from './kit/press';
import { HIGHLIGHT, alpha } from './kit/theme';
import { accent } from './diagFrame';
import { ease, keyframed, now, reducedMotion } from './kit/motion';
import type { PanelStyle } from '../engine/ui';
import { BAR_TALL, ORB } from './barPieces.ts';
import { TOGGLE } from './barMeter';

/** The chevron drawn: its panel, its beckoning glow, its arrow, and its room in the row after the keys. */
export interface Toggle { panel: Panel; glow: Panel; arrow: Panel; room: Panel }

const CHEVRON = { w: 16, h: 10, line: 2.6 };
const BECKON = { period: 1.8, least: 0.1, still: 0.7 };

/** The chevron's arrow (`M3 9.5l7-6.5 7 6.5` in a box 20 by 12), up, or down with the book open, in `color`. */
function paintChevron(color: string, down: boolean) {
  return (c: CanvasRenderingContext2D, _scale: number): void => {
    c.save();
    if (down) {
      c.translate(CHEVRON.w, CHEVRON.h);
      c.rotate(Math.PI);
    }
    c.scale(CHEVRON.w / 20, CHEVRON.h / 12);
    c.strokeStyle = color;
    c.lineWidth = CHEVRON.line;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(3, 9.5);
    c.lineTo(10, 3);
    c.lineTo(17, 9.5);
    c.stroke();
    c.restore();
  };
}

/** The chevron made in `row`, standing for the page's `#bb-toggle` (shown with the bag open): over its `room` in the
 *  row after the keys, the energy's side's width from the row's right edge (`followToggle`). Made after the
 *  energy's side and laid over its room, where the energy's rails run on under it: made in the row before it, their
 *  shadow fell across it. */
export function makeToggle(row: Panel, room: Panel): Toggle {
  const page = document.getElementById('bb-toggle');
  const panel = new Panel(row, {
    position: 'absolute', inset: [(ORB - BAR_TALL) / 2, 0, 'auto', 'auto'],
    width: TOGGLE.width, height: BAR_TALL, alignItems: 'center', justify: 'center',
    padding: [0, 0, 0, TOGGLE.lapped],
  });
  // (between the rails: brighter under the mouse, and the glow that beckons)
  const between: PanelStyle = { position: 'absolute', inset: [3, 0, 3, TOGGLE.lapped] };
  const lit = new Panel(panel, between, { fill: TOGGLE_HOVER, opacity: 0 });
  const glow = new Panel(panel, between, {
    border: alpha(HIGHLIGHT, 0.5), shadow: { blur: 12, color: alpha(HIGHLIGHT, 0.75) }, opacity: 0,
  });
  const arrow = new Panel(panel, { width: CHEVRON.w, height: CHEVRON.h });
  if (page instanceof HTMLButtonElement) {
    const shows = (state: PressState): void => {
      lit.look({ opacity: state === 'none' ? 0 : 1 });
    };
    pressable({ panel, mirror: page, shows });
  }
  panel.show(false);
  // (its arrow painted ahead of the bag's opening: `followToggle`)
  panel.paintedUnshown(true);
  room.show(false);
  return { panel, glow, arrow, room };
}

/** the light on the chevron's metal under the mouse (`filter: brightness(1.3)`) */
const TOGGLE_HOVER = 'rgba(255, 226, 180, .09)';

/** The chevron brought up to the page's: shown with the bag open, `right` from the row's right edge (the energy's
 *  side's width), its arrow down with the book open, its glow beckoning while the book is shut. */
export function followToggle(toggle: Toggle, bag: boolean, right: number): void {
  toggle.panel.show(bag);
  toggle.room.show(bag);
  toggle.panel.style({ inset: [(ORB - BAR_TALL) / 2, right, 'auto', 'auto'] });
  // (with the bag shut its arrow is painted once, ahead: the bag's opening painted it)
  if (!bag && toggle.arrow.said) return;
  const open = bag && !!document.getElementById('hud')?.classList.contains('book-open');
  const color = accent();
  toggle.arrow.picture(`chevron${color}${open ? 'down' : 'up'}`, CHEVRON.w, CHEVRON.h, paintChevron(color, open));
  if (!bag) return;
  const phase = (now() / BECKON.period) % 2;
  const swing = keyframed([[0, 0], [1, 1]], phase < 1 ? phase : 2 - phase, ease);
  const beckon = reducedMotion() ? BECKON.still : BECKON.least + (1 - BECKON.least) * swing;
  toggle.glow.look({ opacity: open ? 0 : beckon });
}
