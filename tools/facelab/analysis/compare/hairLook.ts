// Facelab's comparison, the hair's look: where it frames the forehead (the bare skin's width above the brows, row by
// row), how high it stands over the head, where it ends at the sides, its tones (dark roots, light crests) and colour,
// which way its strands run cell by cell (the structure tensor of the lightness: swept up off the forehead, or combed
// flat), how curly, and how ragged its outline is.

import { Drawing, labelled } from '../draw';
import { joinPath, writePicture } from '../files';
import { close, contourArea, contourLength, gaussianBlur, open, outerContours, sobel } from '../filters';
import { py } from '../format';
import type { Point } from '../geometry';
import { Mask } from '../mask';
import { linspace, mean, percentile, percentiles, range } from '../numeric';
import { besideEachOther, type Picture, toHsv } from '../picture';
import { rescale } from '../resample';
import { type Comparison, cropBox, OVAL } from './context';
import { type AppearanceFrame, cropWindow, ovalMask, up, windowBox, ZM } from './frame';

/** The hair masks both measures read: the reference's dark hair outside the face, ours from its hair pass. */
interface HairMasks {
  reference: Mask;
  ours: Mask;
}

/** The hair's look: its framing, top, ends, tones, flow, curl and outline; the forehead's framing for report.json. */
export async function hairLook(c: Comparison, frame: AppearanceFrame): Promise<void> {
  const { width, height } = frame.ref4;
  const hsvR = toHsv(frame.ref4);
  const hsvO = toHsv(frame.ours4);
  const isSkin = (hsv: Picture, i: number) => hsv.data[i * 3 + 1] > 40 && hsv.data[i * 3 + 2] > 105;
  const skin = (hsv: Picture) => Mask.where(width, height, (i) => isSkin(hsv, i));
  framing(c, frame, skin(hsvR), skin(hsvO));
  const limitRow = Math.trunc(frame.LR4[152][1] + 0.25 * frame.unit);
  const oval = ovalMask(frame);
  // (not the brows, eyes or beard: only what's outside the face's outline)
  const referenceDark = Mask.where(width, height, (i) => hsvR.data[i * 3 + 2] < 95 && Math.floor(i / width) < limitRow);
  const hairPass = up(frame.hairSmall);
  const masks: HairMasks = {
    reference: open(referenceDark.without(oval), 3),
    ours: Mask.where(width, height, (i) => hairPass.data[i] > 110 && !oval.data[i]),
  };
  extent(c, frame, masks);
  hairTones(c, frame, masks);
  await flow(c, frame, masks);
}

/** the run of a mask through the middle on the row v eye distances below the eye line: its half-widths each way */
function runAt(frame: AppearanceFrame, mask: Mask, v: number): [number, number] | null {
  const [px, py_] = frame.at(0, v);
  const row = Math.round(py_);
  const column = Math.round(px);
  if (row < 0 || row >= mask.height || !mask.on(column, row)) return null;
  let a = column;
  let b = column;
  while (a > 0 && mask.on(a - 1, row)) a--;
  while (b < mask.width - 1 && mask.on(b + 1, row)) b++;
  return [(column - a) / frame.unit, (b - column) / frame.unit];
}

/** the forehead framed by the hair: the bare skin's half-width each way, by height above the eye line */
function framing(c: Comparison, frame: AppearanceFrame, refSkin: Mask, ourSkin: Mask): void {
  c.report.add('', "forehead framed by the hair: the bare skin's half-width left | right of the middle, by height " +
    'above the eye line (eye distances)');
  const rows: Array<[number, [number, number] | null, [number, number] | null]> = [];
  const text = (span: [number, number] | null) =>
    (span ? `${py(span[0], '4.2f')} | ${py(span[1], '4.2f')}` : ' hair/none ');
  for (const v of range(-0.4, -1.45, -0.1)) {
    const a = runAt(frame, refSkin, v);
    const b = runAt(frame, ourSkin, v);
    rows.push([-v, a, b]);
    c.report.add(`  ${py(-v, '4.1f')}   ref ${text(a)}   ours ${text(b)}`);
  }
  c.json.frame = rows;
}

/** a mask at the eye frame's (u, v), its coordinates truncated as int() */
function onAt(frame: AppearanceFrame, mask: Mask, u: number, v: number): boolean {
  const [x, y] = frame.at(u, v);
  return mask.on(Math.trunc(x), Math.trunc(y));
}

/** the hair's highest point over the middle third (eye distances above the eye line) */
function topOf(frame: AppearanceFrame, mask: Mask): number | null {
  let best: number | null = null;
  for (const u of linspace(-0.4, 0.4, 17)) {
    for (const v of range(-2.5, -0.3, 0.01)) {
      if (!onAt(frame, mask, u, v)) continue;
      best = Math.max(best ?? 0, -v);
      break;
    }
  }
  return best;
}

/** how far below the eye line the hair reaches beside the face (outside 0.85 eye distances from the middle) */
function sideEnd(frame: AppearanceFrame, mask: Mask, sign: number): number | null {
  let lowest: number | null = null;
  for (const u of linspace(0.85, 1.4, 12)) {
    for (const v of range(2.6, -0.5, -0.01)) {
      if (!onAt(frame, mask, sign * u, v)) continue;
      lowest = Math.max(lowest ?? -9, v);
      break;
    }
  }
  return lowest;
}

