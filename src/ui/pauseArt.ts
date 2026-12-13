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

// Only the straight runs stretch. Square corner pieces keep both ends of
// each mitre on the binding even on very wide landscape phones.
function binding(edge: 'top' | 'bottom' | 'right' | 'left'): Mark {
  const vertical = edge === 'left' || edge === 'right';
  const length = 640, depth = 14;
  return {
    inset: edge === 'top' ? [0, 13, 'auto', 13] : edge === 'bottom' ? ['auto', 13, 0, 13]
      : edge === 'left' ? [13, 'auto', 13, 0] : [13, 0, 13, 'auto'],
    picture: {
      key: 'binding-' + edge, shared: true, size: vertical ? [depth, length] : [length, depth],
      paint(c) {
        c.save();
        if (vertical) c.transform(0, 1, edge === 'right' ? -1 : 1, 0, edge === 'right' ? depth : 0, 0);
        else if (edge === 'bottom') c.transform(1, 0, 0, -1, 0, depth);
        const path = new Path2D('M0 2H640');
        c.lineWidth = 3;
        c.strokeStyle = '#482611';
        c.stroke(path);
        c.lineWidth = 1.2;
        c.strokeStyle = metal(c, length, depth);
        c.stroke(path);
        c.strokeStyle = '#9e6a3666';
        c.lineWidth = .7;
        c.stroke(new Path2D('M0 5H640'));
        if (!vertical) {
          gleam(c, 145, 1, 60);
          gleam(c, 510, 1, 38);
        }
        c.restore();
      },
    },
  };
}

function mitre(right: boolean, bottom: boolean): Mark {
  return {
    inset: [bottom ? 'auto' : 0, right ? 0 : 'auto', bottom ? 0 : 'auto', right ? 'auto' : 0],
    bar: { width: 15, height: 15, fill: 'transparent' },
    picture: { key: 'mitre-' + right + bottom, shared: true, size: [15, 15], paint(c) {
      c.save();
      c.transform(right ? -1 : 1, 0, 0, bottom ? -1 : 1, right ? 15 : 0, bottom ? 15 : 0);
      c.strokeStyle = '#492512';
      c.lineWidth = 4;
      c.stroke(new Path2D('M2 15V13L13 2H15'));
      c.strokeStyle = metal(c, 15, 0);
      c.lineWidth = 2.5;
      c.stroke(new Path2D('M2 15V13L13 2H15'));
      c.strokeStyle = '#ffe396';
      c.lineWidth = .8;
      c.stroke(new Path2D('M1 14V12L12 1H14'));
      c.strokeStyle = '#875325';
      c.stroke(new Path2D('M5 15V13L13 5H15'));
      c.restore();
    } },
  };
}

export const bindingMarks = [
  binding('top'), binding('bottom'), binding('left'), binding('right'),
  mitre(false, false), mitre(false, true), mitre(true, false), mitre(true, true),
];

