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
  const petal = new Path2D('M0 0 Q-11 -9 0 -18 Q11 -9 0 0Z');
  const fold = c.createLinearGradient(-6, 0, 6, 0);
  fold.addColorStop(0, '#090806');
  fold.addColorStop(0.49, '#241d13');
  fold.addColorStop(0.51, '#050403');
  fold.addColorStop(1, '#14120f');
  for (let i = 0; i < 4; i++) {
    c.fillStyle = fold;
    c.fill(petal);
    c.lineWidth = 1.7;
    c.strokeStyle = '#010101';
    c.stroke(petal);
    c.lineWidth = 0.56;
    c.strokeStyle = i === 1 || i === 2 ? '#644220' : '#3c2b17';
    c.stroke(petal);
    c.rotate(Math.PI / 2);
  }
  c.restore();
}

/** Reflection on the socket floor, below the sculpted rail. */
export function skillTrim(hue: string, active: boolean, empty: boolean) {
  return (c: Context): void => {
    c.save();
    // Keep all layers inside the mitres, including the dark ceiling.
    c.beginPath();
    c.moveTo(0, 13);
    c.lineTo(8, 5);
    c.lineTo(60, 5);
    c.lineTo(68, 13);
    c.lineTo(68, 63);
    c.lineTo(60, 71);
    c.lineTo(8, 71);
    c.lineTo(0, 63);
    c.closePath();
    c.clip();
    // A shallow concave well behind the art. Its polished lower return
    // bends forward, catching a band of reflected light under the key.
    const floor = c.createRadialGradient(34, 30, 12, 34, 30, 49);
    floor.addColorStop(0, '#00000000');
    floor.addColorStop(0.39, '#00000012');
    floor.addColorStop(0.56, '#050403ce');
    floor.addColorStop(0.8, '#1a150eee');
    floor.addColorStop(0.95, '#372918');
    floor.addColorStop(1, '#0e0a06');
    c.fillStyle = floor;
    c.fillRect(0, 6, 68, 65);
    const shade = c.createLinearGradient(0, 0, 68, 0);
    for (const p of [0, 1]) {
      shade.addColorStop(p, '#000000ec');
      shade.addColorStop(p ? 0.93 : 0.07, '#0000008c');
      shade.addColorStop(p ? 0.78 : 0.22, '#00000000');
    }
    c.fillStyle = shade;
    c.fillRect(0, 6, 68, 64);
    const roof = c.createLinearGradient(0, 6, 0, 15);
    roof.addColorStop(0, '#00000080');
    roof.addColorStop(1, '#00000000');
    c.fillStyle = roof;
    c.fillRect(0, 6, 68, 9);
    // Curved highlights on opposite sides of the well leave a dark
    // centre behind the text, like a burnished dish seen obliquely.
    for (const side of [-1, 1]) {
      c.save();
      c.translate(34, 0);
      c.scale(side, 1);
      const lip = c.createLinearGradient(0, 41, 0, 71);
      lip.addColorStop(0, '#00000000');
      lip.addColorStop(0.49, hue + '18');
      lip.addColorStop(0.82, '#e5ac5e38');
      lip.addColorStop(1, '#edc78900');
      c.fillStyle = lip;
      c.fill(new Path2D('M33 40Q34 69 6 70Q36 70 33 40'));
      c.restore();
    }
    if (empty) socket(c);
    // A few fixed flecks of light on the dark shelf, clear of the key.
    c.fillStyle = hue;
    let seed = 7919;
    const sample = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < 48; i++) {
      const x = sample() * 19;
      c.globalAlpha = 0.05 + sample() * 0.28;
      c.fillRect(i % 2 ? 5 + x : 62 - x, 46 + sample() * 23, 0.2 + sample() * 0.62, 0.6);
    }
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'screen';
    if (!empty) {
      pool(c, 34, 49, 33, 14, hue, active ? 0.55 : 0.28);
      pool(c, 34, 51, 28, 3.7, hue, 0.55);
      pool(c, 34, 51, 24, 1.1, hue, 0.91);
      pool(c, 34, 51, 9, 0.65, '#fff7d5', 0.75);
      for (const x of [2, 66]) pool(c, x, 38, 3.7, 32, hue, active ? 0.57 : 0.15);
    }
    if (active) pool(c, 34, 34, 34, 35, hue, 0.26);
    c.restore();
  };
}

/** Reflected light over the edge, fading with the laurel. */
export function castLight(hue: string) {
  return (c: Context): void => {
    c.save();
    for (const y of [4, 72]) {
      pool(c, 34, y, 34, 13, hue, 0.55);
      pool(c, 34, y, 45, 3.1, hue, 0.96);
      pool(c, 34, y, 34, 1, '#fff1c7', 0.87);
      pool(c, 34, y, 12, 8, hue, 1);
      c.fillStyle = '#fff5cc';
      c.fill(new Path2D(`M28 ${y}l4 -1 2 -2 2 2 4 1 -4 1 -2 2 -2 -2Z`));
    }
    c.restore();
  };
}
