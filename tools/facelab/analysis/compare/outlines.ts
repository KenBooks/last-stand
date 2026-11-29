// Facelab's comparison: the outlines. The hair's (the reference's dark pixels outside the face's oval against our
// hair pass), the face's from the eyes down (the reference's oval of landmarks against our skin's own silhouette,
// the jaw where its depth jumps in front of the neck), the face's sides as the pictures show them (the skin and beard
// the hair leaves in view), and the brows (the dark band above each eye, found alike in both).

import { Drawing, labelled } from '../draw';
import { joinPath, writePicture } from '../files';
import { close, open, pieces } from '../filters';
import { left, py } from '../format';
import type { Point } from '../geometry';
import { Mask, polygonMask } from '../mask';
import { mean, median, polyfit, range } from '../numeric';
import { besideEachOther, Picture, toGrey, toHsv } from '../picture';
import {
  type Box, type Comparison, cropBox, eyeCentre, OVAL, SHEETS, toCrop, warpOurs, zoomFor, zoomReference,
} from './context';

/** A row's reach either way, in the reference's pixels: the left end and the right end. */
type Span = [number, number] | null;

/** where a mask's row is on, its first and last columns in eye distances from the crop's left */
function maskRowSpan(mask: Mask, row: number, zoom: number, iod: number): Span {
  const columns = mask.columnsOn(row);
  if (!columns.length) return null;
  return [columns[0] / zoom / iod, columns.at(-1)! / zoom / iod];
}

/** The hair's outline: its overlap with the reference's and its width row by row (sheet-hair.png). */
export async function hairOutline(c: Comparison): Promise<void> {
  const box = cropBox(c, OVAL, 1.1);
  const zoom = zoomFor(box);
  const [, y0] = box;
  const reference = zoomReference(c, box, zoom);
  const { width, height } = reference;
  const hsv = toHsv(reference);
  const oval = polygonMask(width, height, toCrop(OVAL.map((i) => c.LR[i]), box, zoom));
  // (below the chin it's the collar's fur, not hair)
  const limitRow = Math.trunc((c.LR[152][1] + 0.25 * c.iod - y0) * zoom);
  const inside = (i: number) => !oval.data[i] && Math.floor(i / width) < limitRow;
  const refHair = close(Mask.where(width, height, (i) => hsv.data[i * 3 + 2] < 95 && inside(i)), 9);
  const ourHairPass = warpOurs(c, c.hair, box, zoom, 'linear');
  const ourHair = close(Mask.where(width, height, (i) => ourHairPass.data[i] > 110 && inside(i)), 9);
  const both = refHair.and(ourHair).count();
  const union = refHair.or(ourHair).count();
  const view = new Picture(width, height, 3, true);
  for (let i = 0; i < width * height; i++) {
    const colour = refHair.data[i] && ourHair.data[i] ? [255, 255, 255]
      : refHair.data[i] ? [255, 0, 0] : ourHair.data[i] ? [0, 120, 255] : [0, 0, 0];
    view.data.set(colour, i * 3);
  }
  const drawn = new Drawing(view).polyline(toCrop(OVAL.map((i) => c.LR[i]), box, zoom), true, [0, 200, 0]);
  await writePicture(joinPath(c.out, 'sheet-hair.png'), besideEachOther([
    labelled(reference, 'reference'),
    labelled(warpOurs(c, c.ours, box, zoom), 'ours'),
    drawn.label('hair: ref only red, ours only blue, both white').picture(),
  ]));
  const share = (count: number) => py(count / Math.max(1, union), '.3f');
  const refOnly = share(refHair.without(ourHair).count());
  const oursOnly = share(ourHair.without(refHair).count());
  c.report.add('', `hair outline overlap (IoU) ${share(both)}   ref-only ${refOnly}   ours-only ${oursOnly}`);
  c.report.add('hair width by height (eye distances from the crop top: left..right, ref | ours):');
  const spanText = (span: Span) => (span ? `${py(span[0], '5.2f')}..${py(span[1], '5.2f')}` : '     --     ');
  for (let row = 0; row < height; row += Math.max(1, Math.floor(height / 12))) {
    const refSpan = maskRowSpan(refHair, row, zoom, c.iod);
    const ourSpan = maskRowSpan(ourHair, row, zoom, c.iod);
    c.report.add(`  ${py(row / zoom / c.iod, '5.2f')}   ${spanText(refSpan)} | ${spanText(ourSpan)}`);
  }
  c.json.hair_iou = both / Math.max(1, union);
}

