// Facelab's comparison: what every part of it reads. The reference and our render with MediaPipe's landmarks on both,
// ours aligned onto the reference by the eye corners alone (a similarity: scale, turn, shift), so whatever else is off
// shows as a proportion error; where the detector misreads ours (the chin under a beard) the model's own point is
// used (points.json, projected by the renderer). Crops of both zoomed to one scale, for the sheets.

import { COMPARE_SEARCH, findLandmarks, type Landmark } from '../detector';
import { joinPath, needPicture, readJson } from '../files';
import { Report } from '../format';
import { type Affine, apply, distance, fitSimilarity, intoCrop, type Point } from '../geometry';
import { crop, Picture, toGrey } from '../picture';
import { constant, resize, type Sampling, warpAffine } from '../resample';

/** The face's outline in MediaPipe's mesh, round from the forehead's top. */
export const OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152,
  148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109];

/** The features' landmarks. */
export const GROUPS: Record<string, number[]> = {
  brows: [46, 53, 52, 65, 55, 70, 63, 105, 66, 107, 276, 283, 282, 295, 285, 300, 293, 334, 296, 336],
  eyes: [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246, 263, 249, 390, 373, 374, 380,
    381, 382, 362, 398, 384, 385, 386, 387, 388, 466],
  nose: [168, 6, 197, 195, 5, 4, 1, 2, 98, 327, 64, 294, 129, 358, 48, 278, 102, 331],
  mouth: [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185, 13, 14],
  jaw: [234, 93, 132, 58, 172, 136, 150, 149, 176, 148, 152, 377, 400, 378, 379, 365, 397, 288, 361, 323, 454],
};

/** The zoomed crops: the landmarks each frames and its margin (shares of the distance between the eyes). */
export const SHEETS: Record<string, [number[], number]> = {
  eyes: [[...GROUPS.brows, ...GROUPS.eyes], 0.18],
  nose: [[...GROUPS.nose, 133, 362], 0.15],
  mouth: [[...GROUPS.mouth, 152, 2], 0.2],
  face: [OVAL, 0.12],
  head: [OVAL, 1.1],
};

/** The model's own points as the renderer projects them (points.json). */
export interface ModelPoints {
  chin: Point;
  pupilR: Point;
  pupilL: Point;
  /** the hand-placed points' counterparts on the model (landmarks.ts) */
  lm: Record<string, Point>;
}

/** A crop of the reference: its columns x0..x1 and rows y0..y1, in its pixels. */
export type Box = [number, number, number, number];

/** Everything the comparison's parts read, and the report they add to. */
export interface Comparison {
  out: string;
  tag: string;
  reference: Picture;
  ours: Picture;
  /** our hair alone, white over black (grey) */
  hair: Picture;
  /** our face's skin alone (grey) */
  faceMask: Picture;
  /** our face's depth, white near (grey) */
  depth: Picture;
  /** the reference's landmarks with MediaPipe's depth */
  reference3: Landmark[];
  /** ours, likewise (the detector's, as it found them) */
  ours3: Landmark[];
  /** the reference's landmarks */
  LR: Point[];
  /** ours (the chin the model's own) */
  LO: Point[];
  /** ours aligned onto the reference */
  LOa: Point[];
  /** ours onto the reference: the eye corners' similarity */
  map: Affine;
  /** the reference's eye centres apart, px */
  iod: number;
  points: ModelPoints;
  /** the detector on ours against the model's own points (px) */
  sanity: Record<string, number>;
  report: Report;
  /** the report's numbers, for report.json */
  json: Record<string, unknown>;
}

/** An eye's centre: the iris's landmark, his right (`r`) or left (`l`). */
export function eyeCentre(L: Point[], side: 'r' | 'l'): Point {
  return side === 'r' ? L[468] : L[473];
}

