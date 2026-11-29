// Facelab's hand-placed landmarks (points.py until #975): the points placed by hand on the reference (annotate.ts)
// against the model's own (landmarks.ts, projected into ours.png), for what the detector can't see: the face's
// sides from the temples to the jaw's angles, the jaw's line, the chin under the beard. Ours is laid onto the
// reference by the pupils (a similarity), and everything is in mm from the pupils' midpoint (the reference taken to
// have our eyes' 64 mm), x out to his left, y down. Reports each point, the widths at each height, how far each side
// bows out of a straight line from the temple to the jaw's angle (a square face's sides run straight; a face widest
// at the cheekbones bows out), and the jaw line's slope; writes sheet-points.png (reference green, ours red).

import { Drawing } from './draw';
import { appendText, joinPath, needPicture, readJson, writePicture } from './files';
import { left, py, Report } from './format';
import { type Affine, apply, dot, norm, type Point, sub } from './geometry';
import { besideEachOther, crop } from './picture';
import { constant, rescale, warpAffine } from './resample';

/** the hand-placed points of a reference: per view, a name's position in the picture's pixels */
export type PlacedPoints = Record<string, Record<string, Point>>;

/** What the points' comparison is given. */
export interface PointsOptions {
  points: string;
  reference: string;
  out: string;
}

/** the turn, scale and shift taking a0, a1 onto b0, b1 */
function similarity(a0: Point, a1: Point, b0: Point, b1: Point): Affine {
  const va = sub(a1, a0);
  const vb = sub(b1, b0);
  const k = norm(vb) / norm(va);
  const turn = Math.atan2(vb[1], vb[0]) - Math.atan2(va[1], va[0]);
  const cos = k * Math.cos(turn);
  const sin = k * Math.sin(turn);
  return [cos, -sin, b0[0] - (cos * a0[0] - sin * a0[1]), sin, cos, b0[1] - (sin * a0[0] + cos * a0[1])];
}

/**
 * how far a side's middle points stand out of the line from its temple to its jaw angle (mm, + outwards), and the
 * line's slope (degrees in from upright going down)
 */
function bow(P: Record<string, Point>, side: 'r' | 'l'): [number[], number] {
  const a = P[`ft_${side}`];
  const d = sub(P[`go_${side}`], a);
  let normal: Point = [d[1] / norm(d), -d[0] / norm(d)];
  const outward = side === 'l' ? 1 : -1;
  if (normal[0] * outward < 0) normal = [-normal[0], -normal[1]];
  const out = ['zy', 'cheek'].map((name) => dot(sub(P[`${name}_${side}`], a), normal));
  return [out, (Math.atan2(-outward * d[0], d[1]) * 180) / Math.PI];
}