/** where a row crosses the reference's oval of landmarks (its polygon): the leftmost and rightmost crossings */
function ovalSpan(c: Comparison, y: number): Span {
  const xs: number[] = [];
  const polygon = OVAL.map((i) => c.LR[i]);
  for (let i = 0; i < polygon.length; i++) {
    const [xa, ya] = polygon[i];
    const [xb, yb] = polygon[(i + 1) % polygon.length];
    if ((ya - y) * (yb - y) <= 0 && ya !== yb) xs.push(xa + ((y - ya) * (xb - xa)) / (yb - ya));
  }
  return xs.length >= 2 ? [Math.min(...xs), Math.max(...xs)] : null;
}

/** The face's outline's frame: its crop and our depth inside our skin, aligned onto it. */
interface OutlineFrame {
  box: Box;
  zoom: number;
  /** our depth where our skin is (0 elsewhere), whole numbers */
  depth: Picture;
  eyeY: number;
  middleX: number;
}

/** the face outline's crop and our depth within our skin */
function outlineFrame(c: Comparison): OutlineFrame {
  const box = cropBox(c, OVAL, 0.3);
  const zoom = zoomFor(box);
  const skin = warpOurs(c, c.faceMask, box, zoom, 'linear');
  const depth = warpOurs(c, c.depth, box, zoom, 'nearest');
  for (let i = 0; i < depth.data.length; i++) if (!(skin.data[i] > 110)) depth.data[i] = 0;
  const eyeY = (eyeCentre(c.LR, 'r')[1] + eyeCentre(c.LR, 'l')[1]) / 2;
  const middleX = (eyeCentre(c.LR, 'r')[0] + eyeCentre(c.LR, 'l')[0]) / 2;
  return { box, zoom, depth, eyeY, middleX };
}

/**
 * Our face's edge on a row (in the reference's pixels), out from the middle each way: where its skin ends, or where
 * its depth jumps back (the jaw standing in front of the neck: the outline a photo shows).
 */
function depthSpan(frame: OutlineFrame, depth: Picture, y: number): Span {
  const [x0, y0] = frame.box;
  const row = Math.trunc((y - y0) * frame.zoom);
  if (row < 0 || row >= depth.height) return null;
  const value = (column: number) => depth.data[row * depth.width + column];
  const middle = Math.trunc((frame.middleX - x0) * frame.zoom);
  const step = Math.max(1, frame.zoom);
  if (value(middle) === 0) return null;
  const on: number[] = [];
  for (let x = 0; x < depth.width; x++) if (value(x)) on.push(x);
  const edges: number[] = [];
  // (in from the outside: the first jump nearer is the jaw over the neck; none before the middle, the skin's own edge)
  for (const [sign, start] of [[-1, on[0]], [1, on.at(-1)!]]) {
    let column = start;
    let found = start;
    while ((column - middle) * sign > step) {
      const next = column - sign * step;
      if (value(next) - value(column) >= 4) {
        found = next;
        break;
      }
      column = next;
    }
    edges.push(x0 + found / frame.zoom);
  }
  return [edges[0], edges[1]];
}

