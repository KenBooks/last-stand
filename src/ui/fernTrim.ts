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

export function catchPlate(c: Context): void {
  c.save();
  const diamond = new Path2D('M20 0L39 21L20 42L1 21Z');
  c.fillStyle = gold(c, 40);
  c.fill(diamond);
  c.translate(20, 21);
  c.scale(0.91, 0.91);
  c.translate(-20, -21);
  const shade = c.createLinearGradient(0, 1, 0, 41);
  shade.addColorStop(0, '#683f19');
  shade.addColorStop(0.36, '#100c08');
  shade.addColorStop(1, '#020103');
  c.fillStyle = shade;
  c.fill(diamond);
  c.restore();
}

/** A split crown and light along both flanks. The foot stays open for the key. */
export function castTrim(c: Context): void {
  c.save();
  for (const side of [1, -1]) {
    c.save();
    c.translate(side > 0 ? 0 : 68, 0);
    c.scale(side, 1);
    const shine = c.createLinearGradient(0, 0, 11, 0);
    shine.addColorStop(0, '#ffc755');
    shine.addColorStop(0.16, '#ff9f2644');
    shine.addColorStop(1, '#cb701000');
    c.fillStyle = shine;
    c.fillRect(0, 0, 11, 69);
    c.fillStyle = gold(c, 16);
    c.fill(new Path2D('M0 48Q1 4 9 3L34 0H0Z'));
    c.translate(1, 64);
    c.rotate(-0.09);
    sprig(c, 17);
    c.restore();
  }
  const light = c.createRadialGradient(34, 0, 0, 34, 0, 30);
  light.addColorStop(0, '#fff5d2');
  light.addColorStop(0.15, '#ffb63380');
  light.addColorStop(1, '#ed870000');
  c.fillStyle = light;
  c.fillRect(0, 0, 68, 28);
  c.fillStyle = '#fff2a7';
  c.fill(new Path2D('M28 0L34 8L40 0Z'));
  c.restore();
}
