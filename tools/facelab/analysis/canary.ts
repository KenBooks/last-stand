// Facelab's canary: the harness checked on a face whose answer is known. Our render compared with itself must read
// near zero (every proportion, landmark error, region colour), and the same render with its lower face widened a
// known amount (a stretch out from the middle that grows from nothing at the nose's base to `widen` at the chin and
// below, the eyes untouched) must read that much wider where it was widened, its eyes and brows unmoved. The known
// amount is the stretch applied to the render's own landmarks; the outline's is the stretch at each row.
// `npm run facelab -- --canary` runs both and writes canary.txt; a failed check fails the run.

import { COMPARE_SEARCH, findLandmarks } from './detector';
import { joinPath, needPicture, readJson, readPicture, writeBytes, writePicture } from './files';
import { py, left, Report } from './format';
import type { Point } from './geometry';
import { proportions } from './compare/features';
import { Picture } from './picture';

/** where the stretch is: it grows from the nose's base row to the chin's, about the eyes' middle column */
interface Stretch {
  noseRow: number;
  chinRow: number;
  middle: number;
  widen: number;
}

/** the stretch's share at a row: 0 above the nose's base, 1 at the chin and below, linear between */
const shareAt = (stretch: Stretch, y: number): number =>
  Math.min(1, Math.max(0, (y - stretch.noseRow) / (stretch.chinRow - stretch.noseRow)));

/** a point stretched */
function stretched(stretch: Stretch, [x, y]: Point): Point {
  return [stretch.middle + (x - stretch.middle) * (1 + stretch.widen * shareAt(stretch, y)), y];
}

/** a picture stretched: each pixel read back from where the stretch took it from */
function stretchPicture(picture: Picture, stretch: Stretch, nearest: boolean): Picture {
  const out = new Picture(picture.width, picture.height, picture.channels, picture.bytes);
  for (let y = 0; y < picture.height; y++) {
    const k = 1 + stretch.widen * shareAt(stretch, y);
    for (let x = 0; x < picture.width; x++) {
      const sx = stretch.middle + (x - stretch.middle) / k;
      const x0 = Math.min(picture.width - 1, Math.max(0, Math.floor(sx)));
      const x1 = Math.min(picture.width - 1, x0 + 1);
      const t = nearest ? 0 : Math.min(1, Math.max(0, sx - x0));
      const from = nearest ? Math.min(picture.width - 1, Math.max(0, Math.round(sx))) : x0;
      for (let c = 0; c < picture.channels; c++) {
        const a = picture.at(from, y, c);
        out.set(x, y, c, nearest ? a : a * (1 - t) + picture.at(x1, y, c) * t);
      }
    }
  }
  return out;
}

// our pictures the comparison reads, and whether each is a flat one (read nearest, its values exact)
const PICTURES: Array<[string, boolean]> = [['ours.png', false], ['ours-clay.png', false], ['ours-hair.png', true],
  ['ours-face.png', true], ['ours-depth.png', true], ['ours-parts.png', true]];

/** The model's points as the renderer projected them. */
interface ModelPoints {
  chin: Point;
  pupilR: Point;
  pupilL: Point;
  lm: Record<string, Point>;
}

/** Our render's pictures and points from `from`, stretched into `to`; the stretch kept in canary.json there. */
export async function makeCanary(options: { from: string; to: string; widen: number }): Promise<void> {
  const ours = await needPicture(joinPath(options.from, 'ours.png'), 'canary');
  const found = await findLandmarks(ours, COMPARE_SEARCH);
  if (!found) throw new Error('canary: no face found in ours');
  const stretch: Stretch = {
    noseRow: found[2][1], chinRow: found[152][1], middle: (found[468][0] + found[473][0]) / 2, widen: options.widen,
  };
  for (const [name, flat] of PICTURES) {
    const picture = await readPicture(joinPath(options.from, name));
    if (picture) await writePicture(joinPath(options.to, name), stretchPicture(picture, stretch, flat));
  }
  const points = await readJson<ModelPoints>(joinPath(options.from, 'points.json'));
  if (!points) throw new Error('canary: no points.json');
  const moved: ModelPoints = {
    chin: stretched(stretch, points.chin), pupilR: stretched(stretch, points.pupilR),
    pupilL: stretched(stretch, points.pupilL),
    lm: Object.fromEntries(Object.entries(points.lm).map(([k, p]) => [k, stretched(stretch, p)])),
  };
  await writeBytes(joinPath(options.to, 'points.json'), JSON.stringify(moved));
  const landmarks = found.map(([x, y]) => [x, y] as Point);
  const expected = proportions(landmarks.map((p) => stretched(stretch, p)));
  const before = proportions(landmarks);
  const change = Object.fromEntries(Object.keys(before).map((k) => [k, expected[k] / before[k] - 1]));
  await writeBytes(joinPath(options.to, 'canary.json'), JSON.stringify({ stretch, change, eyeRow: found[468][1],
    iod: Math.hypot(found[468][0] - found[473][0], found[468][1] - found[473][1]) }));
}

