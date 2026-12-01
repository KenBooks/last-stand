// Facelab's comparison, the face's shape: the shading across it (a lean face darkens to its sides under the
// cheekbones), how hooded the eyes are, its 3D shape as the face mesh reconstructs both pictures alike (each
// landmark's depth), the eyes' shape (tilt, lids' curves), and the sheets of our other views and of the clay.

import { applyColourMap, COOL, TURBO } from '../colormaps';
import { Drawing, labelled } from '../draw';
import { joinPath, readPicture, writePicture } from '../files';
import { edgePixels } from '../filters';
import { left, py } from '../format';
import { dot, invert, mapScale, norm, type Point, sub } from '../geometry';
import { LinearInterpolator } from '../delaunay';
import { Mask } from '../mask';
import { argMax, interp, mean, median, range } from '../numeric';
import { aboveEachOther, besideEachOther, crop, padRight, Picture } from '../picture';
import { REPLICATE, resize, warpAffine } from '../resample';
import { type Comparison, cropBox, eyeCentre, OVAL } from './context';
import { type AppearanceFrame, ovalMask } from './frame';

/** the columns the shading and the 3D shape are read at: eye distances from his right to his left */
const COLUMNS = range(0, 11).map((i) => Math.round((-1 + i * 0.2) * 10) / 10);

/** the shading across the face: lightness against the forehead's along rows below the eye line */
export function shading(c: Comparison, frame: AppearanceFrame, foreheadRef: number, foreheadOurs: number): void {
  c.report.add('', "shading across the face (lightness minus the forehead's; rows in eye distances below the eye " +
    'line, columns from his right to his left)');
  c.report.add('           ' + COLUMNS.map((x) => py(x, '+6.1f')).join(' '));
  const oval = ovalMask(frame);
  const half = Math.max(1, Math.trunc(0.03 * frame.unit));
  const patchMedian = (lab: Picture, column: number, row: number) => {
    const values: number[] = [];
    for (let y = row - half; y <= row + half; y++) {
      for (let x = column - half; x <= column + half; x++) if (lab.inside(x, y)) values.push(lab.at(x, y, 0));
    }
    return median(values);
  };
  const errors: number[] = [];
  const text = (values: Array<number | null>) => values.map((q) => (q === null ? '     .' : py(q, '+6.0f'))).join(' ');
  for (const v of [0.25, 0.55, 0.95, 1.3, 1.6]) {
    const rowR: Array<number | null> = [];
    const rowO: Array<number | null> = [];
    for (const x of COLUMNS) {
      const [px, py_] = frame.at(x, v);
      const row = Math.round(py_);
      const column = Math.round(px);
      if (!oval.on(column, row)) {
        rowR.push(null);
        rowO.push(null);
        continue;
      }
      rowR.push(patchMedian(frame.labR, column, row) - foreheadRef);
      rowO.push(patchMedian(frame.labO, column, row) - foreheadOurs);
    }
    c.report.add(`  ${py(v, '4.2f')} ref  ${text(rowR)}`, `       ours ${text(rowO)}`);
    rowR.forEach((a, i) => {
      const b = rowO[i];
      if (a !== null && b !== null) errors.push(Math.abs(a - b));
    });
  }
  c.report.add(`  mean difference ${py(mean(errors), '.1f')}`);
}

/** how hooded the eyes are: the share of the iris the upper lid covers, and the lower */
export function hooding(c: Comparison): void {
  c.report.add('');
  for (const [name, iris, upper, lower] of [['right', 468, 159, 145], ['left ', 473, 386, 374]] as const) {
    const cover = (L: Point[]) => {
      const centre = L[iris];
      const radius = mean([1, 2, 3, 4].map((k) => norm(sub(L[iris + k], centre))));
      return [(L[upper][1] - (centre[1] - radius)) / (2 * radius), (centre[1] + radius - L[lower][1]) / (2 * radius)];
    };
    const [a, b] = [cover(c.LR), cover(c.LO)];
    c.report.add(`iris covered by the lids, ${name} eye (top, bottom; shares of its height): ref ${py(a[0], '.2f')}, ` +
      `${py(a[1], '.2f')}   ours ${py(b[0], '.2f')}, ${py(b[1], '.2f')}`);
  }
}

