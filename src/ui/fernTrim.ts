// The fittings share a gold finish. Each picture is kept by the kit's atlas.
type Context = CanvasRenderingContext2D;

function gold(c: Context, w: number): CanvasGradient {
  const g = c.createLinearGradient(0, 0, w, 0);
  g.addColorStop(0, '#8e5622');
  g.addColorStop(0.14, '#ffdf92');
  g.addColorStop(0.38, '#99602d');
  g.addColorStop(0.5, '#fff3c2');
  g.addColorStop(0.62, '#99602d');
  g.addColorStop(0.86, '#ffdf92');
  g.addColorStop(1, '#8e5622');
  return g;
}

function sprig(c: Context, length: number): void {
  c.lineWidth = 0.9;
  c.strokeStyle = gold(c, length);
  c.beginPath();
  c.moveTo(0, 0);
  c.quadraticCurveTo(length * 0.35, 0, length, -3);
  c.stroke();
  for (let i = 1; i < 7; i++) {
    const t = i / 8;
    c.save();
    c.translate(length * t, -3 * t * t);
    c.rotate(-0.48 - 0.35 * t);
    c.scale(1 - 0.55 * t, 1 - 0.52 * t);
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(2, -3.6, 8, -2.5);
    c.quadraticCurveTo(5, 0.6, 0, 0);
    c.fillStyle = gold(c, 8);
    c.fill();
    c.restore();
  }
}

export function bookTrim(_element: Element, w: number, h: number) {
  return {
    key: 'fernBook',
    paint(c: Context) {
      c.save();
      c.strokeStyle = gold(c, w);
      c.lineWidth = 1.4;
      c.beginPath();
      c.roundRect(1, 1, w - 2, h - 2, 8);
      c.stroke();
      c.strokeStyle = '#865527';
      c.lineWidth = 0.6;
      c.beginPath();
      c.roundRect(4, 4, w - 8, h - 8, 6);
      c.stroke();
      for (const s of [-1, 1]) {
        c.save();
        c.translate(s < 0 ? w - 5 : 5, 4);
        c.scale(s, -1);
        sprig(c, Math.min(w * 0.19, 52));
        c.restore();
        c.save();
        c.translate(w / 2, h - 3.5);
        c.scale(s, 1);
        sprig(c, 30);
        c.restore();
      }
      c.restore();
    },
  };
}

/** The clasp is cut from the same rail as the draught. Keep the pin behind it. */
export function catchPlate(c: Context): void {
  c.save();
  const pin = c.createLinearGradient(0, 19, 0, 23);
  pin.addColorStop(0, '#421d05');
  pin.addColorStop(0.4, '#fff0b0');
  pin.addColorStop(1, '#592604');
  c.fillStyle = pin;
  c.fillRect(0, 19, 10, 4);
  const rim = new Path2D('M15 4H33L40 11V31L33 38H15L8 31V11Z');
  c.fillStyle = gold(c, 44);
  c.fill(rim);
  c.translate(24, 21);
  c.scale(0.89, 0.89);
  const enamel = new Path2D('M-9 -17H9L16 -10V10L9 17H-9L-16 10V-10Z');
  const shade = c.createLinearGradient(0, -17, 0, 17);
  shade.addColorStop(0, '#412714');
  shade.addColorStop(0.27, '#151009');
  shade.addColorStop(1, '#030204');
  c.fillStyle = shade;
  c.fill(enamel);
  c.lineWidth = 0.8;
  c.strokeStyle = '#f4cf84';
  c.stroke(enamel);
  for (const x of [-1, 1]) for (const y of [-1, 1]) {
    c.save();
    c.scale(x, y);
    c.fillStyle = gold(c, 14);
    c.fill(new Path2D('M7 15Q13 14 14 8Q10 10 7 15'));
    c.restore();
  }
  c.restore();
}

function pool(c: Context, x: number, y: number, w: number, h: number, hue: string, strength: number): void {
  c.save();
  c.translate(x, y);
  c.scale(w, h);
  const light = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  light.addColorStop(0, hue);
  light.addColorStop(0.4, hue + '76');
  light.addColorStop(1, hue + '00');
  c.globalAlpha = strength;
  c.fillStyle = light;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
}

/** Four petals pressed into an unused socket. */
function socket(c: Context): void {
  c.save();
  c.translate(34, 31);
  const petal = new Path2D('M0 0 Q-10 -9 0 -18 Q10 -9 0 0 M0 -2 L0 -16');
  for (let i = 0; i < 4; i++) {
    c.lineWidth = 1;
    c.strokeStyle = '#583916';
    c.stroke(petal);
    c.rotate(Math.PI / 2);
  }
  c.restore();
}

/** The leaves turn up around the key. One lit face and a shaded return per leaf. */
function laurel(c: Context, side: number): void {
  c.save();
  c.translate(34, 72);
  c.scale(side, 1);
  c.strokeStyle = gold(c, 28);
  c.lineWidth = 0.9;
  c.stroke(new Path2D('M0 0Q26 -1 30 -19'));
  for (let i = 0; i < 7; i++) {
    const t = 0.28 + i * 0.106;
    for (const s of [-1, 1]) {
      c.save();
      c.translate(52 * t - 22 * t * t, -2 * t - 17 * t * t);
      c.rotate(Math.atan2(-2 - 34 * t, 52 - 44 * t) + 0.55 * s);
      c.scale(0.98 - t * 0.27, s);
      c.fillStyle = gold(c, 7);
      c.fill(new Path2D('M0 0Q2 -2.9 7 -1Q4 1.8 0 0'));
      c.fillStyle = '#ffe5a7';
      c.fill(new Path2D('M0 0Q3 -2.6 7 -1Q4 -1.5 0 0'));
      c.restore();
    }
  }
  c.restore();
}

/** The reflection and the active casting ornaments are one cached overlay.
 *  Leave the icon, its cooldown and the binding in their own layers. */
export function skillTrim(hue: string, active: boolean, empty: boolean) {
  return (c: Context): void => {
    c.save();
    const ledge = c.createLinearGradient(0, 42, 0, 72);
    ledge.addColorStop(0, '#09060500');
    ledge.addColorStop(0.48, '#19130b99');
    ledge.addColorStop(1, '#070503ef');
    c.fillStyle = ledge;
    c.fillRect(1, 42, 66, 28);
    if (empty) socket(c);
    // A few fixed flecks of light on the dark shelf, clear of the key.
    c.fillStyle = hue;
    for (let i = 0; i < 22; i++) {
      const x = (i * 13) % 19;
      c.globalAlpha = 0.12 + (i % 4) * 0.07;
      c.fillRect(i % 2 ? 5 + x : 62 - x, 47 + (i * 17) % 22, 0.85, 0.85);
    }
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'screen';
    pool(c, 34, 52, 33, 17, hue, active ? 0.54 : 0.27);
    pool(c, 34, 52, 25, 1.45, hue, active ? 1 : 0.84);
    pool(c, 34, 52, 8, 0.86, '#fff7d5', empty ? 0.08 : 0.72);
    if (active) {
      pool(c, 34, 29, 35, 35, hue, 0.25);
      for (const y of [4, 72]) {
        pool(c, 34, y, 34, 3.6, hue, 1);
        pool(c, 34, y, 12, 8, hue, 1);
        c.fillStyle = '#fff5cc';
        c.fill(new Path2D(`M27 ${y}l5 -1 2 -3 2 3 5 1 -5 1 -2 3 -2 -3Z`));
      }
      c.globalCompositeOperation = 'source-over';
      laurel(c, -1);
      laurel(c, 1);
    }
    c.restore();
  };
}
