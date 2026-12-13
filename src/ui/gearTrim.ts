// Painted at the UI scale. Reflections stay in the well so an item's own
// transparent silhouette, pickup mark and upgrade triangle stay legible.
import { cut, fern, metal } from './bookArt';
import { alpha, mix } from './kit/theme';
import type { Painted } from './kit/sheetRules';

type Context = CanvasRenderingContext2D;

function glint(c: Context, x: number, y: number, span: number, colour: string) {
  c.save();
  c.translate(x, y);
  c.scale(span, 4);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, '#fff9cb');
  g.addColorStop(0.16, colour);
  g.addColorStop(1, 'transparent');
  c.fillStyle = g;
  c.globalCompositeOperation = 'lighter';
  c.fillRect(-1, -1, 2, 2);
  c.restore();
}

export function engraving(c: Context, w: number, y: number, gem = true) {
  const g = c.createLinearGradient(0, 0, w, 0);
  for (const [t, a] of [[0, 0], [0.24, 0.65], [0.5, 1], [0.76, 0.65], [1, 0]]) g.addColorStop(t, alpha('#eeb75c', a));
  c.fillStyle = g;
  c.fillRect(0, y, w, 1);
  glint(c, w / 2, y, 22, '#ed8426');
  if (!gem) return;
  c.save();
  c.translate(w / 2, y);
  c.fillStyle = '#6b340d';
  c.fill(new Path2D('M-6 0L0 -5L6 0L0 6Z'));
  c.fillStyle = '#f09521';
  c.fill(new Path2D('M-5 0L0 -4L5 0L0 4Z'));
  c.fillStyle = '#fff4b3';
  c.fill(new Path2D('M-5 0L0 -4V0L3 0L0 2Z'));
  c.restore();
}

export function slotTrim(element: Element): Painted {
  const worn = element.classList.contains('eslot');
  const empty = element.classList.contains('lifted') || (worn ? element.classList.contains('empty') : !element.hasAttribute('data-item'));
  const colour = empty ? (worn ? '#b58a53' : '#845a35') : (element as HTMLElement).style.getPropertyValue('--c') || '#ded8cc';
  const side = 64;
  return {
    key: 'gear-well-' + colour + empty, size: [side, side], shared: true,
    paint(c) {
      const shape = cut(side, side, 2, 5);
      c.save();
      c.fillStyle = '#090606';
      c.fill(shape);
      const pool = c.createRadialGradient(31, 35, 1, 32, 31, 40);
      pool.addColorStop(0, empty ? '#231c16' : mix(colour, 0.24, '#262025'));
      pool.addColorStop(0.72, empty ? '#130f0d' : '#100e0e');
      pool.addColorStop(1, '#030203');
      c.fillStyle = pool;
      c.fill(shape);
      const lip = c.createLinearGradient(16, 0, 46, 64);
      for (const [at, amount] of [[0, 0.85], [0.12, 0.36], [0.22, 0.75], [0.38, 0.23],
        [0.65, 0.42], [0.83, 1], [0.92, 0.55], [1, 0.94]]) {
        lip.addColorStop(at, mix(colour, amount, '#180f0b'));
      }
      c.lineWidth = 3.8;
      c.strokeStyle = '#030203';
      c.stroke(shape);
      c.strokeStyle = lip;
      c.lineWidth = empty ? 1.25 : 1.85;
      c.stroke(shape);
      c.clip(shape);
      if (!empty) {
        const bounce = c.createLinearGradient(0, 44, 0, 64);
        bounce.addColorStop(0, 'transparent');
        bounce.addColorStop(1, alpha(colour, 0.32));
        c.fillStyle = bounce;
        c.fillRect(0, 44, 64, 20);
        glint(c, 44, 62, 18, colour);
        glint(c, 13, 2, 11, colour);
      }
      c.restore();
    },
  };
}

export function brassButton(element: Element, w: number, h: number): Painted {
  const lit = element.classList.contains('active') || element.getAttribute('aria-expanded') === 'true';
  return {
    key: 'brass-control-' + lit, shared: true,
    paint(c) {
      c.save();
      c.globalAlpha = lit ? 1 : 0.63;
      c.lineWidth = 1.2;
      c.strokeStyle = metal(c, w, h);
      c.stroke(cut(w, h, 1, 4));
      if (lit) {
        glint(c, w * 0.35, 1, w * 0.29, '#fa861c');
        glint(c, w * 0.6, h - 1, w * 0.4, '#ff961e');
      }
      c.restore();
    },
  };
}

export function storeTitle(_: Element, w: number, h: number): Painted {
  return {
    key: 'inventory-heading',
    paint(c) {
      c.save();
      c.translate(15, (h - 6) / 2 + 6);
      c.rotate(-2.05);
      c.scale(0.57, 0.57);
      fern(c, 27);
      c.restore();
      engraving(c, w, h - 2);
    },
  };
}