// key points: how far each stands out
const KEY: Record<string, number[]> = {
  'nose tip': [1], 'brow ridge (mid)': [105, 334], 'iris centre': [468, 473],
  'cheekbone (under the outer eye)': [116, 345], 'cheek below it': [123, 352],
  'cheek hollow (beside the mouth)': [207, 427], 'mouth corner': [61, 291], chin: [152], 'jaw angle': [172, 397],
  temple: [127, 356], forehead: [10],
};

/**
 * The face's 3D shape: the depth of each landmark as the detector reconstructs the face from the picture, the same
 * way on both (cheekbones standing out, hollows under them, how the face curves back to its sides, how far the eyes sit
 * behind the brow): a face can match in outline and colour and still be the wrong shape (sheet-shape.png).
 */
export async function meshShape(c: Comparison): Promise<void> {
  const scale = mapScale(c.map);
  const corners = [33, 133, 362, 263];
  const towardCamera = (L3: number[][], k: number) => {
    const base = mean(corners.map((i) => L3[i][2]));
    return L3.map((p) => (-(p[2] - base) * k) / c.iod);
  };
  const zR = towardCamera(c.reference3, 1);
  const zO = towardCamera(c.ours3, scale);
  const interR = new LinearInterpolator(c.LR.slice(0, 468), zR.slice(0, 468));
  const interO = new LinearInterpolator(c.LOa.slice(0, 468), zO.slice(0, 468));
  const right = eyeCentre(c.LR, 'r');
  const leftEye = eyeCentre(c.LR, 'l');
  const centre: Point = [(right[0] + leftEye[0]) / 2, (right[1] + leftEye[1]) / 2];
  const ex: Point = [(leftEye[0] - right[0]) / c.iod, (leftEye[1] - right[1]) / c.iod];
  const ey: Point = [-ex[1], ex[0]];
  const at = (u: number, v: number): Point =>
    [centre[0] + (u * ex[0] + v * ey[0]) * c.iod, centre[1] + (u * ex[1] + v * ey[1]) * c.iod];
  c.report.add('', "the face's 3D shape (depth toward the camera from the eye corners, in hundredths of the eye " +
    'distance, as the face');
  c.report.add('  mesh reconstructs both pictures alike; rows in eye distances below the eye line, columns from his ' +
    'right to his left)');
  c.report.add('           ' + COLUMNS.map((x) => py(x, '+6.1f')).join(' '));
  const errors: number[] = [];
  const cell = (q: number) => (Number.isFinite(q) ? py(q * 100, '+6.0f') : '     .');
  const text = (values: number[]) => values.map(cell).join(' ');
  for (const v of [-0.6, -0.25, 0.25, 0.55, 0.95, 1.3, 1.6]) {
    const a = COLUMNS.map((x) => interR.at(...at(x, v)));
    const b = COLUMNS.map((x) => interO.at(...at(x, v)));
    c.report.add(`  ${py(v, '+5.2f')} ref  ${text(a)}`, `        ours ${text(b)}`);
    a.forEach((value, i) => {
      if (Number.isFinite(value) && Number.isFinite(b[i])) errors.push(Math.abs(value - b[i]));
    });
  }
  c.report.add(`  mean difference ${py(mean(errors) * 100, '.1f')} hundredths`);
  c.report.add('  points (hundredths of the eye distance toward the camera): ref vs ours');
  for (const [name, ids] of Object.entries(KEY)) {
    c.report.add(`    ${left(name, 32)} ref ${py(mean(ids.map((i) => zR[i])) * 100, '+6.0f')}   ours ` +
      `${py(mean(ids.map((i) => zO[i])) * 100, '+6.0f')}`);
  }
  await depthSheet(c, interR, interO);
}

