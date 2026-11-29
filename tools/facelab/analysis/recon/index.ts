// Facelab's 3D rebuild (recon.py until #975): the reference's face rebuilt in 3D with a statistical model of real
// faces (the Basel Face Model, bfm.ts), so our head can be compared with it everywhere on its surface (dense)
// instead of at a few points and outlines. 3DDFA_V2's network gives each view a start (regressor.ts); the views are
// then fitted together, one shape and a pose per view, to their landmarks (MediaPipe's), the side view's profile and
// the hand-placed jaw outline (multiview.ts): how a front and a side photo are combined. Each view's turn is fitted
// too: a turnaround's "side" panel can be far from a profile (one reference's is turned about 68 degrees, and held at
// 90 the fit strained to a face 16% too big). The result is the neutral shape in mm.
// Writes into its folder recon-mesh.f32 (the mesh's vertices in mm, x to his left, y up, z forwards; its triangles and
// landmarks are the face model's), recon.json (each view's turn, the scale, the shape's coefficients in sd, its
// report lines) and recon-views.png (each picture with the fitted mesh over it and its landmarks, the detector's green
// and the model's red; the rebuilt head in clay from each side).

import { findLandmarks, TURN_SEARCH } from '../detector';
import { labelled } from '../draw';
import { appendText, joinPath, readJson, writeBytes, writePicture } from '../files';
import { open } from '../filters';
import { left, py, Report } from '../format';
import type { Point } from '../geometry';
import { Drawing } from '../draw';
import { Mask } from '../mask';
import { mean, median } from '../numeric';
import { aboveEachOther, besideEachOther, blend, padRight, type Picture, toHsv } from '../picture';
import { resize } from '../resample';
import { readView, type ViewName } from '../views';
import { type FaceModel, faceModel, faceShape, spreads } from './bfm';
import { fitViews, type FittedView, type OutlineTarget, type ViewTargets } from './multiview';
import { Regressor } from './regressor';
import { renderClay } from './render';

/** the models' folder (the network's file) */
let modelsFolder = '';

/** Where the network is, as the face model is. */
export function useReconModels(folder: string): void {
  modelsFolder = folder;
}

/**
 * The 68-point scheme's points (the BFM's landmarks) and MediaPipe's for the same spots: brows, nose, eyes, lips,
 * chin. The jaw's outline (0-16) is left out: on a turned face it's where the outline happens to fall.
 */
const MP68: Record<number, number> = {
  17: 70, 18: 63, 19: 105, 20: 66, 21: 107, 22: 336, 23: 296, 24: 334, 25: 293, 26: 300,
  27: 168, 28: 6, 29: 197, 30: 1, 31: 98, 33: 2, 35: 327,
  36: 33, 37: 160, 38: 158, 39: 133, 40: 153, 41: 144, 42: 362, 43: 385, 44: 387, 45: 263, 46: 373, 47: 380,
  48: 61, 51: 0, 54: 291, 57: 17, 62: 13, 66: 14, 8: 152,
};
/** his right side's points (the picture's left in a front view), hidden or unreliable once he turns his left to us */
const RIGHT = new Set([17, 18, 19, 20, 21, 31, 36, 37, 38, 39, 40, 41, 48]);
const STARTING_YAW: Record<string, number> = { front: 0, '34': -30, side: -90 };

/** A view to rebuild from: its picture, and a box round the face where the detector finds none. */
export interface ReconView {
  path: string;
  box?: number[] | null;
}

/** What the rebuild is given. */
export interface ReconOptions {
  /** the folder it writes into (<prefix>recon) */
  folder: string;
  views: Record<string, ReconView>;
  /** the hand-placed points (their front view's jaw outline joins the fit) */
  points: string | null;
  /** each view's scale free (by default a turnaround's views share one) */
  freeScale: boolean;
}

/**
 * a side view's profile (the face looking to the picture's left): per row from `top` to `bottom`, the first column of
 * the head against the grey background (warm skin, hair and beard; above the eyes only skin, far lighter than hair)
 */