/** The face's outline from the eye line down, row by row, and its sheet (sheet-outline.png). */
export async function faceOutline(c: Comparison): Promise<OutlineFrame> {
  const frame = outlineFrame(c);
  const { box, zoom, eyeY, middleX } = frame;
  c.report.add('', 'face outline from the eye line down (eye distances below it): half-width left | right of the ' +
    'middle, ref vs ours');
  const chinRef = (c.LR[152][1] - eyeY) / c.iod;
  const half = (span: Span) =>
    span ? `${py((middleX - span[0]) / c.iod, '5.2f')} | ${py((span[1] - middleX) / c.iod, '5.2f')}` : '    --      ';
  // (each row's half-widths in report.json too: the canary reads ours there)
  const halves = (span: Span) => (span ? [(middleX - span[0]) / c.iod, (span[1] - middleX) / c.iod] : null);
  const rows: Array<{ below: number; ref: number[] | null; ours: number[] | null }> = [];
  for (const k of range(0, chinRef + 0.01, 0.2)) {
    const y = eyeY + k * c.iod;
    const [refSpan, ourSpan] = [ovalSpan(c, y), depthSpan(frame, frame.depth, y)];
    rows.push({ below: k, ref: halves(refSpan), ours: halves(ourSpan) });
    c.report.add(`  ${py(k, '4.1f')}   ref ${half(refSpan)}   ours ${half(ourSpan)}`);
  }
  c.json.outline = rows;
  const chinOurs = (c.LOa[152][1] - eyeY) / c.iod;
  c.report.add(`  chin below the eye line: ref ${py(chinRef, '.2f')}, ours ${py(chinOurs, '.2f')}`);
  // (ours as the points found row by row, from the eye line to the chin)
  const edgePoints: Point[] = [];
  for (const y of range(eyeY, c.LOa[152][1], (1 / zoom) * 3)) {
    const span = depthSpan(frame, frame.depth, y);
    if (span) edgePoints.push([span[0], y], [span[1], y]);
  }
  const toCropPixel = ([x, y]: Point): Point => [Math.trunc((x - box[0]) * zoom), Math.trunc((y - box[1]) * zoom)];
  const inCrop = edgePoints.map(toCropPixel);
  const ovalPoints = toCrop(OVAL.map((i) => c.LR[i]), box, zoom);
  const overlay = new Drawing(zoomReference(c, box, zoom)).polyline(ovalPoints, true, [0, 220, 0], 2);
  for (const p of inCrop) overlay.dot(p, 2, [255, 0, 0]);
  overlay.dot(toCrop(c.LOa, box, zoom)[152], 6, [255, 0, 0]);
  overlay.dot(ovalPoints[OVAL.indexOf(152)], 6, [0, 220, 0]);
  const ours = new Drawing(warpOurs(c, c.ours, box, zoom));
  for (const p of inCrop) ours.dot(p, 2, [255, 0, 0]);
  await writePicture(joinPath(c.out, 'sheet-outline.png'), besideEachOther([
    overlay.label('face outline: ref green, ours red').picture(),
    ours.label('ours').picture(),
  ]));
  return frame;
}

/** A side's width row by row: the height (eye distances below the eye line) and the half-widths right and left. */
type SideRow = [number, number, number];

/**
 * each side from the temple to the jaw's angle: a line fitted to it, its slope (degrees in from upright, going
 * down) and how far it bows out of that line (eye-distance hundredths, the most and the mean)
 */
function straightness(rows: SideRow[], low = -0.4, high = 1.1): Array<[number, number, number] | null> {
  const within = rows.filter(([k]) => k >= low - 1e-6 && k <= high + 1e-6);
  return [1, 2].map((column) => {
    if (within.length < 5) return null;
    const [slope, intercept] = polyfit(within.map((row) => row[0]), within.map((row) => row[column]), 1);
    const off = within.map((row) => row[column] - (intercept + slope * row[0]));
    return [Math.atan(-slope) * (180 / Math.PI), Math.max(...off) * 100, mean(off.map(Math.abs)) * 100];
  });
}

/** the reference's skin in view: its warm, light region round the cheeks, as one connected piece */
function referenceSkinInView(c: Comparison, reference: Picture, box: Box, zoom: number): Mask {
  const hsv = toHsv(reference);
  const { width, height } = reference;
  const skin = open(Mask.where(width, height, (i) => {
    const hue = hsv.data[i * 3];
    return (hue < 25 || hue > 165) && hsv.data[i * 3 + 1] > 50 && hsv.data[i * 3 + 2] > 105;
  }), 5);
  const found = pieces(skin);
  const seeds = toCrop([50, 280, 205, 425, 101, 330].map((i) => c.LR[i]), box, zoom)
    .filter(([x, y]) => y >= 0 && y < height && x >= 0 && x < width)
    .map(([x, y]) => found.labels[y * width + x])
    .filter((label) => label);
  if (!seeds.length) return new Mask(width, height);
  const counts = new Map<number, number>();
  for (const label of seeds) counts.set(label, (counts.get(label) ?? 0) + 1);
  // (the most common, the first of them on a tie, as max(set, key=count))
  const best = [...counts].sort((a, b) => b[1] - a[1])[0][0];
  return Mask.where(width, height, (i) => found.labels[i] === best);
}

/**
 * The face's sides as the pictures show them: the skin and beard the hair leaves in view, found alike on both. A face
 * whose sides run straight down from the temples to the jaw's angles reads square and lean; one widest at the
 * cheekbones, curving in above and below, reads round and swollen (sheet-sides.png).
 */