/** a depth map coloured (turbo) with its contour lines every 0.05 eye distances, NaN dark grey */
function depthPicture(values: Float64Array, width: number, height: number): Picture {
  const grey = new Picture(width, height, 1, true);
  for (let i = 0; i < values.length; i++) {
    const share = Number.isFinite(values[i]) ? Math.min(1, Math.max(0, (values[i] + 0.1) / 0.75)) : 0;
    grey.data[i] = Math.trunc(share * 255);
  }
  const picture = applyColourMap(grey, TURBO);
  for (let i = 0; i < values.length; i++) if (!Number.isFinite(values[i])) picture.data.fill(40, i * 3, i * 3 + 3);
  const drawing = new Drawing(picture);
  for (const level of range(-0.1, 0.65, 0.05)) {
    const above = Mask.where(width, height, (i) => (Number.isFinite(values[i]) ? values[i] : -9) > level);
    drawing.pixels(edgePixels(above), [255, 255, 255]);
  }
  return drawing.picture();
}

/** the depth maps side by side and their difference */
async function depthSheet(c: Comparison, interR: LinearInterpolator, interO: LinearInterpolator): Promise<void> {
  const [x0, y0, x1, y1] = cropBox(c, OVAL, 0.15);
  const steps = 4;
  const width = (x1 - x0) * steps;
  const height = (y1 - y0) * steps;
  const dR = new Float64Array(width * height);
  const dO = new Float64Array(width * height);
  for (let row = 0; row < height; row++) {
    for (let column = 0; column < width; column++) {
      dR[row * width + column] = interR.at(x0 + column / steps, y0 + row / steps);
      dO[row * width + column] = interO.at(x0 + column / steps, y0 + row / steps);
    }
  }
  const grey = new Picture(width, height, 1, true);
  for (let i = 0; i < grey.data.length; i++) {
    const difference = dO[i] - dR[i];
    const level = Math.trunc(Math.min(255, Math.max(0, (difference / 0.2) * 127 + 128)));
    grey.data[i] = Number.isFinite(difference) ? level : 128;
  }
  const differenceMap = applyColourMap(grey, COOL);
  for (let i = 0; i < grey.data.length; i++) {
    if (!Number.isFinite(dO[i] - dR[i])) differenceMap.data.fill(40, i * 3, i * 3 + 3);
  }
  await writePicture(joinPath(c.out, 'sheet-shape.png'), besideEachOther([
    labelled(depthPicture(dR, width, height), 'reference: depth (contours every 0.05 eye distances)'),
    labelled(depthPicture(dO, width, height), 'ours'),
    labelled(differenceMap, 'ours nearer (pink) / further (cyan), +-0.2'),
  ]));
}

const UPPER_LID = { R: [133, 173, 157, 158, 159, 160, 161, 246, 33], L: [362, 398, 384, 385, 386, 387, 388, 466, 263] };
const LOWER_LID = { R: [133, 155, 154, 153, 145, 144, 163, 7, 33], L: [362, 382, 381, 380, 374, 373, 390, 249, 263] };

/**
 * an eye's shape: its tilt (degrees, + the outer corner higher), its lids' heights above and below the line between
 * the corners at a quarter, half and three quarters of the way out (shares of its width), and where each is furthest
 */
function eyeShape(L: Point[], side: 'R' | 'L'): [number, number[], number, number[], number] {
  const [inner, outer] = side === 'R' ? [L[133], L[33]] : [L[362], L[263]];
  const axis = sub(outer, inner);
  const width = norm(axis);
  const ux: Point = [axis[0] / width, axis[1] / width];
  let uy: Point = [-ux[1], ux[0]];
  // (up)
  if (uy[1] > 0) uy = [-uy[0], -uy[1]];
  const tilt = (Math.atan2(-(outer[1] - inner[1]), Math.abs(outer[0] - inner[0])) * 180) / Math.PI;
  const curve = (ids: number[]): [number[], number] => {
    const points = ids.map((i) => [dot(sub(L[i], inner), ux) / width, dot(sub(L[i], inner), uy) / width] as Point);
    points.sort((a, b) => a[0] - b[0]);
    const xs = points.map((p) => p[0]);
    const ys = points.map((p) => p[1]);
    return [[0.25, 0.5, 0.75].map((t) => interp(t, xs, ys)), points[argMax(ys.map(Math.abs))][0]];
  };
  const [upper, upperPeak] = curve(UPPER_LID[side]);
  const [lower, lowerPeak] = curve(LOWER_LID[side]);
  return [tilt, upper, upperPeak, lower, lowerPeak];
}