function rail(element: Element): Painted {
  const active = element.classList.contains('active');
  const first = !element.previousElementSibling, last = !element.nextElementSibling;
  return {
    key: 'rail-' + [active, first, last].join('-'), size: [160, 38], shared: true,
    paint(c) {
      c.save();
      const g = c.createLinearGradient(0, 0, 0, 38);
      g.addColorStop(0, active ? '#ae671a' : '#241a10');
      g.addColorStop(.16, active ? '#432405' : '#17100a');
      g.addColorStop(.58, active ? '#2d1907' : '#0f0b07');
      g.addColorStop(1, active ? '#58330c' : '#090604');
      c.fillStyle = g;
      if (!active) {
        const recess = cut(160, 38, 1, 6);
        c.fill(recess);
        c.globalAlpha = .48;
        c.strokeStyle = metal(c, 160, 38);
        c.stroke(recess);
        c.globalAlpha = 1;
      }
      if (active) {
        // The active page has no bottom border. Its raised rim turns out
        // at the foot, continuing the rule under both adjacent pages.
        const rim = new Path2D('M0 37L3 34V7L9 1H151L157 7V34L160 37');
        c.fillStyle = g;
        c.fill(rim);
        c.fillRect(4, 34, 152, 4);
        c.lineWidth = 1.6;
        c.strokeStyle = metal(c, 160, 38);
        c.shadowColor = '#ff8c00';
        c.shadowBlur = 6;
        c.stroke(rim);
        c.shadowBlur = 0;
        gleam(c, 72, 1.5, 78);
        gleam(c, 80, 36, 44);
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
    key: 'bevel-' + lit + dark + element.classList.contains('kb-key') + icon, shared: true,
    paint(c) {
      c.save();
      const key = element.classList.contains('kb-key');
      const shape = cut(w, h, 1, Math.min(key ? 3 : 5, h * .17));
      c.strokeStyle = metal(c, w, h);
      c.globalAlpha = lit ? 1 : dark ? .79 : .72;
      c.lineWidth = key ? .85 : lit ? 1.45 : 1;
      c.stroke(shape);
      c.clip(shape);
      const lens = c.createLinearGradient(0, 0, 0, h);
      lens.addColorStop(0, key ? '#ffb54129' : '#ffdb9170');
      lens.addColorStop(.18, '#ffe7a809');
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
      if (lit && !key) {
        gleam(c, w * .34, 1, w * .47);
        gleam(c, w * .7, h - 1, w * .27);
      }
      c.restore();
    },
  };
}

/** Time spent in a frame part. The label and the unclamped figure remain live text. */
export function costMeter(share: number): Mark {
  const fill = Math.max(0, Math.min(100, Math.round(share)));
  return {
    inset: [12, 102, 'auto', 'auto'],
    bar: { width: 110, height: 10, fill: 'transparent' },
    picture: { key: 'frame-share-' + fill, size: [110, 10], shared: true, paint(c) {
      c.save();
      c.fillStyle = '#070402';
      c.strokeStyle = '#5f411e';
      c.beginPath();
      c.roundRect(.5, .5, 109, 9, 4);
      c.fill();
      c.stroke();
      if (!fill) { c.restore(); return; }
      const fire = c.createLinearGradient(0, 2, 0, 8);
      fire.addColorStop(0, '#ffb031');
      fire.addColorStop(.45, '#fffac2');
      fire.addColorStop(1, '#ed7703');
      c.fillStyle = fire;
      c.shadowBlur = 6;
      c.shadowColor = '#ff7700';
      c.beginPath();
      c.roundRect(2, 2, 1.06 * fill, 6, 3);
      c.fill();
      c.restore();
    } },
  };
}

export function diagramRule(element: Element, w: number, h: number): Painted {
  const left = element.textContent === 'Mouse' ? 78 : 111;
  return { key: 'diagram-' + left, shared: true, paint(c) {
    const line = c.createLinearGradient(left, 0, w, 0);
    line.addColorStop(0, '#8e6229');
    line.addColorStop(.48, '#fbd286');
    line.addColorStop(1, '#50311633');
    c.fillStyle = line;
    c.fillRect(left, Math.floor(h / 2) - 1, w - left, 1);
  } };
}

// The callouts live in the layout. Keep their leaders at the same height
// while the mouse body holds its aspect as the column narrows.
export function mouseInlay(_: Element, w: number, h: number): Painted {
  return { key: 'mouse-inlay', shared: true, paint(c) {
    c.save();
    c.translate(w / 2, 0);
    const scale = h / 170;
    c.scale(scale, scale);
    const end = w / scale * (84 / 460) - 9;
    const shell = new Path2D('M0 6C-38 6 -52 31 -52 66V110Q-52 164 0 164Q52 164 52 110V66C52 31 38 6 0 6Z');
    const light = c.createRadialGradient(-17, 32, 2, 0, 68, 97);
    light.addColorStop(0, '#4a3520');
    light.addColorStop(.55, '#1b130d');
    light.addColorStop(1, '#070504');
    c.fillStyle = light;
    c.shadowBlur = 10;
    c.shadowColor = '#000';
    c.fill(shell);
    c.shadowBlur = 0;
    const edge = c.createLinearGradient(-52, 0, 52, 46);
    edge.addColorStop(0, '#fcca68');
    edge.addColorStop(.42, '#704018');
    edge.addColorStop(.64, '#ffdb90');
    edge.addColorStop(1, '#875323');
    c.strokeStyle = edge;
    c.lineWidth = 1.5;
    c.stroke(shell);
    c.strokeStyle = '#040302';
    c.lineWidth = 3;
    c.stroke(new Path2D('M0 7V94'));
    c.fillStyle = '#080503';
    c.beginPath();
    c.roundRect(-9, 23, 18, 35, 8);
    c.fill();
    c.strokeStyle = '#9a6325';
    c.lineWidth = 1;
    c.stroke();
    const wheel = c.createLinearGradient(-6, 0, 6, 0);
    wheel.addColorStop(0, '#50290a');
    wheel.addColorStop(.55, '#ffda84');
    wheel.addColorStop(1, '#754109');
    c.fillStyle = wheel;
    for (let y = 27; y < 54; y += 4) c.fillRect(-6, y, 12, 3);
    for (const side of [-1, 1]) {
      c.save();
      c.scale(side, 1);
      c.translate(0, 141);
      c.rotate(-.59);
      c.globalAlpha = .69;
      fern(c, 34);
      c.restore();
    }
    const lead = (x: number, y: number, to: number, row: number) => {
      c.strokeStyle = '#b88841';
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(to * .68, row);
      c.lineTo(to, row);
      c.stroke();
      c.shadowBlur = 7;
      c.shadowColor = '#ff9805';
      c.fillStyle = '#ffdf87';
      c.beginPath();
      c.arc(x, y, 2.7, 0, Math.PI * 2);
      c.fill();
      c.shadowBlur = 0;
    };
    lead(-47, 50, -end, 42);
    lead(47, 50, end, 42);
    lead(6, 51, end, 100);
    lead(-50, 114, -end, 130);
    c.restore();
  } };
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
      c.rotate(-.44);
      fern(c, 47);
      c.globalAlpha = .66;
      c.rotate(.48);
      fern(c, 32);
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
    c.fillRect(3, 0, 1, 320);
    c.fillStyle = '#ffce73';
    c.fill(new Path2D('M0 160L4 156L8 160L4 164Z'));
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