export async function faceSides(c: Comparison, frame: OutlineFrame): Promise<void> {
  const { box, zoom, eyeY, middleX } = frame;
  const [x0, y0] = box;
  const reference = zoomReference(c, box, zoom);
  const refSkin = referenceSkinInView(c, reference, box, zoom);
  const ourHair = warpOurs(c, c.hair, box, zoom, 'linear');
  const visibleDepth = frame.depth.clone();
  for (let i = 0; i < visibleDepth.data.length; i++) if (ourHair.data[i] > 60) visibleDepth.data[i] = 0;
  const visibleSpan = (y: number, who: 'ref' | 'ours'): Span => {
    const row = Math.trunc((y - y0) * zoom);
    if (who === 'ours') {
      if (row < 0 || row >= visibleDepth.height) return null;
      const line = visibleDepth.data.subarray(row * visibleDepth.width, (row + 1) * visibleDepth.width);
      return line.some((v) => v) ? depthSpan(frame, visibleDepth, y) : null;
    }
    const columns = refSkin.columnsOn(row);
    return columns.length ? [x0 + columns[0] / zoom, x0 + columns.at(-1)! / zoom] : null;
  };
  c.report.add('', "the face's sides as the pictures show them (skin and beard in view; eye distances from the " +
    'middle, rows below the eye line)');
  const heights = range(-0.5, 1.95, 0.1);
  const sides: Record<'ref' | 'ours', SideRow[]> = { ref: [], ours: [] };
  for (const who of ['ref', 'ours'] as const) {
    for (const k of heights) {
      const span = visibleSpan(eyeY + k * c.iod, who);
      if (span) sides[who].push([k, (middleX - span[0]) / c.iod, (span[1] - middleX) / c.iod]);
    }
  }
  const rowAt = (who: 'ref' | 'ours', k: number) => sides[who].find(([kk]) => Math.abs(kk - k) < 1e-6);
  const rowText = (who: 'ref' | 'ours', k: number) => {
    const row = rowAt(who, k);
    return row ? `${py(row[1], '5.2f')} | ${py(row[2], '5.2f')}` : '     --     ';
  };
  for (const k of heights) c.report.add(`  ${py(k, '+4.1f')}   ref ${rowText('ref', k)}   ours ${rowText('ours', k)}`);
  const lineText = (fit: [number, number, number] | null) =>
    fit ? `slope ${py(fit[0], '+5.1f')} deg, bows out ${py(fit[1], '4.1f')} (mean off ${py(fit[2], '3.1f')})` : '--';
  for (const who of ['ref', 'ours'] as const) {
    const [right, leftSide] = straightness(sides[who]);
    c.report.add(`  ${left(who, 4)} sides temple to jaw angle (-0.4..1.1): his right ${lineText(right)}; ` +
      `his left ${lineText(leftSide)}`);
  }
  const widthAt = (who: 'ref' | 'ours', k: number) => {
    const row = rowAt(who, k);
    return row ? row[1] + row[2] : NaN;
  };
  for (const who of ['ref', 'ours'] as const) {
    const at = (k: number) => py(widthAt(who, k), '.2f');
    c.report.add(`  ${left(who, 4)} full width at the temples (-0.4) ${at(-0.4)}, cheekbones (+0.3) ${at(0.3)}, ` +
      `mouth (+1.0) ${at(1.0)}, jaw (+1.3) ${at(1.3)}, chin (+1.6) ${at(1.6)}; ` +
      `jaw over temples ${py(widthAt(who, 1.0) / widthAt(who, -0.4), '.2f')}`);
  }
  const marked = new Drawing(reference);
  for (const [who, colour] of [['ref', [0, 220, 0]], ['ours', [255, 0, 0]]] as const) {
    for (const [k, a, b] of sides[who]) {
      const y = Math.trunc((eyeY + k * c.iod - y0) * zoom);
      for (const x of [middleX - a * c.iod, middleX + b * c.iod]) {
        marked.dot([Math.trunc((x - x0) * zoom), y], 4, [...colour]);
      }
    }
  }
  const tinted = warpOurs(c, c.ours, box, zoom);
  for (let i = 0; i < visibleDepth.data.length; i++) {
    if (!(visibleDepth.data[i] > 0)) continue;
    for (let ch = 0; ch < 3; ch++) {
      tinted.data[i * 3 + ch] = Math.trunc(tinted.data[i * 3 + ch] * 0.6 + (ch === 0 ? 100 : 0));
    }
  }
  await writePicture(joinPath(c.out, 'sheet-sides.png'), besideEachOther([
    marked.label("face's sides in view: ref green, ours red").picture(),
    labelled(tinted, 'ours, its face in view tinted'),
  ]));
}

