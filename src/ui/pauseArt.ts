// Pause and the field guide share a binding. The rail is painted a tab at
// a time so a selection only exchanges two small cached pictures.
import { cut, fern, metal } from './bookArt';
import { engraving } from './gearTrim';
import type { Painted, Sheet } from './kit/sheet';
import type { Mark } from './kit/sheetRules';

type Brush = CanvasRenderingContext2D;

function gleam(c: Brush, x: number, y: number, radius: number) {
  c.save();
  c.translate(x, y);
  c.scale(radius, 4);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, '#fff9cf');
  g.addColorStop(.22, '#ffb439ac');
  g.addColorStop(1, 'transparent');
  c.fillStyle = g;
  c.globalCompositeOperation = 'lighter';
  c.fillRect(-1, -1, 2, 2);
  c.restore();
}

// Four thin strips keep large windows off the label atlas. Rotate the
// long sides in the canvas so their bevels meet on each mitre.
function binding(edge: 'top' | 'bottom' | 'right' | 'left'): Mark {
  const vertical = edge === 'left' || edge === 'right';
  const length = 640, depth = 8;
  return {
    inset: edge === 'top' ? [0, 0, 'auto', 0] : edge === 'bottom' ? ['auto', 0, 0, 0]
      : edge === 'left' ? [0, 'auto', 0, 0] : [0, 0, 0, 'auto'],
    picture: {
      key: 'binding-' + edge, shared: true, size: vertical ? [depth, length] : [length, depth],
      paint(c) {
        c.save();
        if (vertical) c.transform(0, 1, edge === 'right' ? -1 : 1, 0, edge === 'right' ? depth : 0, 0);
        else if (edge === 'bottom') c.transform(1, 0, 0, -1, 0, depth);
        const path = new Path2D('M0 8L7 1H633L640 8');
        c.lineWidth = 3;
        c.strokeStyle = '#482611';
        c.stroke(path);
        c.lineWidth = 1.2;
        c.strokeStyle = metal(c, length, depth);
        c.stroke(path);
        c.strokeStyle = '#9e6a3666';
        c.lineWidth = .7;
        c.stroke(new Path2D('M6 8L10 4H630L634 8'));
        if (!vertical) {
          gleam(c, 145, 1, 60);
          gleam(c, 510, 1, 38);
        }
        c.restore();
      },
    },
  };
}

export const bindingMarks = [binding('top'), binding('bottom'), binding('left'), binding('right')];

function rail(element: Element): Painted {
  const active = element.classList.contains('active');
  const first = !element.previousElementSibling, last = !element.nextElementSibling;
  return {
    key: 'rail-' + [active, first, last].join('-'), size: [160, 38], shared: true,
    paint(c) {
      c.save();
      const g = c.createLinearGradient(0, 0, 0, 38);
      g.addColorStop(0, active ? '#95591a' : '#2c2016');
      g.addColorStop(.16, active ? '#60401f' : '#1d150f');
      g.addColorStop(1, active ? '#21160e' : '#0a0706');
      c.fillStyle = g;
      if (!active) c.fillRect(0, 1, 160, 37);
      c.strokeStyle = '#644426';
      c.stroke(new Path2D('M0 1.5H160M0 37.5H160'));
      if (active) {
        // The active page has no bottom border. Its raised rim turns out
        // at the foot, continuing the rule under both adjacent pages.
        const rim = new Path2D('M0 37L3 34V7L9 1H151L157 7V34L160 37');
        c.fillStyle = g;
        c.fill(rim);
        c.fillRect(4, 34, 152, 4);
        c.lineWidth = 1.6;
        c.strokeStyle = metal(c, 160, 38);
        c.stroke(rim);
        gleam(c, 72, 1.5, 62);
        c.fillStyle = '#ffc769';
        c.fill(new Path2D('M76 34L80 31L84 34L80 37Z'));
      } else {
        c.fillStyle = '#c08c46';
        c.fillRect(0, 36, 160, 1);
        const seam = c.createLinearGradient(0, 0, 0, 38);
        seam.addColorStop(0, 'transparent');
        seam.addColorStop(.5, '#936339');
        seam.addColorStop(1, 'transparent');
        c.fillStyle = seam;
        if (!last) c.fillRect(159, 0, 1, 38);
        if (first) c.fillRect(0, 0, 1, 38);
      }
      c.restore();
    },
  };
}

