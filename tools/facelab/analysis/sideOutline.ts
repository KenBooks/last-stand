// Facelab's head outline from the side (outline.py until #975): ours against a reference's true profile, with no
// landmarks. turn.ts lays the side out from the near eye, which MediaPipe places badly on a strict profile; the
// skull's own shape (how long and how high it is, how the forehead runs into it, where the back of the head and the
// jaw's underside are) needs the whole outline instead. Both heads are cut out against their backgrounds, faced to
// the picture's left, scaled to one head length (the row through the back of the skull's furthest point, from the
// brow to it: no feature of the face moves it; scaled by the crown to the nose's tip, a longer nose shrank the whole
// head) and laid over each other at the crown's height and that furthest point. Then, at each height (a share of the
// length below the crown), how far forward and back of that point each reaches, in the same share. Writes
// sheet-outline-side.png (the reference red, ours cyan, grey where both) and, given our clay picture from the same
// camera, sheet-side-clay.png; adds to report.txt.

import { Drawing } from './draw';
import { appendText, joinPath, needPicture, readPicture, writePicture } from './files';
import { largestPiece, open } from './filters';
import { py, Report } from './format';
import type { Affine } from './geometry';
import { Mask } from './mask';
import { median } from './numeric';
import { besideEachOther, flipLeftRight, Picture, toGrey } from './picture';
import { REPLICATE, warpAffine } from './resample';

/** the sheet's side, px */
const SIZE = 1000;
/** the head's length on the sheet, px */
const LENGTH = 560;
/** where the back of the skull's furthest point (x) and the crown (y) land on the sheet */
const BACK_AT = [800, 100];
/** the heights compared, shares of the head's length below the crown */
const ROWS = [0.05, 0.15, 0.25, 0.35, 0.45, 0.55, 0.65, 0.75, 0.85, 0.95, 1.05];

/** What the side outline is given. */
export interface SideOutlineOptions {
  /** the reference's side view */
  reference: string;
  /** our side silhouette, white on black */
  ours: string;
  out: string;
  /** our clay side view, from the same camera */
  clay?: string;
}

/**
 * the reference's head and neck against its plain background: warmer (redder over blue) than the background,
 * sampled along its top rows (by brightness alone, the clay in shade came out as background: Codex's clay views)
 */
function referenceMask(picture: Picture): Mask {
  const warmth = (i: number) => picture.data[i * 3] - picture.data[i * 3 + 2];
  const top: number[] = [];
  for (let i = 0; i < picture.width * 8; i++) top.push(warmth(i));
  const background = median(top);
  return largestPiece(open(Mask.where(picture.width, picture.height, (i) => warmth(i) > background + 10), 5));
}

/** the first row with anything on it */
function firstRow(mask: Mask): number {
  for (let y = 0; y < mask.height; y++) if (mask.columnsOn(y).length) return y;
  throw new Error('outline: an empty mask');
}

/**
 * the nose's tip: the furthest-forward (leftmost) point of the outline between 0.45 and 1.0 of the head's length below
 * the crown (the length its upper half's widest row; a head's crown to its nose's tip is about 0.75 of it)
 */
function noseTip(mask: Mask, crown: number): [number, number] {
  let length = 0;
  const halfway = crown + Math.floor((mask.height - crown) / 2);
  for (let y = crown; y < halfway; y++) length = Math.max(length, mask.columnsOn(y).length);
  let best: [number, number] | null = null;
  for (let y = crown + Math.trunc(0.45 * length); y < Math.min(mask.height, crown + Math.trunc(length)); y++) {
    const columns = mask.columnsOn(y);
    if (columns.length && (!best || columns[0] < best[0])) best = [columns[0], y];
  }
  if (!best) throw new Error('outline: no nose found');
  return best;
}

/**
 * the map onto the sheet: the head's length LENGTH long (the row through the back's furthest point, above the nose's
 * tip, which only bounds the search), that point and the crown at BACK_AT
 */
function layout(mask: Mask): Affine {
  const crown = firstRow(mask);
  const tip = noseTip(mask, crown);
  let back: [number, number] = [-1, -1];
  for (let y = crown; y < tip[1]; y++) {
    const columns = mask.columnsOn(y);
    if (!columns.length) continue;
    const x = columns.at(-1)!;
    if (x > back[0] || (x === back[0] && y > back[1])) back = [x, y];
  }
  const length = back[0] - mask.columnsOn(back[1])[0];
  const k = LENGTH / length;
  return [k, 0, BACK_AT[0] - back[0] * k, 0, k, BACK_AT[1] - crown * k];
}

