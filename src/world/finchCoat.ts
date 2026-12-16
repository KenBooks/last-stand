// A mirrored half of the skull in the upper half, breast and back below.
// The drawing follows the loft rings, from the bill round to the nape.
// Paint the fine barbs once, instead of tessellating the bird at their scale.
import { CanvasTexture, type Geometry, LitMaterial, SRGBColorSpace } from '../engine/api/index.ts';
import { canvasOf, ctx2d } from '../core/textures';
import { mulberry } from '../util';

export function featherCoat(): LitMaterial {
  const canvas = canvasOf(512), c = ctx2d(canvas), rng = mulberry(413);
  function fill(color: string | CanvasGradient): void {
    c.fillStyle = color;
    c.fill();
  }
  const crown = c.createLinearGradient(0, 0, 0, 246);
  crown.addColorStop(0, '#20b9b4');
  crown.addColorStop(0.43, '#066c78');
  crown.addColorStop(1, '#112840');
  c.fillStyle = crown;
  c.fillRect(0, 0, 512, 256);
  // A swept pale eyebrow and hooked stripe. The eye is centred at (130, 117).
  c.beginPath();
  c.moveTo(0, 85); c.bezierCurveTo(95, 90, 163, 37, 357, 101);
  c.bezierCurveTo(215, 82, 165, 102, 0, 126);
  fill('#83e3ce');
  c.beginPath();
  c.moveTo(0, 99); c.bezierCurveTo(94, 104, 178, 42, 401, 134);
  c.bezierCurveTo(298, 113, 268, 151, 188, 164);
  c.quadraticCurveTo(115, 175, 0, 197);
  fill('#102032');
  c.beginPath();
  c.moveTo(0, 180); c.bezierCurveTo(95, 174, 207, 188, 304, 237);
  c.lineTo(325, 256); c.lineTo(0, 256);
  fill('#c75017');
  c.beginPath();
  c.moveTo(40, 175); c.bezierCurveTo(108, 146, 205, 172, 332, 127);
  c.bezierCurveTo(228, 199, 144, 231, 40, 175);
  fill('#ffe7ad');
  const bib = c.createLinearGradient(0, 284, 0, 499);
  for (const [i, color] of ['#b2451a', '#db5c1a', '#ff9b2b', '#ffc767', '#ffefc8'].entries()) {
    bib.addColorStop(i / 4, color);
  }
  c.fillStyle = bib;
  c.fillRect(0, 256, 512, 256);
  c.beginPath();
  c.moveTo(138, 256); c.bezierCurveTo(231, 360, 156, 412, 265, 512);
  c.lineTo(512, 512); c.lineTo(512, 256);
  fill(crown);
  // Broken, overlapping crescents turn with the contour. Fine shafts soften
  // the edge of each row, with longer warm gold marks in the throat.
  for (let row = 0; row < 39; row++) {
    const y = row * 13, breast = y > 260;
    for (let x = -20 + (row % 2) * 12; x < 528; x += 24) {
      c.save();
      c.translate(x + rng() * 5, y + rng() * 6);
      c.rotate((breast ? -0.42 : -0.95) * Math.sin(Math.PI * x / 512));
      const w = 7 + rng() * 6, h = 5 + rng() * 7;
      c.beginPath();
      c.moveTo(-w, 0); c.quadraticCurveTo(0, h * 1.8, w, 0);
      c.quadraticCurveTo(0, h * 1.22, -w, 0);
      fill(breast ? 'rgba(109,44,16,0.12)' : 'rgba(0,24,36,0.1)');
      c.beginPath();
      c.moveTo(-w, 0); c.quadraticCurveTo(-0.18 * w, h * 2, 0.85 * w, 1);
      c.strokeStyle = 'rgba(255,244,207,0.18)';
      c.lineWidth = 1.4; c.stroke();
      if (y > 302 && y < 400 && x < 154 && rng() > 0.38) {
        c.beginPath(); c.moveTo(0, h); c.lineTo(-3, -5); c.lineTo(2, -2);
        fill('rgba(255,221,130,0.38)');
      }
      c.restore();
    }
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return new LitMaterial({ map, roughness: 0.86 });
}

export function layCoat(geo: Geometry, sides: number, head: boolean): Geometry {
  const uv = geo.getAttribute('uv'), p = geo.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const u = 1 - Math.abs(2 * (i % sides) / sides - 1);
    const y = p.getY(i) * 1000;
    uv.setXY(i, u, 1 - (head ? 8 + (57 - y) * 2.46 : 264 + (138 - y) * 1.62) / 512);
  }
  return geo;
}