function profileRows(picture: Picture, top: number, bottom: number, eyeY: number, step = 4): Array<[number, number]> {
  const hsv = toHsv(picture);
  const background = [0, 1, 2].map((ch) => {
    const values: number[] = [];
    for (let y = 0; y < picture.height; y++) for (let x = 0; x < 12; x++) values.push(picture.at(x, y, ch));
    return median(values);
  });
  const { width, height } = picture;
  const mask = open(Mask.where(width, height, (i) => {
    const away = Math.hypot(picture.data[i * 3] - background[0], picture.data[i * 3 + 1] - background[1],
      picture.data[i * 3 + 2] - background[2]) > 28;
    const hue = hsv.data[i * 3];
    const skin = hsv.data[i * 3 + 2] > 125 || Math.floor(i / width) > eyeY;
    return away && (hue < 25 || hue > 165) && skin;
  }), 3);
  const out: Array<[number, number]> = [];
  for (let y = Math.trunc(top); y < Math.trunc(bottom); y += step) {
    const columns = mask.columnsOn(y);
    if (columns.length) out.push([y, columns[0]]);
  }
  return out;
}

/** A view read and its targets made: its picture, its landmarks (or the network's), what the fit is to match. */
interface PreparedView {
  targets: ViewTargets;
  picture: Picture;
  landmarks: Point[];
  networkShape: Float64Array;
}

/** one view read, its start from the network, and its targets */
async function prepareView(
  model: FaceModel, regressor: Regressor, name: string, view: ReconView, placed: Record<string, Point> | null,
): Promise<PreparedView> {
  const picture = await readView(view.path, name as ViewName);
  if (!picture) throw new Error(`recon: no ${view.path}`);
  const found = await findLandmarks(picture, TURN_SEARCH);
  let box = view.box ?? null;
  if (!box) {
    const hint = `give a box round it (${name}=${view.path}:x0,y0,x1,y1)`;
    if (!found) throw new Error(`recon: no face found in ${view.path}; ${hint}`);
    const xs = found.map((p) => p[0]);
    const ys = found.map((p) => p[1]);
    box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  }
  const start = await regressor.fit(picture, box);
  const side = name === 'side';
  // (no face found by the detector, as in a full profile: the network's own landmarks stand in for the rows the
  // profile is read between, and the profile alone is fitted, the view held square to the face)
  const network68 = regressor.project(start);
  let L: Point[];
  if (found) L = found.map(([x, y]) => [x, y] as Point);
  else {
    L = Array.from({ length: 478 }, () => [0, 0] as Point);
    const at = (k: number): Point => [network68[k * 3], network68[k * 3 + 1]];
    for (const [k, i] of Object.entries(MP68)) L[i] = at(+k);
    const meanOf = (from: number, to: number): Point => {
      const points = Array.from({ length: to - from }, (_, j) => at(from + j));
      return [mean(points.map((p) => p[0])), mean(points.map((p) => p[1]))];
    };
    L[473] = meanOf(42, 48);
    L[468] = meanOf(36, 42);
  }
  const landmarks = found
    ? Object.entries(MP68)
      .filter(([k]) => !(side && RIGHT.has(+k)))
      .filter(([k]) => !(side && +k === 8))
      .map(([k, i]) => ({ k: +k, at: L[i], weight: name === '34' && RIGHT.has(+k) ? 0.5 : 1 }))
    : [];
  const outline: OutlineTarget[] = [];
  if (side) {
    const top = Math.min(L[105][1], L[334][1]) - 25;
    const bottom = L[152][1] + 6;
    const under = L[2][1];
    for (const [row, x] of profileRows(picture, top, bottom, L[473][1])) {
      outline.push({ row, x, side: -1, weight: 1, allow: row > under ? 2 : 0 });
    }
  }
  if (name === 'front' && placed) {
    for (const k of ['go', 'jaw', 'chin']) {
      for (const [suffix, sign] of [['r', -1], ['l', 1]] as const) {
        const p = placed[`${k}_${suffix}`];
        if (p) outline.push({ row: p[1], x: p[0], side: sign, weight: 1, allow: 0 });
      }
    }
  }
  if (name === '34') {
    for (const [i, allow] of [[234, 0], [93, 0], [132, 2], [58, 2], [172, 2], [136, 2]]) {
      outline.push({ row: L[i][1], x: L[i][0], side: -1, weight: 0.7, allow });
    }
  }
  // (a turnaround's "side" needn't be a profile: its turn is fitted, unless no landmarks hold it)
  const yaw0 = STARTING_YAW[name] ?? 0;
  const targets: ViewTargets = {
    name, landmarks, outline, yaw0, noseTip: L[1],
    ...(name === 'front' || !found ? { yawPrior: [yaw0, 3] as [number, number] } : {}),
  };
  return { targets, picture, landmarks: L, networkShape: start.a };
}

