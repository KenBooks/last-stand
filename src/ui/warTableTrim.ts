// Soft ink at the edges of the live map. Small shared textures stretch with
// the screen, so resizing never paints a full-resolution copy of the scene.
import { cut, metal } from './bookArt';
import { engraving } from './gearTrim';
import type { Painted } from './kit/sheet';
import { header, tall } from './warTableMotion';
import { now, reducedMotion } from './kit/motion';
import { runsOnTheClock } from './kit/sheetDirty';

export function tableShade(): Painted {
  const top = Math.round(header() / tall() * 192);
  return { key: 'war shade ' + top, size: [32, 192], paint(c) {
    const g = c.createLinearGradient(0, 0, 0, top * 1.48);
    g.addColorStop(0, 'rgba(12,8,5,.97)');
    g.addColorStop(0.58, 'rgba(12,8,5,.82)');
    g.addColorStop(1, 'transparent');
    c.fillStyle = g;
    c.fillRect(0, 0, 32, 192);
  } };
}

/** Ink under the words only. Feather both axes so the paper shows through outside each group. */
export function inkWash(): Painted {
  return { key: 'war ink', shared: true, size: [192, 96], paint(c) {
    for (const [x, y, edge] of [[192, 0, 0.13], [0, 96, 0.14]]) {
      const g = c.createLinearGradient(0, 0, x, y);
      for (const [stop, alpha] of [[0, 0], [edge / 2, 0.66], [edge, 0.96], [1 - edge, 0.96], [1 - edge / 2, 0.66], [1, 0]]) {
        g.addColorStop(stop, `rgba(12,8,5,${alpha})`);
      }
      c.fillStyle = g;
      if (y) c.globalCompositeOperation = 'destination-in';
      c.fillRect(0, 0, 192, 96);
    }
  } };
}

const glints = new WeakMap<Element, number>();
export function giltTab(el: Element): Painted {
  const on = el.classList.contains('on'), lit = el.classList.contains('lit');
  if (!lit) glints.delete(el);
  else if (!glints.has(el)) glints.set(el, now());
  const t = !lit || reducedMotion() ? 1 : Math.min(1, (now() - glints.get(el)!) / 0.42);
  if (t < 1) runsOnTheClock();
  return { key: `war tab ${on} ${lit} ${t}`, shared: t === 1, size: [264, 76], paint(c) {
    if (lit) {
      c.save();
      c.translate(132, 68);
      c.scale(1, 0.48);
      const glow = c.createRadialGradient(0, 0, 0, 0, 0, 132);
      glow.addColorStop(0, '#995a21');
      glow.addColorStop(1, 'transparent');
      c.fillStyle = glow;
      c.fillRect(-132, -132, 264, 150);
      c.restore();
      if (t < 1) {
        const x = t * 264;
        const shine = c.createRadialGradient(x, 67, 0, x, 67, 24);
        shine.addColorStop(0, '#fff4b2');
        shine.addColorStop(1, 'transparent');
        c.fillStyle = shine;
        c.fillRect(x - 24, 60, 48, 14);
      }
    }
    c.globalAlpha = on || lit ? 1 : 0.36;
    engraving(c, 264, 67, on);
  } };
}

/** A brass setting under the active word, also used for the wave dial. */
export function gildedChoice(): Painted {
  return { key: 'war choice', shared: true, size: [96, 48], paint(c) {
    const glow = c.createRadialGradient(48, 39, 0, 48, 39, 42);
    glow.addColorStop(0, '#985516');
    glow.addColorStop(1, 'transparent');
    c.fillStyle = glow;
    c.fillRect(0, 0, 96, 42);
    engraving(c, 96, 40);
  } };
}

export function headingLine(): Painted {
  return { key: 'war heading', shared: true, size: [280, 38], paint(c) {
    engraving(c, 280, 32);
  } };
}

/** A lit or empty socket for each kind of foe in the wave. */
export function rosterStone(el: Element): Painted {
  const on = el.parentElement!.classList.contains('on');
  return { key: 'war stone ' + on, shared: true, size: [24, 24], paint(c) {
    const socket = new Path2D('M12 1L22 12L12 23L2 12Z');
    c.fillStyle = '#0e0907';
    c.fill(socket);
    c.strokeStyle = metal(c, 24, 24);
    c.stroke(socket);
    if (!on) return;
    c.fillStyle = '#329796';
    c.fill(new Path2D('M12 4L19 12L12 20L5 12Z'));
    c.fillStyle = '#abf1de';
    c.fill(new Path2D('M12 4V12H5Z M12 12H19L12 20Z'));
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

/** The chevron has a separate gutter beyond the two lines of text. */
export function badgeTrim(el: Element): Painted {
  const open = el.getAttribute('aria-expanded') === 'true';
  const fixed = el.id === 'war-feature' && el.closest('#vcard')?.getAttribute('data-mode') !== 'challenge';
  const hint = !open && el.classList.contains('needs-choice');
  return { key: `war badge ${open} ${fixed} ${hint}`, size: [310, 88], shared: true, paint(c) {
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
    if (hint) {
      const glow = c.createRadialGradient(281, 44, 5, 281, 44, 29);
      glow.addColorStop(0, 'rgba(255,178,49,.65)');
      glow.addColorStop(1, 'rgba(255,154,28,0)');
      c.fillStyle = glow;
      c.fillRect(252, 15, 58, 58);
    }
    engraving(c, 310, 8, false);
    engraving(c, 310, 80);
    if (fixed) return;
    c.save();
    c.translate(281, 44);
    if (open) c.scale(1, -1);
    c.fillStyle = '#120c06';
    c.strokeStyle = hint ? '#ffdc84' : '#a66f31';
    if (hint) {
      c.shadowColor = '#ffad35';
      c.shadowBlur = 7;
      c.lineWidth = 1.6;
    }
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
