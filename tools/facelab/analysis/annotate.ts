// Facelab's hand-placed landmarks, placing and checking them (annotate.py until #975). The detector can't see what a
// reference's beard and hair hide (the jaw's angles and line, the cheekbones' width under the hair, the chin under the
// beard), so those points are placed by hand once per reference, in a JSON file of {view: {name: [x, y]}} in the
// picture's pixels (views: front, 34, side). Ours come from the model itself and points.ts compares the two.
//   grid: a zoomed crop with a grid labelled in the picture's pixels, to read a point's position off
//   show: the points drawn on the picture, to check them

import { Drawing } from './draw';
import { needPicture, readJson, writePicture } from './files';
import type { Point } from './geometry';
import { crop } from './picture';
import { rescale } from './resample';
import type { PlacedPoints } from './points';

/** A grid over a crop of a picture: its box x0, y0, x1, y1 in the picture's pixels, written to `out`. */
export async function annotateGrid(options: { picture: string; box: number[]; out: string }): Promise<string> {
  const [x0, y0, x1, y1] = options.box;
  const part = crop(await needPicture(options.picture, 'annotate'), x0, y0, x1, y1);
  const zoom = Math.max(1, Math.round(1300 / Math.max(part.width, part.height)));
  const drawing = new Drawing(rescale(part, zoom, 'cubic'));
  const { width, height } = drawing.canvas;
  const span = Math.max(x1 - x0, y1 - y0);
  const step = span <= 200 ? 10 : span <= 400 ? 20 : 50;
  const labelled = (value: number) => value % (step * 5) === 0 || step >= 20;
  for (let x = (Math.floor(x0 / step) + 1) * step; x < x1; x += step) {
    const major = x % (step * 5) === 0;
    const column = (x - x0) * zoom;
    drawing.line([column, 0], [column, height], major ? [0, 255, 0] : [0, 140, 0]);
    if (labelled(x)) drawing.text(String(x), column + 2, 12, [255, 255, 0], 11);
  }
  for (let y = (Math.floor(y0 / step) + 1) * step; y < y1; y += step) {
    const major = y % (step * 5) === 0;
    const row = (y - y0) * zoom;
    drawing.line([0, row], [width, row], major ? [0, 255, 0] : [0, 140, 0]);
    if (labelled(y)) drawing.text(String(y), 2, row - 2, [255, 255, 0], 11);
  }
  await writePicture(options.out, drawing.picture());
  return `annotate: ${options.out}`;
}

/** The points of one view drawn on its picture, written to `out`. */
export async function annotateShow(options: { picture: string; points: string; view: string; out: string }) {
  const picture = await needPicture(options.picture, 'annotate');
  const placed = await readJson<PlacedPoints>(options.points);
  if (!placed?.[options.view]) throw new Error(`annotate: no ${options.view} points in ${options.points}`);
  const k = Math.max(1, Math.floor(picture.width / 700));
  const drawing = new Drawing(picture);
  for (const [name, [x, y]] of Object.entries(placed[options.view]) as Array<[string, Point]>) {
    drawing.dot([Math.trunc(x), Math.trunc(y)], 3 * k, [0, 255, 0]);
    drawing.text(name, Math.trunc(x) + 4 * k, Math.trunc(y) - 3 * k, [255, 255, 0], Math.round(11 * k));
  }
  await writePicture(options.out, drawing.picture());
  return `annotate: ${options.out}`;
}