/** a view's fitted pose's turn and tip, degrees */
function turnOf(view: FittedView): [number, number] {
  const R = view.R;
  return [(Math.atan2(R[2], R[8]) * 180) / Math.PI, (Math.asin(-R[5]) * 180) / Math.PI];
}

/** a mesh posed in a view: vertices in its pixels (x right, y down, z toward the viewer) */
function posed(vertices: Float64Array, view: FittedView): Float64Array {
  const out = new Float64Array(vertices.length);
  const { R, t, scale } = view;
  for (let v = 0; v < vertices.length / 3; v++) {
    const [x, y, z] = [vertices[v * 3], vertices[v * 3 + 1], vertices[v * 3 + 2]];
    out[v * 3] = (R[0] * x + R[1] * y + R[2] * z) * scale + t[0];
    out[v * 3 + 1] = -(R[3] * x + R[4] * y + R[5] * z) * scale + t[1];
    out[v * 3 + 2] = (R[6] * x + R[7] * y + R[8] * z) * scale;
  }
  return out;
}

/** The reference rebuilt: its report's text (also printed into the folder's report.txt). */
export async function recon(options: ReconOptions): Promise<string> {
  const model = await faceModel();
  const regressor = new Regressor(model, modelsFolder);
  const hand = options.points ? await readJson<Record<string, Record<string, Point>>>(options.points) : null;
  const placed = hand?.front ?? null;
  const prepared: PreparedView[] = [];
  // (front, 34, side, as given: an object's keys list a number-like one, '34', first)
  const order = ['front', '34', 'side'];
  const names = Object.keys(options.views).sort((a, b) => order.indexOf(a) - order.indexOf(b));
  for (const [name, view] of names.map((key) => [key, options.views[key]] as const)) {
    prepared.push(await prepareView(model, regressor, name, view, placed));
  }
  // (the scale from the front view's eyes, taken as our 64 mm)
  const front = prepared.find((v) => v.targets.name === 'front');
  const pupils = front ? [front.landmarks[468], front.landmarks[473]] : null;
  const scale0 = pupils ? Math.hypot(pupils[0][0] - pupils[1][0], pupils[0][1] - pupils[1][1]) / 64000 : 2.76e-3;
  const meanStart = new Float64Array(40);
  for (const view of prepared) view.networkShape.forEach((v, j) => (meanStart[j] += v / prepared.length));
  const fit = fitViews(model, prepared.map((v) => v.targets), [new Float64Array(40), meanStart], scale0, 1,
    !options.freeScale);
  const { shape: shapeSpread } = spreads(model);
  const report = new Report();
  report.add('',
    'the reference rebuilt in 3D (a statistical model of real faces, the BFM, fitted to every view at once)');
  report.add(`  the fit from each start (its cost): ${fit.costs.map((c) => py(c, '.0f')).join(', ')}`);
  const sd = Array.from(fit.a, (v, j) => v / shapeSpread[j]);
  const pxPerMm = fit.scale * 1000;
  report.add(`  scale ${py(pxPerMm, '.2f')} px/mm; shape coefficients in their spread over real faces (sd): ` +
    sd.slice(0, 12).map((v) => py(v, '+.1f')).join(' ') + ' ...');
  const rms = (values: Float64Array) => Math.sqrt(mean(Array.from(values, (v) => v * v)));
  prepared.forEach(({ targets }, i) => {
    const [yaw, pitch] = turnOf(fit.views[i]);
    const r = fit.parts[targets.name];
    const landmarkCount = 2 * targets.landmarks.length;
    const millimetres = (part: Float64Array) => py(rms(part) / pxPerMm, '.1f');
    // (a view whose face the detector didn't find, fitted by its profile alone, has no landmarks to be off)
    const landmarksOff = landmarkCount
      ? `landmarks off ${millimetres(r.subarray(0, landmarkCount))} mm rms`
      : 'no landmarks found (its profile alone)';
    let line = `  ${left(targets.name, 5)} turned ${py(yaw, '+5.1f')} deg, tipped ${py(pitch, '+5.1f')}; ` +
      landmarksOff;
    if (r.length > landmarkCount) line += `, outline off ${millimetres(r.subarray(landmarkCount))} mm rms`;
    report.add(line);
    if (targets.name === 'front' && targets.outline.length) {
      const names = ['go_r', 'go_l', 'jaw_r', 'jaw_l', 'chin_r', 'chin_l'];
      const offs = Array.from(r.subarray(landmarkCount), (d, k) => `${names[k]} ${py(d / pxPerMm, '+.1f')}`);
      report.add(`    the jaw outline placed by hand, the model past it (+) or inside (-), mm: ${offs.join(', ')}`);
    }
  });
  const neutral = faceShape(model, fit.a);
  const millimetres = Float32Array.from(neutral, (v) => v / 1000);
  await writeBytes(joinPath(options.folder, 'recon-mesh.f32'), new Uint8Array(millimetres.buffer));
  const yaw = Object.fromEntries(prepared.map(({ targets }, i) => [targets.name, turnOf(fit.views[i])[0]]));
  await writeBytes(joinPath(options.folder, 'recon.json'), JSON.stringify({
    yaw, scale: pxPerMm, sd, a: Array.from(fit.a), report: report.lines,
  }));
  await viewsSheet(model, prepared, fit.a, fit.views, options.folder);
  const text = report.text();
  await appendText(joinPath(options.folder, 'report.txt'), text + '\n');
  return text;
}