/** the landmarks of a picture that must have a face */
async function landmarksOf(picture: Picture, what: string): Promise<Landmark[]> {
  const found = await findLandmarks(picture, COMPARE_SEARCH);
  if (!found) throw new Error(`no face found in ${what}`);
  return found;
}

/** The comparison's inputs read and its landmarks found and aligned. */
export async function loadComparison(referencePath: string, out: string, tag: string): Promise<Comparison> {
  const reference = await needPicture(referencePath, 'compare');
  const ours = await needPicture(joinPath(out, 'ours.png'), 'compare');
  const hair = toGrey(await needPicture(joinPath(out, 'ours-hair.png'), 'compare'));
  const faceMask = toGrey(await needPicture(joinPath(out, 'ours-face.png'), 'compare'));
  const depth = toGrey(await needPicture(joinPath(out, 'ours-depth.png'), 'compare'));
  const reference3 = await landmarksOf(reference, 'the reference');
  const ours3 = await landmarksOf(ours, 'ours');
  const LR = reference3.map(([x, y]) => [x, y] as Point);
  const LO = ours3.map(([x, y]) => [x, y] as Point);
  const points = await readJson<ModelPoints>(joinPath(out, 'points.json'));
  if (!points) throw new Error(`compare: no ${out}/points.json`);
  const sanity = {
    chin: distance(LO[152], points.chin),
    pupilR: distance(LO[468], points.pupilR),
    pupilL: distance(LO[473], points.pupilL),
  };
  LO[152] = points.chin;
  const corners = [33, 133, 362, 263];
  const map = fitSimilarity(corners.map((i) => LO[i]), corners.map((i) => LR[i]));
  const LOa = LO.map((p) => apply(map, p));
  const iod = distance(eyeCentre(LR, 'r'), eyeCentre(LR, 'l'));
  return {
    out, tag, reference, ours, hair, faceMask, depth, reference3, ours3, LR, LO, LOa, map, iod, points, sanity,
    report: new Report(), json: {},
  };
}

/** The box round some of the reference's landmarks, `margin` eye distances wider each way (truncated as int()). */
export function cropBox(c: Comparison, indices: number[], margin: number): Box {
  const xs = indices.map((i) => c.LR[i][0]);
  const ys = indices.map((i) => c.LR[i][1]);
  return [
    Math.trunc(Math.min(...xs) - margin * c.iod),
    Math.trunc(Math.min(...ys) - margin * c.iod),
    Math.trunc(Math.max(...xs) + margin * c.iod),
    Math.trunc(Math.max(...ys) + margin * c.iod),
  ];
}

/** The zoom that makes a box about `across` px wide (at least 2). */
export function zoomFor(box: Box, across = 800): number {
  return Math.max(2, Math.round(across / (box[2] - box[0])));
}

/** One of our pictures aligned onto the reference, over a box of it at `zoom` (grey 140 outside). */
export function warpOurs(
  c: Comparison, picture: Picture, box: Box, zoom: number, sampling: Sampling = 'area',
): Picture {
  const [x0, y0, x1, y1] = box;
  const map = intoCrop(c.map, x0, y0, zoom);
  return warpAffine(picture, map, (x1 - x0) * zoom, (y1 - y0) * zoom, sampling, constant([140, 140, 140]));
}

/** A box of the reference zoomed (bicubic; a box past its edge is stretched from what's inside, as the Python's). */
export function zoomReference(c: Comparison, box: Box, zoom: number): Picture {
  const [x0, y0, x1, y1] = box;
  const part = crop(c.reference, Math.max(0, x0), Math.max(0, y0), x1, y1);
  return resize(part, (x1 - x0) * zoom, (y1 - y0) * zoom, 'cubic');
}

/** Points in a zoomed crop's pixels (truncated as astype(int)). */
export function toCrop(points: Point[], box: Box, zoom: number): Point[] {
  return points.map(([x, y]) => [Math.trunc((x - box[0]) * zoom), Math.trunc((y - box[1]) * zoom)] as Point);
}
