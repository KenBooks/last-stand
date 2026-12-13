// Fine marks on the sand model, in the same chart coordinates as the geometry.
// The white paper leaves the relief's vertex colours untouched. Mip levels
// soften the engraving at room distance and resolve it as the lens closes in.
import { canvasOf, ctx2d, textureFromCanvas } from '../core/textures';
import { mulberry } from '../util';
import { CHART, type ChartAt, COTTAGES, MOUNTAINS, ROADS, WELL } from './warTableChart';

// Crofts along the village lane. Centre, width, depth and turn, in chart pixels and radians.
const fields = [
  [308, 514, 19, 13, -0.19], [330, 504, 21, 17, -0.19], [352, 506, 17, 12, 0.21],
  [420, 500, 23, 15, -0.22], [444, 492, 20, 17, -0.22], [477, 506, 19, 13, 0.26],
  [463, 570, 21, 12, -0.12], [488, 566, 24, 15, -0.12], [311, 570, 19, 11, 0.29],
];

export function reliefInk(trees: readonly ChartAt[]) {
  const paper = canvasOf(CHART.w * 2, CHART.h * 2), pen = ctx2d(paper), rand = mulberry(4129);
  pen.scale(2, 2);
  // Tile a small grain over the model without visiting every texel of the chart.
  const grain = canvasOf(128), g = ctx2d(grain), pixels = g.createImageData(128, 128);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const light = 224 + 31 * rand();
    pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = light;
    pixels.data[i + 3] = 255;
  }
  g.putImageData(pixels, 0, 0);
  pen.fillStyle = pen.createPattern(grain, 'repeat')!;
  pen.fillRect(0, 0, CHART.w, CHART.h);
  pen.lineCap = pen.lineJoin = 'round';

  // Small clusters of grass, with bare patches between them.
  pen.beginPath();
  for (let i = 0; i < 2150; i++) {
    const x = rand() * CHART.w, y = rand() * CHART.h;
    for (let j = 0; j < 4; j++) {
      const u = x + rand() * 11, v = y + rand() * 8;
      pen.moveTo(u - 1 - rand(), v - 0.7);
      pen.lineTo(u, v);
      pen.lineTo(u - rand(), v + 0.6);
    }
  }
  pen.strokeStyle = '#26431e55';
  pen.lineWidth = 0.56;
  pen.stroke();

  // Broken hachures radiating down each slope, clear of the snow at its summit.
  pen.beginPath();
  for (const [x, y, radius] of MOUNTAINS) {
    for (let i = 0; i < radius; i++) {
      const a = i * 2 * Math.PI / radius, r = radius * (0.26 + rand() * 0.3);
      const end = r + radius * (0.09 + rand() * 0.26);
      pen.moveTo(x + r * Math.cos(a), y + r * Math.sin(a));
      pen.lineTo(x + (r + end) * 0.5 * Math.cos(a) + rand() - 0.5, y + (r + end) * 0.5 * Math.sin(a));
      pen.lineTo(x + end * Math.cos(a), y + end * Math.sin(a));
    }
  }
  pen.strokeStyle = '#4d302364';
  pen.lineWidth = 0.67;
  pen.stroke();

  for (const [x, y, w, h, turn] of fields) {
    pen.save();
    pen.translate(x, y);
    pen.rotate(turn);
    pen.translate(-w / 2, -h / 2);
    pen.fillStyle = rand() < 0.5 ? '#f3b467c4' : '#bdd77da8';
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#5135219c';
    pen.lineWidth = 1;
    pen.strokeRect(0, 0, w, h);
    pen.beginPath();
    for (let u = 2; u < w - 1; u += 2) {
      pen.moveTo(u, 1);
      pen.lineTo(u, h - 1);
    }
    pen.lineWidth = 0.65;
    pen.stroke();
    pen.restore();
  }

  // Paired wheel tracks along the lighter roadbeds.
  for (const road of ROADS) {
    pen.beginPath();
    pen.moveTo(road[0], road[1]);
    for (let i = 2; i < road.length; i += 2) pen.lineTo(road[i], road[i + 1]);
    pen.strokeStyle = '#75441bc4';
    pen.lineWidth = 3.2;
    pen.stroke();
    pen.strokeStyle = '#fff6dd';
    pen.lineWidth = 1.8;
    pen.stroke();
  }
  function shadow([x, y]: ChartAt, r: number): void {
    const shade = pen.createRadialGradient(x, y, 0, x, y, r);
    shade.addColorStop(0, '#2c1708ef');
    shade.addColorStop(1, '#2c170800');
    pen.fillStyle = shade;
    pen.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  for (const [x, y, , size] of COTTAGES) shadow([x, y], 15 * size);
  for (const tree of trees) shadow(tree, 9);
  shadow(WELL, 8);
  return textureFromCanvas(paper, false);
}