/** the sheet: each view with the fitted mesh over it, then the rebuilt head in clay from the same sides */
async function viewsSheet(
  model: FaceModel, prepared: PreparedView[], a: Float64Array, views: FittedView[], folder: string,
): Promise<void> {
  const tiles: Picture[] = [];
  const clay: Picture[] = [];
  prepared.forEach(({ picture, targets }, i) => {
    const view = views[i];
    const points = posed(faceShape(model, a, view.e), view);
    const drawn = new Drawing(blend(picture, 0.5, renderClay(points, model.triangles, picture.width, picture.height,
      picture), 0.5));
    for (const target of targets.landmarks) {
      const vertex = model.landmarks[target.k];
      drawn.dot([Math.trunc(target.at[0]), Math.trunc(target.at[1])], 4, [0, 255, 0]);
      drawn.dot([Math.trunc(points[vertex * 3]), Math.trunc(points[vertex * 3 + 1])], 4, [255, 0, 0]);
    }
    for (const target of targets.outline) drawn.dot([Math.trunc(target.x), Math.trunc(target.row)], 3, [0, 255, 255]);
    tiles.push(drawn.label(targets.name).picture());
    clay.push(labelled(renderClay(posed(faceShape(model, a), view), model.triangles, picture.width, picture.height),
      `${targets.name}: rebuilt, neutral`));
  });
  const height = 600;
  const row = (pictures: Picture[]) =>
    besideEachOther(pictures.map((p) => resize(p, Math.trunc((p.width * height) / p.height), height, 'linear')));
  const [first, second] = [row(tiles), row(clay)];
  const width = Math.max(first.width, second.width);
  await writePicture(joinPath(folder, 'recon-views.png'), aboveEachOther([
    padRight(first, width, [255, 255, 255]), padRight(second, width, [255, 255, 255]),
  ]));
}
