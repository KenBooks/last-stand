// Soft ink at the edges of the live map. Small shared textures stretch with
// the screen, so resizing never paints a full-resolution copy of the scene.
import { cut, fern, metal } from './bookArt';
import { engraving } from './gearTrim';
import type { Painted } from './kit/sheet';
import { footer, header, mapHeight, rail, stacked, tall, wide } from './warTableMotion';

export function tableShade(card: Element): Painted | null {
  if (card.classList.contains('war-inspecting')) return null;
  const custom = card.getAttribute('data-mode') === 'custom';
  const left = custom || card.classList.contains('war-west');
  const right = custom || card.classList.contains('war-east');
  const side = stacked() ? 0 : Math.round((rail() + 16) / wide() * 320);
  const top = Math.round(header() / tall() * 192), bottom = Math.round(footer() / tall() * 192);
  const shelf = Math.round((header() + mapHeight()) / tall() * 192);
  return { key: `war shade ${side} ${top} ${bottom} ${shelf} ${left} ${right}`, size: [320, 192], paint(c) {
    function wash(x: number, y: number, dx: number, dy: number, strength: number) {
      const g = c.createLinearGradient(x, y, x + dx, y + dy);
      for (const [stop, a] of [[0, 1], [0.53, 0.94], [0.67, 0.82], [0.79, 0.47], [0.92, 0.08], [1, 0]]) {
        g.addColorStop(stop, `rgba(12,8,5,${strength * a})`);
      }
      c.fillStyle = g;
      c.fillRect(0, 0, 320, 192);
    }
    if (side) {
      if (left) wash(0, 0, side * 1.39, 0, 0.99);
      if (right) wash(320, 0, -side * 1.39, 0, 0.99);
      wash(0, 192, 0, -bottom * 1.68, 0.97);
    } else if (left || right) wash(0, shelf + 15, 0, -23, 0.94);
    else wash(0, 192, 0, -bottom * 1.68, 0.97);
    wash(0, 0, 0, top * 1.72, 0.96);
  } };
}

/** The active mode has the faceted catch from the equipment headings. */
export function giltTab(el: Element): Painted {
  const on = el.classList.contains('on');
  return { key: 'war tab ' + on, shared: true, size: [264, 76], paint(c) {
    if (on) engraving(c, 264, 67);
    else {
      c.globalAlpha = 0.36;
      engraving(c, 264, 67, false);
    }
  } };
}

export function selection(): Painted {
  return { key: 'war pick', shared: true, size: [256, 48], paint(c) {
    const wash = c.createLinearGradient(0, 0, 256, 0);
    wash.addColorStop(0, '#644222');
    wash.addColorStop(0.7, 'rgba(149,92,31,.35)');
    wash.addColorStop(1, 'rgba(172,115,40,0)');
    c.fillStyle = wash;
    c.fillRect(0, 0, 256, 48);
    wash.addColorStop(0.01, '#f5ce84');
    c.fillRect(0, 0, 256, 1);
    c.fillRect(0, 47, 256, 1);
  } };
}

/** The flags read as enamel map pins, with a pointed foot over the miniature. */
export function standard(el: Element): Painted {
  const lit = el.classList.contains('active');
  return { key: 'war standard ' + lit, shared: true, size: [180, 60], paint(c) {
    const ink = c.createLinearGradient(0, 3, 0, 47);
    ink.addColorStop(0, lit ? '#985a1a' : '#3a2918');
    ink.addColorStop(1, lit ? '#40210c' : '#100c09');
    const gold = lit ? '#ffde91' : '#c4ac78';
    c.beginPath();
    c.moveTo(16, 5); c.lineTo(164, 5); c.lineTo(175, 24); c.lineTo(164, 43);
    c.lineTo(100, 43); c.lineTo(90, 55); c.lineTo(80, 43); c.lineTo(16, 43); c.lineTo(5, 24);
    c.closePath();
    c.fillStyle = ink;
    c.shadowColor = lit ? '#ffb341' : '#050907';
    c.shadowBlur = 6;
    c.fill();
    c.strokeStyle = metal(c, 180, 60);
    c.lineWidth = lit ? 2 : 1.3;
    c.stroke();
    c.shadowBlur = 0;
    c.fillStyle = gold;
    c.beginPath();
    c.moveTo(85, 44); c.lineTo(95, 44); c.lineTo(90, 51);
    c.fill();
  } };
}

/** A pair of fern tips on the same gilded rule as the training tracker.
 *  The chevron has a separate gutter beyond the two lines of text. */
export function badgeTrim(el: Element): Painted {
  const open = el.getAttribute('aria-expanded') === 'true';
  const custom = el.closest('#vcard')?.getAttribute('data-mode') === 'custom';
  return { key: `war badge ${open} ${custom}`, size: [310, 88], shared: true, paint(c) {
    const g = c.createLinearGradient(0, 0, 0, 88);
    for (const [t, a] of [[0, 0], [0.17, 0.85], [0.52, 0.96], [0.86, 0.88], [1, 0]]) {
      g.addColorStop(t, `rgba(14,9,5,${a})`);
    }
    c.fillStyle = g;
    c.fillRect(0, 0, 310, 88);
    c.globalCompositeOperation = 'destination-in';
    const fade = c.createLinearGradient(0, 0, 310, 0);
    for (const t of [0, 0.12, 0.84, 1]) fade.addColorStop(t, t === 0 || t === 1 ? 'transparent' : 'black');
    c.fillStyle = fade;
    c.fillRect(0, 0, 310, 88);
    c.globalCompositeOperation = 'source-over';
    engraving(c, 310, 8, false);
    engraving(c, 310, 80);
    for (const side of [-1, 1]) {
      c.save();
      c.translate(side < 0 ? 58 : 252, 80);
      c.scale(side * 0.64, 0.64);
      c.rotate(-0.27);
      fern(c, 41);
      c.restore();
    }
    if (custom) return;
    c.save();
    c.translate(281, 44);
    if (open) c.scale(1, -1);
    c.fillStyle = '#120c06';
    c.strokeStyle = '#a66f31';
    const well = new Path2D('M-6 -12H6L12 -6V6L6 12H-6L-12 6V-6Z');
    c.fill(well);
    c.stroke(well);
    c.fillStyle = '#ffda8a';
    c.fill(new Path2D('M-7 -4L0 0L7 -4L7 0L0 6L-7 0Z'));
    c.restore();
  } };
}

/** Forged bevel around the launch action. */
export function orderButton(el: Element): Painted {
  const disabled = el.hasAttribute('disabled');
  return { key: `war order ${disabled}`, size: [310, 54], shared: true, paint(c) {
    const g = c.createLinearGradient(0, 0, 0, 54);
    for (const [t, colour] of [[0, '#b87432'], [0.14, '#894516'], [0.6, '#5b2c0f'], [1, '#34190b']] as const) {
      g.addColorStop(t, colour);
    }
    c.fillStyle = disabled ? '#272524' : g;
    c.fill(cut(310, 54, 1, 9));
    c.lineWidth = 2;
    c.strokeStyle = disabled ? '#898172' : metal(c, 310, 54);
    c.stroke(cut(310, 54, 1, 9));
    c.lineWidth = 0.8;
    c.stroke(cut(310, 54, 4, 8));
  } };
}
