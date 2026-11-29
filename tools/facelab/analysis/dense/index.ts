// Facelab's dense maps (dense.py until #975): our head against the reference everywhere on its surface, not at a few
// points and outlines. The reference rebuilt in 3D (recon: the Basel Face Model fitted to its views) is compared with
// our head's own distance field, as 3D face reconstruction is scored against a scan (the NoW benchmark: the distance
// from each of the scan's points to the other surface after a rigid alignment). Three maps, each from the front, the
// reference's three-quarter and its side panel's turn:
//   - ours against the reference: how far ours stands out of it (red) or sinks under it (blue), per region in mm;
//   - ours against the real face nearest it: the same face model fitted straight to our surface; what it can't follow
//     is where ours is unlike any real face (a lump, a hollow, a shelf), whatever the reference;
//   - the curvature of our skin's own mesh: a groove or a seam is a thin line of strong curvature, a lump a spot of it.
// The reference is laid onto ours by the inner landmarks of the two fitted face models, which correspond one to one
// (geometric morphometrics' Procrustes fit), scaled to our eyes. Also writes the target the fitter uses (fit.mjs:
// fit-target.f32, the aligned reference with a weight per point; fit-target.json, the eyes and the front view's widths
// from the hand-placed points). With `recon: 'nearest'` the reference is the real face nearest ours.

import { appendText, joinPath, readBytes, readJson, writeBytes, writePicture } from '../files';
import { left, py, Report } from '../format';
import { faceModel } from '../recon/bfm';
import { HeadField } from './headField';
import { layOnto, type Mesh, nearestRealFace } from './nearest';
import { regions } from './regions';
import { diverging, denseSheet } from './sheet';
import { curvatureLine, noseLines, skinMesh } from './skin';
import { targetJson, targetPoints } from './target';

/** What the dense maps are given. */
export interface DenseOptions {
  /** the folder the sheet, the target and the report's lines go into */
  out: string;
  /** the rebuilt reference's folder (recon-mesh.f32, recon.json), or 'nearest' */
  recon: string;
  /** whose face */
  cls: string;
  /** the hand-placed points (points.json), for the front view's widths */
  points?: string | null;
}

/** what recon.json holds that the maps read */
interface ReconMeta {
  yaw?: Record<string, number>;
  report?: string[];
}

/** the rebuilt reference's mesh in mm */
async function readMesh(folder: string): Promise<Mesh> {
  const bytes = await readBytes(joinPath(folder, 'recon-mesh.f32'));
  if (!bytes) throw new Error(`dense: no rebuilt reference in ${folder} (recon-mesh.f32)`);
  const floats = new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  return Float64Array.from(floats);
}

/** the median of |values| and their rms with each square held to 400 (20 mm) */
function spread(values: Float64Array): [number, number] {
  const sizes = Array.from(values, Math.abs).sort((a, b) => a - b);
  const middle = sizes.length / 2;
  const median = sizes.length % 2 ? sizes[Math.floor(middle)] : (sizes[middle - 1] + sizes[middle]) / 2;
  const rms = Math.sqrt(sizes.reduce((sum, v) => sum + Math.min(v * v, 400), 0) / sizes.length);
  return [median, rms];
}

/** a region's mean, rms and worst (the value furthest from 0) of -distance */
function regionStats(distance: Float64Array, mask: Uint8Array): string {
  const values = Array.from(distance).filter((_, k) => mask[k]).map((d) => -d);
  const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
  const rms = Math.sqrt(values.reduce((sum, v) => sum + v * v, 0) / values.length);
  const worst = values.reduce((best, v) => (Math.abs(v) > Math.abs(best) ? v : best), values[0]);
  return `${py(mean, '+6.1f')}  ${py(rms, '6.1f')}  ${py(worst, '+6.1f')}`;
}

/** the 68-point scheme's points whose offsets the report gives */
const NAMED: [number, string][] = [
  [27, 'nasion'], [30, 'nose tip'], [33, 'subnasale'], [51, 'upper lip'], [57, 'lower lip'],
  [48, 'mouth corner R'], [54, 'mouth corner L'], [8, 'chin'], [5, 'jaw R'], [11, 'jaw L'],
  [2, 'cheek outline R'], [14, 'cheek outline L'],
];