/** The hand-placed points against the model's: the report's lines (added to report.txt) and sheet-points.png. */
export async function comparePoints(options: PointsOptions): Promise<string> {
  const placed = await readJson<PlacedPoints>(options.points);
  const model = await readJson<{ lm: Record<string, Point> }>(joinPath(options.out, 'points.json'));
  if (!placed || !model) throw new Error('points: no points to compare');
  const R = placed.front;
  const O = model.lm;
  const map = similarity(O.pupil_r, O.pupil_l, R.pupil_r, R.pupil_l);
  const Om: Record<string, Point> = Object.fromEntries(Object.entries(O).map(([k, v]) => [k, apply(map, v)]));
  const centre: Point = [(R.pupil_r[0] + R.pupil_l[0]) / 2, (R.pupil_r[1] + R.pupil_l[1]) / 2];
  const across = sub(R.pupil_l, R.pupil_r);
  const ex: Point = [across[0] / norm(across), across[1] / norm(across)];
  const ey: Point = [-ex[1], ex[0]];
  const millimetres = 64 / norm(across);
  const mm = (p: Point): Point => [dot(sub(p, centre), ex) * millimetres, dot(sub(p, centre), ey) * millimetres];
  const report = new Report();
  report.add('', "landmarks placed on the reference against the model's (mm from the pupils' midpoint: x out to his " +
    'left, y down)');
  report.add('  point       reference          ours               ours minus the reference');
  const pair = (p: Point) => `(${py(p[0], '+6.1f')},${py(p[1], '+6.1f')})`;
  const names = Object.keys(R).sort((a, b) => R[a][1] - R[b][1] || R[a][0] - R[b][0]);
  for (const name of names) {
    if (name.startsWith('pupil') || !(name in Om)) continue;
    const [a, b] = [mm(R[name]), mm(Om[name])];
    const offset = `(${py(b[0] - a[0], '+5.1f')},${py(b[1] - a[1], '+5.1f')})`;
    report.add(`  ${left(name, 9)} ${pair(a)}   ${pair(b)}   ${offset}`);
  }
  report.add('  widths (mm) and heights below the pupils (mm): reference, ours');
  for (const name of ['ft', 'zy', 'cheek', 'go', 'jaw', 'chin']) {
    if (!(`${name}_l` in R) || !(`${name}_l` in Om)) continue;
    const widthOf = (P: Record<string, Point>) => mm(P[`${name}_l`])[0] - mm(P[`${name}_r`])[0];
    const heightOf = (P: Record<string, Point>) => (mm(P[`${name}_l`])[1] + mm(P[`${name}_r`])[1]) / 2;
    const [wa, wb, ha, hb] = [widthOf(R), widthOf(Om), heightOf(R), heightOf(Om)];
    report.add(`    ${left(name, 6)} width ${py(wa, '6.1f')} ${py(wb, '6.1f')} (${py(wb - wa, '+5.1f')})   height ` +
      `${py(ha, '6.1f')} ${py(hb, '6.1f')} (${py(hb - ha, '+5.1f')})`);
  }
  report.add('  the sides from the temple (ft) to the jaw angle (go): how far the cheekbone (zy) and the cheek ' +
    'stand out of a straight');
  report.add("  line (mm, + bowing out), the line's slope (deg, + in going down); and the jaw line from the angle to " +
    "the chin's corner");
  const needed = ['ft_l', 'go_l', 'zy_l', 'cheek_l', 'ft_r', 'go_r', 'zy_r', 'cheek_r'];
  for (const [who, P] of [['reference', R], ['ours', Om]] as const) {
    if (!needed.every((k) => k in P)) continue;
    const Pm = Object.fromEntries(Object.entries(P).map(([k, v]) => [k, mm(v)]));
    const sides = (['r', 'l'] as const).map((side) => {
      const [[zy, cheek], slope] = bow(Pm, side);
      const jaw = sub(Pm[`chin_${side}`], Pm[`go_${side}`]);
      const below = (Math.atan2(jaw[1], Math.abs(jaw[0])) * 180) / Math.PI;
      return `his ${side === 'r' ? 'right' : 'left '}: zy ${py(zy, '+5.1f')}, cheek ${py(cheek, '+5.1f')}, slope ` +
        `${py(slope, '+5.1f')}; jaw line ${py(below, '4.1f')} deg below level`;
    });
    report.add(`    ${left(who, 9)} ${sides.join(' | ')}`);
  }
  await pointsSheet(options, R, Om, map);
  const text = report.text();
  await appendText(joinPath(options.out, 'report.txt'), text + '\n');
  return text;
}

/** the sheet: the reference with both sets of points, ours with its own */
async function pointsSheet(options: PointsOptions, R: Record<string, Point>, Om: Record<string, Point>, map: Affine) {
  const reference = await needPicture(options.reference, 'points');
  const ours = await needPicture(joinPath(options.out, 'ours.png'), 'points');
  const xs = Object.values(R).map((p) => p[0]);
  const ys = Object.values(R).map((p) => p[1]);
  const pad = 0.35 * norm(sub(R.pupil_l, R.pupil_r));
  const x0 = Math.max(0, Math.trunc(Math.min(...xs) - pad));
  const y0 = Math.max(0, Math.trunc(Math.min(...ys) - pad));
  const x1 = Math.trunc(Math.max(...xs) + pad);
  const y1 = Math.trunc(Math.max(...ys) + pad);
  const zoom = Math.max(1, 900 / (y1 - y0));
  const at = (p: Point): Point => [Math.trunc((p[0] - x0) * zoom), Math.trunc((p[1] - y0) * zoom)];
  const shown = (name: string) => name in R || name.startsWith('pupil');
  const sheet = new Drawing(rescale(crop(reference, x0, y0, x1, y1), zoom, 'cubic'));
  for (const [name, p] of Object.entries(R)) {
    if (name in Om) sheet.line(at(p), at(Om[name]), [255, 255, 255]);
    sheet.dot(at(p), 5, [0, 220, 0]);
  }
  for (const [name, p] of Object.entries(Om)) if (shown(name)) sheet.dot(at(p), 5, [255, 0, 0]);
  const warped = warpAffine(ours, map, reference.width, reference.height, 'area', constant([140, 140, 140]));
  const ourSheet = new Drawing(rescale(crop(warped, x0, y0, x1, y1), zoom, 'cubic'));
  for (const [name, p] of Object.entries(Om)) if (shown(name)) ourSheet.dot(at(p), 5, [255, 0, 0]);
  await writePicture(joinPath(options.out, 'sheet-points.png'), besideEachOther([
    sheet.label('reference: its points green, ours red').picture(),
    ourSheet.label('ours: its points').picture(),
  ]));
}
