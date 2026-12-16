// A single carved walnut rail around the green playing field. Keep the four rails
// and their mitres on one print so the brass strands stay continuous at the corners.
import { LitMaterial, Mesh, Node, UnlitMaterial } from '../../../engine/api/index.ts';
import { box, plane } from '../../../engine/api/shapes/index.ts';
import { canvasOf, ctx2d, textureFromCanvas } from '../../../core/textures';

export function frame(w: number, h: number): Node {
  const width = w + .066, height = h + .066;
  const W = Math.round(width * 2000), H = Math.round(height * 2000);
  const canvas = canvasOf(W, H), c = ctx2d(canvas);
  const cloth = c.createRadialGradient(W / 2, H / 2, 100, W / 2, H / 2, W * .57);
  cloth.addColorStop(0, '#21564c');
  cloth.addColorStop(1, '#082421');
  c.fillStyle = cloth;
  c.fillRect(0, 0, W, H);
  c.strokeStyle = '#a98e54';
  c.lineWidth = 2;
  c.strokeRect(60, 60, W - 120, H - 120);
  const metal = ['#6a321b', '#ffdfa0', '#ac6128', '#542511'];
  c.lineWidth = 3;
  for (let side = 0; side < 4; side++) {
    const run = side % 2 ? H : W;
    c.save();
    c.translate([0, W, W, 0][side], [0, 0, H, H][side]);
    c.rotate(side * Math.PI / 2);
    const wood = c.createLinearGradient(0, 0, 0, 56);
    ['#1a100f', '#a15228', '#5d2918', '#341811', '#693017', '#130908'].forEach((tone, i) => wood.addColorStop(i / 5, tone));
    c.fillStyle = wood;
    c.fillRect(0, 0, run, 56);
    for (const y of [4, 44]) {
      const band = c.createLinearGradient(0, y, 0, y + 10);
      metal.forEach((tone, i) => band.addColorStop(i / 3, tone));
      c.fillStyle = band;
      c.fillRect(0, y, run, 10);
    }
    const pairs = Math.round((run - 140) / 104), step = (run - 140) / pairs;
    for (let n = 0; n < pairs; n++) {
      const x = 70 + n * step;
      for (const k of [-1, 1]) {
        c.strokeStyle = k > 0 ? '#ffcd73' : '#bf833c';
        c.beginPath();
        c.moveTo(x, 29);
        c.bezierCurveTo(x + step * .32, 29 - 15 * k, x + step * .68, 29 - 15 * k, x + step, 29);
        c.stroke();
      }
      c.fillStyle = '#e7ae56';
      c.beginPath();
      c.ellipse(x + step / 2, 29, 7, 3, 0, 0, 2 * Math.PI);
      c.fill();
    }
    c.restore();
  }
  for (const x of [38, W - 38]) for (const y of [38, H - 38]) {
    c.save();
    c.translate(x, y);
    const gilt = c.createLinearGradient(-28, -30, 26, 32);
    ['#f1bc5d', '#fff0ba', '#ab6128', '#ffc95e'].forEach((tone, i) => gilt.addColorStop(i / 3, tone));
    for (const r of [38, 32, 24]) {
      c.beginPath();
      for (let j = 0; j < 16; j++) {
        const a = j * Math.PI / 8, d = j % 2 ? r * .48 : r;
        c.lineTo(d * Math.cos(a), d * Math.sin(a));
      }
      c.closePath();
      c.fillStyle = r === 32 ? '#492319' : gilt;
      c.fill();
      c.strokeStyle = r === 38 ? '#170e10' : '#fbd795';
      c.lineWidth = 2;
      c.stroke();
    }
    c.fillStyle = '#11725b';
    c.beginPath(); c.arc(0, 0, 8, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#a9ffe3';
    c.fillRect(-4, -5, 4, 4);
    c.restore();
  }
  const base = new Node();
  const rail = new Mesh(box(width, .016, height), new LitMaterial({ color: 0x592914 }));
  rail.position.y = -.010;
  // Only cards carry lettering. The sharp pass orders faces by their centres,
  // so a marked cloth would paint over the far rows in an angled view.
  const face = new Mesh(plane(width, height), new UnlitMaterial({ map: textureFromCanvas(canvas) }));
  face.rotation.x = -Math.PI / 2;
  face.position.y = -.001;
  base.add(rail, face);
  return base;
}
