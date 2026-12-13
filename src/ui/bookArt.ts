// The book, its bevel and the light inside each socket. The kit keeps these
// pictures in the atlas while the book is open.
import { slotFace } from './loadoutSheet';
import { skillAccent } from './hotbarPanel';

type Context = CanvasRenderingContext2D;

export function metal(c: Context, w: number, h: number) {
  const g = c.createLinearGradient(0, 0, w, h * 0.5);
  for (const [at, tone] of [
    [0, '#70401e'], [0.035, '#ffdd92'], [0.13, '#b87a39'], [0.23, '#ffe4a6'], [0.31, '#95521e'],
    [0.49, '#f6c469'], [0.52, '#fff0bd'], [0.68, '#8b4919'], [0.82, '#ffd581'], [0.94, '#a36426'], [1, '#ffe7ab'],
  ] as const) g.addColorStop(at, tone);
  return g;
}

export function cut(w: number, h: number, d: number, corner: number) {
  const p = new Path2D();
  const r = w - d, b = h - d;
  p.moveTo(d + corner, d);
  p.lineTo(r - corner, d);
  p.lineTo(r, d + corner);
  p.lineTo(r, b - corner);
  p.lineTo(r - corner, b);
  p.lineTo(d + corner, b);
  p.lineTo(d, b - corner);
  p.lineTo(d, d + corner);
  p.closePath();
  return p;
}

function bevel(c: Context, w: number, h: number, small = false) {
  const rim = cut(w, h, small ? 1.5 : 3, small ? 5 : 10);
  const trim = metal(c, w, h);
  for (const [width, colour] of [[6, '#080605'], [4.5, '#492712'], [2.2, trim], [0.6, '#ffebad']] as const) {
    c.strokeStyle = colour;
    c.lineWidth = small ? width * 0.48 : width;
    c.stroke(rim);
  }
  // The top edge catches the light. Leave the vertical returns darker.
  const gleam = c.createLinearGradient(0, 0, 0, h);
  for (const [stop, tone] of [[0, '#fff7ce'], [0.08, '#ffc47455'], [0.18, '#451c00a0'],
    [0.68, '#241106ae'], [0.94, '#d9772455'], [1, '#ffe7a4']] as const) gleam.addColorStop(stop, tone);
  c.strokeStyle = gleam;
  c.lineWidth = small ? 1.45 : 2.8;
  c.stroke(rim);
  c.strokeStyle = small ? '#372519' : '#754920';
  c.lineWidth = 0.65;
  c.stroke(cut(w, h, small ? 3 : 7, small ? 4 : 8));
}

// A gold fern pressed in two facets, with the tip following the sweep of the stem.
export function fern(c: Context, length: number) {
  c.strokeStyle = metal(c, length, 0);
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(0, 0);
  c.quadraticCurveTo(length * 0.46, -1, length, -7);
  c.stroke();
  for (let i = 0; i < 7; i++) {
    const t = i / 8;
    for (const side of [-1, 1]) {
      c.save();
      c.translate((t + 0.08) * length, -7 * t * t - 2 * t);
      c.rotate(-0.21);
      c.scale(1 - t * 0.35, side * (1 - t * 0.65));
      c.fillStyle = side > 0 ? '#bf772d' : '#ffde8f';
      c.fill(new Path2D('M0 0Q2 -5 9 -6Q6 -2 0 0Z'));
      c.fillStyle = side > 0 ? '#ffe9a8' : '#955123';
      c.fill(new Path2D('M0 0L9 -6Q6 -2 0 0Z'));
      c.restore();
    }
  }
}

export function bookTrim(_element: Element, w: number, h: number) {
  return {
    key: 'book-binding',
    paint(c: Context) {
      c.save();
      // This trim is measured after the contents are laid out. Its interior must
      // stay transparent because the kit can append it after the skill tiles.
      bevel(c, w, h);
      // Paired leaves curl away from the central gemstone, clear of the hint.
      const mid = w / 2;
      for (const s of [-1, 1]) {
        c.save();
        c.translate(mid + 5 * s, h - 5);
        c.scale(s, 1);
        fern(c, 45);
        c.restore();
      }
      c.translate(mid, h - 6);
      c.fillStyle = '#130b07';
      c.fill(new Path2D('M-9 0L0 -7L9 0L0 6Z'));
      c.fillStyle = '#ffe9a1';
      c.fill(new Path2D('M-6 0L0 -5L6 0Z'));
      c.fillStyle = '#a96725';
      c.fill(new Path2D('M-6 0L0 5L6 0Z'));
      c.restore();
    },
  };
}

export function bookSkill(element: Element, w: number, h: number) {
  const face = slotFace(element, w - 6, h - 6);
  const dim = element.classList.contains('unusable');
  const hue = dim ? '#977d61' : skillAccent((element as HTMLElement).dataset.impl);
  return {
    key: 'book-' + face.key + hue,
    paint(c: Context, scale: number) {
      c.save();
      c.fillStyle = '#030204';
      c.fill(cut(w, h, 1, 5));
      c.save();
      c.clip(cut(w, h, 3, 4));
      c.translate(3, 3);
      face.paint(c, scale);
      c.restore();
      c.save();
      c.translate(w / 2, h - 5);
      c.scale(w * 0.47, h * 0.19);
      const light = c.createRadialGradient(0, 0, 0, 0, 0, 1);
      light.addColorStop(0, hue);
      light.addColorStop(0.35, hue + '65');
      light.addColorStop(1, hue + '00');
      c.fillStyle = light;
      c.fillRect(-1, -1, 2, 1);
      c.restore();
      bevel(c, w, h, true);
      c.restore();
    },
  };
}