/** a mask laid onto the sheet */
function laidOut(mask: Mask, map: Affine): Mask {
  return Mask.above(warpAffine(mask.toPicture(255), map, SIZE, SIZE, 'linear'), 127);
}

/** the sheet's row a share of the head's length below the crown */
const rowAt = (share: number) => Math.trunc(BACK_AT[1] + share * LENGTH);

/** how far forward and back (shares of the head's length, from the back's furthest point) the outline reaches */
function reach(mask: Mask, share: number): [number, number] | null {
  const columns = mask.columnsOn(rowAt(share));
  if (!columns.length) return null;
  return [(BACK_AT[0] - columns[0]) / LENGTH, (BACK_AT[0] - columns.at(-1)!) / LENGTH];
}

/** The side outline compared: its report lines (added to report.txt) and its sheets. */
export async function sideOutline(options: SideOutlineOptions): Promise<string> {
  let reference = await needPicture(options.reference, 'outline');
  let refMask = referenceMask(reference);
  // (faced to the picture's left like ours: the side whose outline reaches further from the head's middle is the face)
  const columnsOn = (mask: Mask, rows: number) => {
    const on: number[] = [];
    for (let x = 0; x < mask.width; x++) {
      for (let y = 0; y < rows; y++) {
        if (mask.data[y * mask.width + x]) {
          on.push(x);
          break;
        }
      }
    }
    return on;
  };
  const all = columnsOn(refMask, refMask.height);
  const middle = (all[0] + all.at(-1)!) / 2;
  const upper = columnsOn(refMask, Math.floor(refMask.height / 2));
  if (upper.at(-1)! - middle > middle - upper[0]) {
    refMask = Mask.above(flipLeftRight(refMask.toPicture()), 0);
    reference = flipLeftRight(reference);
  }
  const ourMask = largestPiece(Mask.above(toGrey(await needPicture(options.ours, 'outline')), 128));
  const mapR = layout(refMask);
  const mapO = layout(ourMask);
  const R = laidOut(refMask, mapR);
  const O = laidOut(ourMask, mapO);
  if (options.clay) {
    const clay = await readPicture(options.clay);
    if (!clay) throw new Error(`outline: no ${options.clay}`);
    await writePicture(joinPath(options.out, 'sheet-side-clay.png'), besideEachOther([
      warpAffine(reference, mapR, SIZE, SIZE, 'area', REPLICATE),
      warpAffine(clay, mapO, SIZE, SIZE, 'area', REPLICATE),
    ]));
  }
  const sheet = Picture.filled(SIZE, SIZE, [70, 70, 70]);
  for (let i = 0; i < SIZE * SIZE; i++) {
    if (R.data[i] && O.data[i]) sheet.data.set([170, 170, 170], i * 3);
    else if (R.data[i]) sheet.data.set([200, 60, 60], i * 3);
    else if (O.data[i]) sheet.data.set([60, 200, 200], i * 3);
  }
  const drawn = new Drawing(sheet);
  for (const share of ROWS) drawn.line([0, rowAt(share)], [12, rowAt(share)], [255, 255, 255]);
  drawn.text('side outline: reference red, ours cyan, both grey', 8, 22, [255, 255, 255]);
  await writePicture(joinPath(options.out, 'sheet-outline-side.png'), drawn.picture());
  const report = new Report();
  report.add('', 'the side outline (no landmarks; scaled to one head length, laid over at the crown and ' +
    'the back), by');
  report.add("height as a share of the length below the crown: how far forward and back of the back's furthest " +
    'point each reaches');
  report.add('   height   reference fwd/back   ours fwd/back   ours minus the reference');
  for (const share of ROWS) {
    const [a, b] = [reach(R, share), reach(O, share)];
    if (!a || !b) {
      report.add(`   ${py(share, '5.2f')}    (outside one of them)`);
      continue;
    }
    report.add(`   ${py(share, '5.2f')}    ${py(a[0], '+.3f')} ${py(a[1], '+.3f')}       ${py(b[0], '+.3f')} ` +
      `${py(b[1], '+.3f')}    ${py(b[0] - a[0], '+.3f')} ${py(b[1] - a[1], '+.3f')}`);
  }
  const areaR = R.count();
  const areaO = O.count();
  report.add(`   overlap (IoU) ${py(R.and(O).count() / R.or(O).count(), '.3f')}; area ours / the reference ` +
    `${py(areaO / areaR, '.3f')}`);
  const text = report.text();
  await appendText(joinPath(options.out, 'report.txt'), text + '\n');
  return text;
}