/** a number as Python's `round(x, 2)` prints it, or None */
function rounded(value: number | null): string {
  return value === null ? 'None' : String(Math.round(value * 100) / 100);
}

/** the hair's top and its ends at the sides */
function extent(c: Comparison, frame: AppearanceFrame, masks: HairMasks): void {
  // (none where a hat hides the hair: the reference's under its hat)
  const top = (value: number | null) => (value === null ? '-' : py(value, '.2f'));
  const [refTop, ourTop] = [top(topOf(frame, masks.reference)), top(topOf(frame, masks.ours))];
  c.report.add(`hair top above the eye line: ref ${refTop}, ours ${ourTop}`);
  for (const [sign, name] of [[-1, 'right'], [1, 'left ']] as const) {
    c.report.add(`hair ends below the eye line, ${name} side: ref ${rounded(sideEnd(frame, masks.reference, sign))}, ` +
      `ours ${rounded(sideEnd(frame, masks.ours, sign))}`);
  }
}

/** the hair's lightness percentiles, colour, and its light and dark quarters' colours */
function hairTones(c: Comparison, frame: AppearanceFrame, masks: HairMasks): void {
  const lightnessR = masks.reference.valuesOf(frame.labR, 0);
  const lightnessO = masks.ours.valuesOf(frame.labU, 0);
  const tenFiftyNinety = (values: Float64Array) => (values.length ? percentiles(values, [10, 50, 90]) : [0, 0, 0]);
  const whole = (values: number[]) => values.map((v) => py(v, '.0f')).join('/');
  c.report.add(`hair lightness percentiles 10/50/90: ref ${whole(tenFiftyNinety(lightnessR))}   ours ` +
    `${whole(tenFiftyNinety(lightnessO))}`);
  const colour = (lab: Picture, mask: Mask) => (mask.any() ? [mask.meanOf(lab, 1), mask.meanOf(lab, 2)] : [0, 0]);
  const tenth = (values: number[]) => values.map((v) => py(v, '.1f')).join('/');
  c.report.add(`hair colour a/b: ref ${tenth(colour(frame.labR, masks.reference))}   ours ` +
    `${tenth(colour(frame.labU, masks.ours))}`);
  // (the average can match while the crests are orange and the hollows grey: its light quarter's and dark quarter's)
  const quarters = (lab: Picture, mask: Mask) => {
    const lightness = mask.valuesOf(lab, 0);
    if (lightness.length < 10) return null;
    const [low, high] = percentiles(lightness, [25, 75]);
    const pick = (test: (value: number) => boolean) =>
      Mask.where(mask.width, mask.height, (i) => mask.data[i] === 1 && test(lab.data[i * 3]));
    const meanLab = (part: Mask) => [0, 1, 2].map((ch) => part.meanOf(lab, ch));
    return [meanLab(pick((value) => value >= high)), meanLab(pick((value) => value <= low))];
  };
  const refQuarters = quarters(frame.labR, masks.reference);
  const ourQuarters = quarters(frame.labU, masks.ours);
  if (!refQuarters || !ourQuarters) return;
  const lab = (v: number[]) => `L ${py(v[0], '4.1f')} a ${py(v[1], '4.1f')} b ${py(v[2], '4.1f')}`;
  c.report.add(`hair crests (light quarter): ref ${lab(refQuarters[0])}   ours ${lab(ourQuarters[0])}`);
  c.report.add(`hair hollows (dark quarter): ref ${lab(refQuarters[1])}   ours ${lab(ourQuarters[1])}`);
}

/** the structure tensor of a lightness: the gradients' products, blurred over 0.6 reference pixels */
function structureTensor(lightness: Picture): [Picture, Picture, Picture] {
  const gx = sobel(lightness, 'x');
  const gy = sobel(lightness, 'y');
  const spread = 0.6 * ZM;
  const product = (a: Picture, b: Picture) => a.map((value, i) => value * b.data[i]);
  return [
    gaussianBlur(product(gx, gx), spread),
    gaussianBlur(product(gy, gy), spread),
    gaussianBlur(product(gx, gy), spread),
  ];
}

/** a cell's strands' direction and how coherent it is, or null where the cell is mostly not hair */
function cellDirection(
  tensor: [Picture, Picture, Picture], mask: Mask, r0: number, c0: number, cell: number,
): [number, number] | null {
  if (mask.shareIn(c0, r0, c0 + cell, r0 + cell) < 0.6) return null;
  const sums = tensor.map((part) => {
    let sum = 0;
    for (let y = r0; y < r0 + cell; y++) for (let x = c0; x < c0 + cell; x++) sum += part.data[y * part.width + x];
    return sum;
  });
  const [a, b, c] = sums;
  const coherence = Math.sqrt((a - b) ** 2 + 4 * c * c) / Math.max(1e-6, a + b);
  // (the strands run across the gradient)
  return [0.5 * Math.atan2(2 * c, a - b) + Math.PI / 2, coherence];
}

