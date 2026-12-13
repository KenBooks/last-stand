// The gold catch between the skills and the draught opens the skill book.
import { Panel } from './kit/panel';
import { pressable, type PressState } from './kit/press';
import { HIGHLIGHT, alpha } from './kit/theme';
import type { SculptedPictures } from './barSculptArt';
import { ease, keyframed, now, reducedMotion } from './kit/motion';
import type { PanelStyle } from '../engine/ui';
import { BAR_TALL, ORB, SLOT_FRAME, SLOT_GAP } from './barPieces.ts';
import { TOGGLE } from './barMeter';

/** The chevron drawn: its panel, its beckoning glow, its arrow, and its room in the row after the keys. */
export interface Toggle { panel: Panel; glow: Panel; arrow: Panel; room: Panel }

const CHEVRON = { w: 20, h: 12, line: 3.4 };
const TOP = (ORB - BAR_TALL) / 2 + 6;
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
    if (down) { c.shadowBlur = 5 * _scale; c.shadowColor = '#ff9500'; }
    const edge = c.createLinearGradient(0, 0, 0, 12);
    edge.addColorStop(0, '#fff');
    edge.addColorStop(0.48, color);
    edge.addColorStop(1, '#bf782b');
    c.strokeStyle = edge;
    c.lineWidth = CHEVRON.line;
    c.lineCap = 'square';
    c.lineJoin = 'miter';
    c.beginPath();
    c.moveTo(3, 9.5);
    c.lineTo(10, 3);
    c.lineTo(17, 9.5);
    c.stroke();
    c.restore();
  };
}

/** Keep the full hit area around the clasp. */
export function makeToggle(row: Panel, room: Panel, art: SculptedPictures): Toggle {
  const page = document.getElementById('bb-toggle');
  const panel = new Panel(row, {
    position: 'absolute', inset: [TOP, 0, 'auto', 'auto'],
    width: TOGGLE.width, height: BAR_TALL, alignItems: 'center', justify: 'center',
  });
  const clasp = new Panel(panel, { position: 'absolute', width: 56, height: 52, inset: [(BAR_TALL - 52) / 2, 'auto', 'auto', -8] });
  art.show(clasp, 'clasp', false);
  const between: PanelStyle = { position: 'absolute', inset: 8 };
  const lit = new Panel(panel, between, { fill: TOGGLE_HOVER, opacity: 0, radius: 15 });
  const glow = new Panel(panel, between, {
    radius: 15, shadow: { blur: 9, color: alpha(HIGHLIGHT, 0.45) }, opacity: 0,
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
  toggle.panel.style({ inset: [TOP, right + SLOT_FRAME + SLOT_GAP / 2, 'auto', 'auto'] });
  // (with the bag shut its arrow is painted once, ahead: the bag's opening painted it)
  if (!bag && toggle.arrow.said) return;
  const open = bag && !!document.getElementById('hud')?.classList.contains('book-open');
  const color = open ? '#ffdfa4' : '#fff4cb';
  toggle.arrow.picture(`chevron${color}${open ? 'down' : 'up'}`, CHEVRON.w, CHEVRON.h, paintChevron(color, open));
  if (!bag) return;
  const phase = (now() / BECKON.period) % 2;
  const swing = keyframed([[0, 0], [1, 1]], phase < 1 ? phase : 2 - phase, ease);
  const beckon = reducedMotion() ? BECKON.still : BECKON.least + (1 - BECKON.least) * swing;
  toggle.glow.look({ opacity: open ? 0 : beckon });
}
