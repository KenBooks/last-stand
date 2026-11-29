// Facelab's comparison: the face's proportions as shares of the distance between the eye centres, each feature's
// landmark error after the eye corners' alignment, and the zoomed sheets of the eyes, nose, mouth, face and head
// (reference | ours | ours blended over it, the reference's landmarks green, ours red, a line from each to its match).

import { blend, besideEachOther } from '../picture';
import { Drawing, labelled } from '../draw';
import { joinPath, writePicture } from '../files';
import { left, py } from '../format';
import { distance, type Point } from '../geometry';
import { mean } from '../numeric';
import { resize } from '../resample';
import {
  type Comparison, cropBox, eyeCentre, GROUPS, OVAL, SHEETS, toCrop, warpOurs, zoomFor, zoomReference,
} from './context';

/** The proportions of a face's landmarks, as shares of the distance between its eye centres (y down). */
export function proportions(L: Point[]): Record<string, number> {
  const eyes = distance(eyeCentre(L, 'r'), eyeCentre(L, 'l'));
  const apart = (a: number, b: number) => distance(L[a], L[b]) / eyes;
  const below = (a: number, b: number) => (L[b][1] - L[a][1]) / eyes;
  return {
    'eye width': (apart(33, 133) + apart(362, 263)) / 2,
    'eye opening': (apart(159, 145) + apart(386, 374)) / 2,
    'inner eye gap': apart(133, 362),
    'brow above eye (mid)': (below(105, 159) + below(334, 386)) / 2,
    'brow above eye (inner)': (below(107, 133) + below(336, 362)) / 2,
    'brow above eye (outer)': (below(70, 33) + below(300, 263)) / 2,
    'brow length': (apart(70, 107) + apart(300, 336)) / 2,
    'nose length (nasion-base)': below(168, 2),
    'nose width (alae)': apart(98, 327),
    'eyes to mouth': below(168, 13),
    'mouth width': apart(61, 291),
    'upper lip height': below(0, 13),
    'lower lip height': below(14, 17),
    'mouth to chin': below(13, 152),
    'face width (cheeks)': apart(234, 454),
    'jaw width (angles)': apart(172, 397),
    'chin width': apart(148, 377),
    'face height (10-152)': below(10, 152),
  };
}

/** The proportions side by side, each feature's landmark error, and the detector's own check on ours. */
export function reportProportions(c: Comparison): void {
  const ref = proportions(c.LR);
  const ours = proportions(c.LO);
  c.report.add(`${c.tag}  reference vs ours (shares of the distance between the eye centres; diff = ours - ref)`, '');
  for (const key of Object.keys(ref)) {
    const share = py((ours[key] / ref[key] - 1) * 100, '+5.0f');
    c.report.add(`${left(key, 28)} ref ${py(ref[key], '6.3f')}   ours ${py(ours[key], '6.3f')}   ` +
      `diff ${py(ours[key] - ref[key], '+6.3f')}  (${share}%)`);
  }
  c.report.add('', 'mean landmark error after aligning on the eye corners (shares of the eye distance):');
  const errors: Record<string, number> = {};
  for (const [group, indices] of Object.entries(GROUPS)) {
    errors[group] = mean(indices.map((i) => distance(c.LOa[i], c.LR[i]))) / c.iod;
    c.report.add(`  ${left(group, 8)} ${py(errors[group], '.3f')}`);
  }
  c.report.add(`  ${left('all', 8)} ${py(mean(Object.values(errors)), '.3f')}`);
  const oursEyes = distance(c.LO[468], c.LO[473]);
  const checks = Object.entries(c.sanity).map(([key, value]) => `${key} ${py(value / oursEyes, '.3f')}`).join(', ');
  c.report.add(`detector on ours vs the model's own points (eye distances): ${checks}  (the chin uses the model's)`);
  c.json.measures_ref = ref;
  c.json.measures_ours = ours;
  c.json.err = errors;
}

/** The landmarks a feature's sheet marks: its own, or for the head every feature's and the outline. */
function shownOn(name: string, indices: number[]): number[] {
  if (name !== 'head') return indices;
  return [...OVAL, ...GROUPS.brows, ...GROUPS.eyes, ...GROUPS.nose, ...GROUPS.mouth];
}

/** One feature's sheet: reference | ours | overlay, no wider than 2400 px. */
async function featureSheet(c: Comparison, name: string, indices: number[], margin: number): Promise<void> {
  const box = cropBox(c, indices, margin);
  // (each crop zoomed to about 800 px across)
  const zoom = zoomFor(box);
  const reference = zoomReference(c, box, zoom);
  const ours = warpOurs(c, c.ours, box, zoom);
  const overlay = new Drawing(blend(reference, 0.5, ours, 0.5));
  const refPoints = toCrop(c.LR, box, zoom);
  const ourPoints = toCrop(c.LOa, box, zoom);
  const radius = Math.max(2, Math.floor(zoom / 2));
  for (const i of shownOn(name, indices)) {
    overlay.line(refPoints[i], ourPoints[i], [255, 255, 0]);
    overlay.dot(refPoints[i], radius, [0, 220, 0]);
    overlay.dot(ourPoints[i], radius, [255, 0, 0]);
  }
  let sheet = besideEachOther([
    labelled(reference, 'reference'),
    labelled(ours, 'ours'),
    overlay.label('overlay: ref green, ours red').picture(),
  ]);
  if (sheet.width > 2400) sheet = resize(sheet, 2400, Math.trunc((sheet.height * 2400) / sheet.width), 'area');
  await writePicture(joinPath(c.out, `sheet-${name}.png`), sheet);
}

/** Every feature's zoomed sheet. */
export async function featureSheets(c: Comparison): Promise<void> {
  for (const [name, [indices, margin]] of Object.entries(SHEETS)) await featureSheet(c, name, indices, margin);
}