/**
 * how much the strands' direction changes from cell to cell (0 all parallel, straight; 1 every way, curly): one minus
 * the length of the mean of the doubled angles over each cell's 3x3 neighbourhood
 */
function curl(cells: Map<string, number>): number {
  const out: number[] = [];
  for (const key of cells.keys()) {
    const [i, j] = key.split(',').map(Number);
    const near: number[] = [];
    for (const di of [-1, 0, 1]) {
      for (const dj of [-1, 0, 1]) {
        const angle = cells.get(`${i + di},${j + dj}`);
        if (angle !== undefined) near.push(angle);
      }
    }
    if (near.length < 5) continue;
    const re = mean(near.map((angle) => Math.cos(2 * angle)));
    const im = mean(near.map((angle) => Math.sin(2 * angle)));
    out.push(1 - Math.hypot(re, im));
  }
  return out.length ? mean(out) : NaN;
}

/** the hair outline's length against a smoothed outline's (1 smooth; more, curls and wisps standing out of it) */
function ragged(mask: Mask, unit: number): number {
  const closed = close(mask, 3);
  const smooth = Mask.above(gaussianBlur(closed.toPicture().asFloat(), 0.15 * unit), 0.5);
  const smallest = (0.1 * unit) ** 2;
  const perimeter = (m: Mask) =>
    outerContours(m).filter((contour) => contourArea(contour) > smallest).reduce((sum, k) => sum + contourLength(k), 0);
  return perimeter(closed) / Math.max(1, perimeter(smooth));
}

/** which way the hair runs, cell by cell, on both; the angle between them where both have a clear direction */
async function flow(c: Comparison, frame: AppearanceFrame, masks: HairMasks): Promise<void> {
  const box = windowBox(frame, cropBox(c, OVAL, 1.1));
  const tensorR = structureTensor(frame.labR.channel(0));
  const tensorO = structureTensor(frame.labU.channel(0));
  const cell = Math.trunc(0.12 * frame.unit);
  const refDrawn = new Drawing(cropWindow(frame.ref4, box));
  const ourDrawn = new Drawing(cropWindow(frame.ours4, box));
  const angles: number[] = [];
  const cellsR = new Map<string, number>();
  const cellsO = new Map<string, number>();
  const left0 = Math.max(0, box[0]);
  const top0 = Math.max(0, box[1]);
  for (let r0 = top0; r0 < Math.min(box[3], frame.ref4.height) - cell; r0 += cell) {
    for (let c0 = left0; c0 < Math.min(box[2], frame.ref4.width) - cell; c0 += cell) {
      const ref = cellDirection(tensorR, masks.reference, r0, c0, cell);
      const ours = cellDirection(tensorO, masks.ours, r0, c0, cell);
      const key = `${Math.floor(r0 / cell)},${Math.floor(c0 / cell)}`;
      if (ref && ref[1] > 0.25) cellsR.set(key, ref[0]);
      if (ours && ours[1] > 0.25) cellsO.set(key, ours[0]);
      const centre: Point = [c0 + Math.floor(cell / 2) - left0, r0 + Math.floor(cell / 2) - top0];
      for (const [drawing, found] of [[refDrawn, ref], [ourDrawn, ours]] as const) {
        if (!found || found[1] <= 0.25) continue;
        const dx = Math.cos(found[0]) * cell * 0.45;
        const dy = Math.sin(found[0]) * cell * 0.45;
        const from: Point = [Math.trunc(centre[0] - dx), Math.trunc(centre[1] - dy)];
        const to: Point = [Math.trunc(centre[0] + dx), Math.trunc(centre[1] + dy)];
        drawing.line(from, to, [255, 255, 0], 2);
      }
      if (ref && ours && ref[1] > 0.25 && ours[1] > 0.25) {
        const apart = Math.abs(ref[0] - ours[0]) % Math.PI;
        angles.push(Math.min(apart, Math.PI - apart));
      }
    }
  }
  const refPicture = refDrawn.picture();
  const zoom = Math.max(1, Math.round(700 / refPicture.width));
  const big = (picture: Picture) => rescale(picture, zoom, 'cubic');
  await writePicture(joinPath(c.out, 'sheet-hairflow.png'), besideEachOther([
    labelled(big(refPicture), 'reference: strand direction'),
    labelled(big(ourDrawn.picture()), 'ours'),
  ]));
  const meanAngle = angles.length ? (mean(angles) * 180) / Math.PI : NaN;
  c.report.add(`hair flow: mean angle between the strands' directions ${py(meanAngle, '.0f')} deg over ` +
    `${angles.length} cells (0 alike, 45 unrelated)`);
  c.report.add(`hair curl (strand direction changing cell to cell, 0 straight .. 1 every way): ref ` +
    `${py(curl(cellsR), '.3f')}, ours ${py(curl(cellsO), '.3f')}`);
  c.report.add(`hair outline raggedness (its length against a smoothed one's): ref ` +
    `${py(ragged(masks.reference, frame.unit), '.2f')}, ours ${py(ragged(masks.ours, frame.unit), '.2f')}`);
}