/** The dense maps: the sheet, the fitter's target and the report's lines (returned, and added to report.txt). */
export async function dense(options: DenseOptions): Promise<string> {
  const model = await faceModel();
  const field = new HeadField(options.cls);
  const nearestOnly = options.recon === 'nearest';
  const meta = nearestOnly ? {} : (await readJson<ReconMeta>(joinPath(options.recon, 'recon.json'))) ?? {};
  const yaw34 = Math.abs(meta.yaw?.['34'] ?? 25);
  const yawSide = Math.abs(meta.yaw?.side ?? 70);
  const landmarks = model.landmarks;
  const report = new Report().add(...(meta.report ?? []), '',
    'the surface (the reference rebuilt in 3D against our head\'s distance field; mm; + ours stands out, - sunk)');

  const nearest = nearestRealFace(model, field);
  const [nearMedian, nearRms] = spread(nearest.distance);
  const widestShape = Math.max(...Array.from(nearest.coefficients.subarray(0, 40), Math.abs));
  report.add('  the real face nearest ours (the face model fitted to our surface): off it by ' +
    `${py(nearMedian, '.2f')} mm median, ${py(nearRms, '.2f')} rms; its shape ${py(widestShape, '.1f')} sd at most ` +
    'from the mean face');

  const reference = layOnto(nearestOnly ? Float64Array.from(nearest.mesh) : await readMesh(options.recon),
    nearest.mesh, landmarks);
  const referenceDistance = field.distances(reference);
  const [refMedian, refRms] = spread(referenceDistance);
  report.add('  the reference laid onto ours by the brows, eyes, nose and mouth: ours off it by ' +
    `${py(refMedian, '.2f')} mm median, ${py(refRms, '.2f')} rms`);
  report.add('  region            ours vs the reference      ours vs the real face nearest it');
  report.add('                    mean     rms    worst      mean     rms    worst');
  const referenceRegions = regions(reference, landmarks);
  const ourRegions = regions(nearest.mesh, landmarks);
  for (const [name, mask] of referenceRegions) {
    if (mask.reduce((sum, v) => sum + v, 0) < 20) continue;
    report.add(`  ${left(name, 16)} ${regionStats(referenceDistance, mask)}    ` +
      regionStats(nearest.distance, ourRegions.get(name)!));
  }
  report.add('  the reference\'s points minus ours ' +
    '(the two fitted face models; x out to his left, y up, z forwards, mm)');
  const offset = (id: number, axis: number) =>
    py(reference[landmarks[id] * 3 + axis] - nearest.mesh[landmarks[id] * 3 + axis], '+.0f');
  report.add('    ' + NAMED.map(([id, name]) => `${name} (${offset(id, 0)},${offset(id, 1)},${offset(id, 2)})`)
    .join('   '));

  const skin = skinMesh(field);
  report.add(curvatureLine(skin), ...noseLines(field, skin));

  const sheet = denseSheet([
    { title: 'ours against the reference: red ours stands out, blue sunk (full at 8 mm)', points: reference,
      triangles: model.triangles, colours: diverging(referenceDistance.map((d) => -d), 8) },
    { title: 'ours against the real face nearest it (where ours is unlike a face)', points: nearest.mesh,
      triangles: model.triangles, colours: diverging(nearest.distance.map((d) => -d), 8) },
    { title: 'our skin\'s curvature: red bulging, blue hollow (full at a 8 mm radius)', points: skin.points,
      triangles: skin.triangles, colours: diverging(skin.curvature, 0.12) },
  ], yaw34, yawSide);
  await writePicture(joinPath(options.out, 'sheet-dense.png'), sheet);

  const target = targetPoints(reference, landmarks);
  await writeBytes(joinPath(options.out, 'fit-target.f32'), new Uint8Array(target.buffer));
  const hand = options.points ? await readJson<{ front: Record<string, [number, number]> }>(options.points) : null;
  const json = targetJson(reference, nearest.mesh, landmarks, hand?.front ?? null);
  await writeBytes(joinPath(options.out, 'fit-target.json'), JSON.stringify(json));
  const text = report.text();
  await appendText(joinPath(options.out, 'report.txt'), text + '\n');
  return text;
}