/** the eyes' shape on both */
export function eyeShapes(c: Comparison): void {
  c.report.add('', "eye shape (shares of the eye's width; tilt in degrees, + the outer corner higher)");
  const text = (e: ReturnType<typeof eyeShape>) => {
    const lid = (values: number[]) => values.map((q) => py(q, '+.2f')).join('/');
    return `tilt ${py(e[0], '+5.1f')}  upper lid ${lid(e[1])} peak at ${py(e[2], '.2f')}  lower lid ${lid(e[3])} ` +
      `lowest at ${py(e[4], '.2f')}`;
  };
  for (const side of ['R', 'L'] as const) {
    c.report.add(`  ${side === 'R' ? 'right' : 'left '} ref  ${text(eyeShape(c.LR, side))}`);
    c.report.add(`        ours ${text(eyeShape(c.LOa, side))}`);
  }
}

/** the pictures of a list that were taken, by name */
async function taken(c: Comparison, names: string[], prefix: string): Promise<Array<[string, Picture]>> {
  const out: Array<[string, Picture]> = [];
  for (const name of names) {
    const picture = await readPicture(joinPath(c.out, `${prefix}${name}.png`));
    if (picture) out.push([name, picture]);
  }
  return out;
}

/** the other views side by side (nothing to compare them with: they show what the front hides) */
export async function viewsSheet(c: Comparison): Promise<void> {
  const views = await taken(c, ['three-quarter', 'side', 'back', 'above'], 'view-');
  if (!views.length) return;
  const h0 = views[0][1].height;
  const tiles = views.map(([name, picture]) => {
    const at = (share: number) => Math.trunc(h0 * share);
    const part = crop(picture, at(0.12), at(0.02), at(0.88), at(0.82));
    return labelled(resize(part, 600, 632, 'linear'), name);
  });
  await writePicture(joinPath(c.out, 'sheet-views.png'), besideEachOther(tiles));
}

/** the shape in clay from all round, the reference's head beside the front view at the same scale */
export async function claySheet(c: Comparison): Promise<void> {
  const clays = await taken(c, ['front', 'three-quarter-r', 'profile-r', 'three-quarter-l', 'profile-l', 'below',
    'above'], 'clay-');
  if (!clays.length) return;
  const h0 = clays[0][1].height;
  const cut = (picture: Picture) =>
    crop(picture, Math.trunc(h0 * 0.1), Math.trunc(h0 * 0.05), Math.trunc(h0 * 0.9), Math.trunc(h0 * 0.85));
  // (the reference's head in the same frame as ours: ours is aligned onto it by the eye corners, so that maps back)
  const referenceInOurs = warpAffine(c.reference, invert(c.map), c.ours.width, c.ours.height, 'cubic', REPLICATE);
  const height = 560;
  const named: Array<[string, Picture]> = [['reference', referenceInOurs], ...clays];
  const tiles = named.map(([name, picture]) => labelled(cut(picture), name))
    .map((tile) => resize(tile, Math.trunc((tile.width * height) / tile.height), height, 'area'));
  const first = besideEachOther(tiles.slice(0, 4));
  const second = padRight(besideEachOther(tiles.slice(4)), first.width, [255, 255, 255]);
  await writePicture(joinPath(c.out, 'sheet-clay.png'), aboveEachOther([first, second]));
}