export const boundTabs: Sheet = [
  { at: '.tabs', box: { gap: 0, border: 0 } },
  { at: '.tabs .tab', box: { border: 0 }, paint: rail, text: { color: '#c6b59b' },
    hover: { text: { color: '#fff1cc' } } },
  { at: '.tabs .tab.active', look: { fill: 'transparent' }, text: { color: '#ffe9ae' }, hover: { text: { color: '#fff6cb' } } },
];

export function bevel(element: Element, w: number, h: number): Painted {
  const lit = element.matches('.primary, .active, .kb-key.on');
  const dark = element.classList.contains('danger');
  const icon = w >= 174 && h >= 40 && element.closest('.opt-buttons') ? element.id : '';
  return {
    key: 'bevel-' + lit + dark + icon, shared: true,
    paint(c) {
      c.save();
      const shape = cut(w, h, 1, Math.min(5, h * .17));
      c.strokeStyle = metal(c, w, h);
      c.globalAlpha = lit ? 1 : dark ? .79 : .61;
      c.lineWidth = lit ? 1.45 : 1;
      c.stroke(shape);
      c.clip(shape);
      const lens = c.createLinearGradient(0, 0, 0, h);
      lens.addColorStop(0, '#ffdb9170');
      lens.addColorStop(.18, '#ffe7a811');
      lens.addColorStop(.65, 'transparent');
      lens.addColorStop(1, '#0008');
      c.fillStyle = lens;
      c.fillRect(0, 0, w, h);
      if (icon) {
        c.save();
        c.translate(w / 2 - 67, h / 2);
        c.strokeStyle = '#ffce78';
        c.lineWidth = 1.7;
        c.globalAlpha = 1;
        c.stroke(new Path2D(icon === 'btn-photo'
          ? 'M-9 -5H-4L-2 -8H3L5 -5H9V7H-9ZM4 1A4 4 0 1 1 -4 1A4 4 0 1 1 4 1Z'
          : 'M-8 -2V-8H-2M2 -8H8V-2M8 2V8H2M-2 8H-8V2M-8 -8L-3 -3M8 -8L3 -3M8 8L3 3M-8 8L-3 3'));
        c.restore();
      }
      if (lit) {
        gleam(c, w * .34, 1, w * .3);
        gleam(c, w * .7, h - 1, w * .27);
      }
      c.restore();
    },
  };
}

export function ruleLine(_: Element, w: number, h: number): Painted {
  return { key: 'pause-rule', shared: true, paint(c) { engraving(c, w, h / 2); } };
}

export function sprigs(_: Element, w: number, h: number): Painted | null {
  if (h > 62 || w < 360 + h * 6.6) return null;
  return { key: 'pause-sprigs', shared: true, paint(c) {
    for (const side of [-1, 1]) {
      c.save();
      c.translate(w / 2 + side * h * 2.42, h * .67);
      c.scale(side * h / 60, h / 60);
      c.rotate(-.32);
      fern(c, 47);
      c.restore();
    }
  } };
}

export const spine: Mark = {
  inset: [4, 'auto', 4, '50%'],
  picture: { key: 'pause-spine', size: [8, 320], shared: true, paint(c) {
    const line = c.createLinearGradient(0, 0, 0, 320);
    line.addColorStop(0, 'transparent');
    line.addColorStop(.5, '#986234');
    line.addColorStop(1, 'transparent');
    c.fillStyle = line;
    c.fillRect(0, 0, 1, 320);
  } },
};

