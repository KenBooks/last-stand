// Flat-woven rugs. Keep the design in proportion on narrow runners and under the square tables alike.
import { canvasOf, ctx2d, textureFromCanvas } from '../core/textures';
import { mulberry } from '../util';

export function wovenRug(w: number, d: number, colours: readonly string[], seed: number) {
  const canvas = canvasOf(256, Math.round(256 * d / w)), g = ctx2d(canvas), rng = mulberry(seed);
  const W = canvas.width, H = canvas.height, [field, gold, wool] = colours;
  const band = Math.min(20, H * 0.135), fringe = 6;
  const star = (x: number, y: number, r: number, points: number, inner: number, dye: string): void => {
    g.beginPath();
    for (let i = 0; i < 2 * points; i++) {
      const a = i * Math.PI / points, length = i % 2 ? inner * r : r;
      g.lineTo(x + Math.cos(a) * length, y + Math.sin(a) * length);
    }
    g.fillStyle = dye;
    g.fill();
  };
  const frame = (inset: number, dye: string): void => {
    g.fillStyle = dye;
    g.fillRect(fringe + inset, inset, W - 2 * (fringe + inset), H - 2 * inset);
  };
  frame(0, '#281811');
  frame(1, gold);
  frame(3, wool);
  frame(band - 2, gold);
  frame(band, field);
  // A border of alternating buds and knots, with a matching one down the ends.
  const border = (length: number, offset: number): void => {
    const n = Math.round(length / (band * 0.86));
    for (let i = 0; i <= n; i++) {
      const x = length * (i / n - 0.5);
      for (const y of [-offset, offset]) {
        star(x, y, band * (i % 2 ? 0.16 : 0.32), 4, 0.5, gold);
        if (!(i % 2)) star(x, y, band * 0.12, 4, 0.7, field);
      }
    }
  };
  g.save();
  g.translate(W / 2, H / 2);
  border(W - 2 * fringe - band, (H - band) / 2);
  g.rotate(Math.PI / 2);
  border(H - band, (W - 2 * fringe - band) / 2);
  g.restore();
  const width = W - 2 * (fringe + band), height = H - 2 * band;
  const rows = seed === 43 ? 3 : 1;
  const cols = rows === 3 ? 5 : seed === 31 ? 1 : 3;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const x = fringe + band + width * (i + 0.5) / cols, y = band + height * (j + 0.5) / rows;
    const r = Math.min(width / cols, height / rows) * 0.47;
    const points = seed === 77 ? 4 : 8;
    star(x, y, r, points, 0.71, gold);
    star(x, y, r * 0.89, points, 0.71, wool);
    star(x, y, r * 0.68, points, 0.47, gold);
    star(x, y, r * 0.42, 4, 0.7, field);
    star(x, y, r * 0.23, 4, 0.52, gold);
  }
  for (let y = 1; y < H - 1; y += 2) {
    g.fillStyle = y % 4 === 1 ? gold : '#b69061';
    for (const x of [fringe, W - fringe]) g.fillRect(x, y, Math.sign(x - W / 2) * (2 + rng() * 4), 1.35);
  }
  // The warp and weft catch the light unevenly. Preserve the gaps in the fringe.
  g.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < W; i += 2) {
    g.fillStyle = 'rgba(18,10,8,0.16)';
    g.fillRect(i, 0, 1, H);
  }
  for (let y = 0; y < H; y++) {
    g.globalAlpha = rng() * 0.16;
    g.fillStyle = y % 2 ? '#ffdaa2' : '#180e0a';
    g.fillRect(0, y, W, 1);
  }
  const map = textureFromCanvas(canvas);
  map.anisotropy = 4;
  return map;
}