/** A brow's band: its middle's height above the eye centre, its thickness, its inner and outer ends' heights. */
interface BrowBand {
  height: number;
  thick: number;
  inner: number;
  outer: number;
}

/** the dark band between an eye's corners (a little past each), from just over the eye to well above it */
function browBand(c: Comparison, picture: Picture, box: Box, zoom: number, side: 'r' | 'l'): BrowBand | null {
  const [x0, y0] = box;
  const [outerCorner, innerCorner] = side === 'r' ? [c.LR[33], c.LR[133]] : [c.LR[263], c.LR[362]];
  const xa = Math.min(outerCorner[0], innerCorner[0]) - 0.12 * c.iod;
  const xb = Math.max(outerCorner[0], innerCorner[0]) + 0.12 * c.iod;
  const centre = eyeCentre(c.LR, side);
  const ya = centre[1] - 0.65 * c.iod;
  const yb = centre[1] - 0.1 * c.iod;
  const grey = toGrey(picture);
  const ca = Math.trunc((xa - x0) * zoom);
  const cb = Math.min(grey.width, Math.trunc((xb - x0) * zoom));
  const ra = Math.max(0, Math.trunc((ya - y0) * zoom));
  const rb = Math.min(grey.height, Math.trunc((yb - y0) * zoom));
  const region: number[] = [];
  for (let r = ra; r < rb; r++) for (let col = ca; col < cb; col++) region.push(grey.at(col, r));
  const threshold = median(region) * 0.78;
  const tops: number[] = [];
  const bottoms: number[] = [];
  for (let col = ca; col < cb; col++) {
    const dark: number[] = [];
    for (let r = ra; r < rb; r++) if (grey.at(col, r) < threshold) dark.push(r - ra);
    if (dark.length < 2) continue;
    const run = longestRun(dark);
    tops.push(run[0]);
    bottoms.push(run.at(-1)!);
  }
  if (!tops.length) return null;
  const toY = (row: number) => (ra + row) / zoom + y0;
  const count = tops.length;
  const k = Math.max(1, Math.floor(count / 6));
  // (the right brow's inner end is on the picture's right)
  const first = [0, k];
  const last = [count - k, count];
  const [inner, outer] = side === 'r' ? [last, first] : [first, last];
  const heightOver = ([from, to]: number[]) =>
    (centre[1] - mean(range(from, to).map((i) => toY((tops[i] + bottoms[i]) / 2)))) / c.iod;
  return {
    height: heightOver([0, count]),
    thick: mean(tops.map((top, i) => bottoms[i] - top)) / zoom / c.iod,
    inner: heightOver(inner),
    outer: heightOver(outer),
  };
}

/** the longest run of rows no more than 2 apart (the first of the longest) */
function longestRun(rows: number[]): number[] {
  let best: number[] = [];
  let current: number[] = [rows[0]];
  for (let i = 1; i <= rows.length; i++) {
    if (i < rows.length && rows[i] - rows[i - 1] <= 2) {
      current.push(rows[i]);
      continue;
    }
    if (current.length > best.length) best = current;
    if (i < rows.length) current = [rows[i]];
  }
  return best;
}

/** The brows, found the same way in both: the dark band above each eye, column by column. */
export function brows(c: Comparison): void {
  const box = cropBox(c, SHEETS.eyes[0], SHEETS.eyes[1]);
  const zoom = zoomFor(box);
  const reference = zoomReference(c, box, zoom);
  const ours = warpOurs(c, c.ours, box, zoom);
  c.report.add('', 'brows (the dark band above each eye; eye distances): its middle above the eye centre, thickness, ' +
    'inner and outer end heights');
  const bandText = (band: BrowBand | null) => (band
    ? `h ${py(band.height, '.3f')} thick ${py(band.thick, '.3f')} inner ${py(band.inner, '.3f')} ` +
      `outer ${py(band.outer, '.3f')}`
    : 'not found');
  for (const side of ['r', 'l'] as const) {
    c.report.add(`  ${side === 'r' ? 'right' : 'left '}  ref  ${bandText(browBand(c, reference, box, zoom, side))}`);
    c.report.add(`         ours ${bandText(browBand(c, ours, box, zoom, side))}`);
  }
}