/** a comparison's report.json, as the canary reads it */
interface ReportJson {
  measures_ref: Record<string, number>;
  measures_ours: Record<string, number>;
  err: Record<string, number>;
  tone_dE: number;
  outline: Array<{ below: number; ref: number[] | null; ours: number[] | null }>;
}

// the proportions the model's own chin moves (ours uses it, the reference the detector's): not zero against itself
const CHIN_MEASURES = new Set(['mouth to chin', 'face height (10-152)']);
// how far a proportion may read off against itself (shares), and how much of a widening the outline must show
const STILL = 0.01;
const SHOWN = 0.6;
// how far the detector's proportions wander where the stretch changed nothing, before the report calls them moved: on
// the mage's render (2026-11-29) up to 2.3%, on the warrior's the lips' heights 3 to 7% (its points are refitted to
// the face around them); it read 5% and 7% of the warrior's jaw and chin widened 6% and 12%, while the outline (our
// own skin's) read them to within 0.3%: the canary fails on the self-comparison and the outline alone
const DETECTOR_STILL = 0.03;
// the outline rows read: from the jaw's angle down to this far above our chin (eye distances); nearer the chin the
// edge is found where the depth under the jaw changes by a step's threshold, and a stretch spreads that change
// over more pixels (the likely reason 1.6 below read 18% for 11% applied, on the mage, 2026-11-29)
const ABOVE_CHIN = 0.3;

/** The canary's verdict: its lines and whether every check passed. */
export async function canaryCheck(
  options: { self: string; widened: string },
): Promise<{ text: string; passed: boolean }> {
  const self = await readJson<ReportJson>(joinPath(options.self, 'report.json'));
  const widened = await readJson<ReportJson>(joinPath(options.widened, 'report.json'));
  const known = await readJson<{ stretch: Stretch; change: Record<string, number>; eyeRow: number; iod: number }>(
    joinPath(options.widened, 'canary.json'));
  if (!self || !widened || !known) throw new Error('canary: a comparison is missing');
  const report = new Report();
  let passed = true;
  const verdict = (ok: boolean) => {
    passed &&= ok;
    return ok ? 'ok' : 'FAIL';
  };
  report.add('canary: ours against itself (every proportion and landmark error near zero; the chin is the ' +
    'model\'s own ' +
    'in ours, the detector\'s in the reference)');
  for (const [name, ref] of Object.entries(self.measures_ref)) {
    const off = self.measures_ours[name] - ref;
    const ok = CHIN_MEASURES.has(name) || Math.abs(off) < STILL;
    report.add(`  ${left(name, 28)} off ${py(off, '+.4f')}   ${CHIN_MEASURES.has(name) ? '(the chin)' : verdict(ok)}`);
  }
  for (const [group, error] of Object.entries(self.err)) {
    report.add(`  landmark error ${left(group, 8)} ${py(error, '.4f')}   ${verdict(error < 0.005)}`);
  }
  report.add(`  mean colour difference over the regions dE ${py(self.tone_dE, '.2f')}   ${verdict(self.tone_dE < 1)}`);
  const widening = py(known.stretch.widen * 100, '.0f');
  report.add('', `canary: ours with its lower face widened ${widening}% at the chin, against ` +
    'ours as it was (each proportion: the change applied, the change read)');
  report.add('  (read by the detector, whose points on our render follow its own idea of a face: reported, never ' +
    'failed; "under" where it reads less than 0.6 of a widening, "moved" where it reads a change none was made)');
  for (const [name, applied] of Object.entries(known.change)) {
    const read = widened.measures_ours[name] / widened.measures_ref[name] - 1;
    const moved = Math.abs(applied) > 0.02;
    const under = moved && read / applied < SHOWN;
    const wandered = !moved && Math.abs(read) >= DETECTOR_STILL;
    const note = CHIN_MEASURES.has(name) ? '(the chin)'
      : under ? `under (${py(read / applied, '.2f')} of it)` : wandered ? 'moved' : 'as applied';
    const shares = `applied ${py(applied * 100, '+5.1f')}%   read ${py(read * 100, '+5.1f')}%`;
    report.add(`  ${left(name, 28)} ${shares}   ${note}`);
  }
  report.add("  the face's outline (our skin's own, row by row below the eye line): the widening applied, read");
  const chinBelow = (known.stretch.chinRow - known.eyeRow) / known.iod;
  for (const [i, row] of widened.outline.entries()) {
    const before = self.outline[i]?.ours;
    if (!row.ours || !before || row.below < 0.95 || row.below > chinBelow - ABOVE_CHIN) continue;
    const y = known.eyeRow + row.below * known.iod;
    const applied = known.stretch.widen * shareAt(known.stretch, y);
    const read = (row.ours[0] + row.ours[1]) / (before[0] + before[1]) - 1;
    const ok = applied < 0.02 ? Math.abs(read) < 0.03 : read / applied > SHOWN && read / applied < 1.4;
    const shares = `applied ${py(applied * 100, '+5.1f')}%   read ${py(read * 100, '+5.1f')}%`;
    report.add(`  ${py(row.below, '4.1f')} below   ${shares}` +
      `   ${verdict(ok)}`);
  }
  report.add('', `canary: ${passed ? 'passed' : 'FAILED'}`);
  return { text: report.text(), passed };
}