export function cabochon(): Painted {
  return { key: 'pause-jewel', size: [32, 32], shared: true, paint(c) {
    c.save();
    const glass = c.createRadialGradient(11, 7, 0, 16, 16, 17);
    glass.addColorStop(0, '#fffbea9a');
    glass.addColorStop(.43, '#fff1');
    glass.addColorStop(.75, '#14040027');
    glass.addColorStop(.91, '#1106008c');
    glass.addColorStop(1, '#ffdda4ac');
    c.fillStyle = glass;
    c.beginPath();
    c.arc(16, 16, 16, 0, 2 * Math.PI);
    c.fill();
    c.restore();
  } };
}

const emblems: Record<string, string> = {
  foes: 'M-17 -16L-8 -11Q0 -15 8 -11L17 -16L14 -5L11 6L6 9L4 15H-4L-6 9L-11 6L-14 -5ZM-11 -5L-4 -3L-3 1L-9 0ZM11 -5L4 -3L3 1L9 0ZM0 2L-3 6H3Z',
  bosses: 'M-16 -11L-8 -4L0 -15L8 -4L16 -11L12 7H-12ZM-11 10H11V13H-11ZM0 -6L-3 0L0 4L3 0Z',
  heroes: 'M0 -16L14 -11V-2Q13 9 0 16Q-13 9 -14 -2V-11ZM0 -13L-11 -9V-2Q-10 6 0 12ZM3 -6L8 -4L3 4Z',
  tips: 'M-14 -12Q-5 -13 0 -9Q5 -13 14 -12V10Q6 9 0 13Q-6 9 -14 10ZM-11 -9V7L-2 9V-7ZM11 -9V7L2 9V-7Z',
};

export function guideDoor(element: Element, w: number, h: number): Painted {
  const name = element.getAttribute('data-guide-open') ?? '';
  return { key: 'guide-door-' + name, shared: true, paint(c) {
    c.save();
    const large = h > 100;
    const x = large ? 58 : 34;
    const glow = c.createRadialGradient(x, h / 2, 0, x, h / 2, large ? 140 : 65);
    glow.addColorStop(0, ({ foes: '#c4563166', bosses: '#c4312a66', tips: '#6ca16a55',
      heroes: '#427ea377' } as Record<string, string>)[name] ?? '#af681849');
    glow.addColorStop(1, 'transparent');
    c.fillStyle = glow;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = metal(c, w, h);
    c.globalAlpha = .65;
    c.stroke(cut(w, h, 1, 7));
    c.globalAlpha = 1;
    c.translate(x, h / 2);
    if (large) {
      c.strokeStyle = '#ce985d68';
      c.lineWidth = .8;
      c.beginPath();
      c.arc(0, 0, 37, 0, Math.PI * 2);
      c.stroke();
      for (let i = 0; i < 16; i++) {
        c.rotate(Math.PI / 8);
        c.fillStyle = i % 4 ? '#ac753b' : '#ffda83';
        c.fillRect(-.8, 36, 1.6, i % 4 ? 3 : 7);
      }
      c.scale(1.46, 1.46);
    }
    c.strokeStyle = '#946332';
    c.rotate(Math.PI / 4);
    c.translate(-19, -19);
    c.stroke(cut(38, 38, 0, 6));
    c.restore();
    c.save();
    c.translate(x, h / 2);
    c.save();
    if (large) c.scale(1.5, 1.5);
    const gold = c.createLinearGradient(0, -16, 0, 16);
    gold.addColorStop(0, '#ffedb0');
    gold.addColorStop(.55, '#cf8841');
    gold.addColorStop(1, '#ffe291');
    c.fillStyle = gold;
    c.fill(new Path2D(emblems[name] ?? ''), 'evenodd');
    c.restore();
    c.translate(w - x - 16, 0);
    c.strokeStyle = gold;
    c.lineWidth = 1.7;
    c.stroke(new Path2D('M-3 -5L2 0L-3 5'));
    c.restore();
  } };
}
