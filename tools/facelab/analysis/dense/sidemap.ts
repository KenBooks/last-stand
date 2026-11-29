// Facelab's side of the head's curvature (sidemap.py until #975): the skin's mean curvature mapped over its side, seen
// from the side. A band of shade across a cheek is either a crease (a stripe of hollow here) or the light alone
// (nothing here); widths alone (section.mjs) can't tell, as a crease needn't change how wide the head is (the mage's
// cheeks, 2026-10-27). Writes sidemap-<class>.png: blue hollow, red bulging, white flat; lines every 10 mm up and
// forward, labelled each 20.

import { Drawing } from '../draw';
import { joinPath, writePicture } from '../files';
import { Picture } from '../picture';
import { HeadField } from './headField';

/** px per mm */
const SCALE = 4;
/** the map's extent, mm: z (back to front) across, y (down to up) */
const Z0 = -110;
const Z1 = 130;
const Y0 = -20;
const Y1 = 240;
/** the curvature (1/mm) shown at full colour */
const LIMIT = 0.06;
const GRID: [number, number, number] = [120, 120, 120];
const LABEL: [number, number, number] = [230, 230, 230];

/** a curvature's colour: blue hollow, white flat, red bulging (RGB) */
function curvatureColour(curvature: number): [number, number, number] {
  const share = Math.max(-1, Math.min(1, curvature / LIMIT));
  if (share < 0) {
    const fade = Math.trunc(255 * (1 + share));
    return [fade, fade, 255];
  }
  const fade = Math.trunc(255 * (1 - share));
  return [255, fade, fade];
}

/** What the side map is given: whose head, and the folder it goes into. */
export interface SidemapOptions {
  cls: string;
  out: string;
}

/** The side map: its picture's path. */
export async function sidemap(options: SidemapOptions): Promise<string> {
  const { points, curvature } = new HeadField(options.cls).grid();
  const width = (Z1 - Z0) * SCALE;
  const height = (Y1 - Y0) * SCALE;
  const drawing = new Drawing(Picture.filled(width, height, [60, 60, 60]));
  // (his left side's points, the innermost first: the outermost wins each pixel, the side as it's seen)
  const side = Array.from({ length: curvature.length }, (_, k) => k).filter((k) => points[k * 3] > 5);
  side.sort((a, b) => points[a * 3] - points[b * 3]);
  for (const k of side) {
    const column = Math.trunc((points[k * 3 + 2] - Z0) * SCALE);
    const row = Math.trunc((Y1 - points[k * 3 + 1]) * SCALE);
    if (column < 0 || column >= width || row < 0 || row >= height) continue;
    drawing.dot([column, row], 3, curvatureColour(curvature[k]));
  }
  for (let z = -100; z < Z1; z += 10) {
    const column = (z - Z0) * SCALE;
    drawing.line([column, 0], [column, height], GRID);
    if (z % 20 === 0) drawing.text(`z${z}`, column + 2, height - 6, LABEL, 12);
  }
  for (let y = 0; y < Y1; y += 10) {
    const row = (Y1 - y) * SCALE;
    drawing.line([0, row], [width, row], GRID);
    if (y % 20 === 0) drawing.text(`y${y}`, 2, row - 3, LABEL, 12);
  }
  const path = joinPath(options.out, `sidemap-${options.cls}.png`);
  await writePicture(path, drawing.picture());
  return `sidemap: ${path}`;
}
