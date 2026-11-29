// Facelab's turnaround (turn.py until #975): ours against a reference's three-quarter and side views. A turnaround's
// head views are cropped from one sheet, so they share a scale: the front view's eye spacing gives it in millimetres
// (the reference taken to have our eyes' 64 mm), and ours comes from the renderer's own projection. Every view is
// laid out in millimetres from the near eye, so a difference reads as one in the head itself:
//   - the three-quarter: ours at the turn whose landmarks match the reference's best (a sweep, turn-<az>.png), the
//     landmarks' offsets in mm (the far cheek's and the jaw's outline, the nose, the mouth, the chin);
//   - the side: the profile from the brow to the chin, the reference's skin, hair and beard against the background and
//     ours from its silhouette; its landmarks found the same way on both (sideprofile.ts), the profile angles beside
//     the norms for a man's face, and the profile itself row by row.
// The side panel is compared with ours at the panel's own turn (the 3D rebuild fits it): the outlines compare like for
// like, but the profile's norms are a true profile's. Writes sheet-turn.png (reference | ours | ours in clay | both
// over each other) and adds to report.txt.

import { findLandmarks, type Landmark, TURN_SEARCH } from './detector';
import { Drawing, labelled } from './draw';
import { appendText, joinPath, needPicture, readJson, writeBytes, writePicture } from './files';
import { contourArea, open, outerContours } from './filters';
import { left, py, Report } from './format';
import { type Affine, apply, distance, fitSimilarity, type Point } from './geometry';
import { Mask } from './mask';
import { mean, median } from './numeric';
import { aboveEachOther, besideEachOther, padRight, Picture, toGrey, toHsv } from './picture';
import { REPLICATE, rescale, type Sampling, warpAffine } from './resample';
import { profileReport } from './sideprofile';
import { readView } from './views';

/** our eyes' centres apart (face.ts EYE.x twice), mm */
const EYE_MM = 64;
/** the sheet's pixels per mm */
const S = 3;
/** the sheet's frame round the near eye (mm: x to the picture's right from X0 to X1, y up from Y0 to Y1), per view */
const FRAMES = { '34': [-135, 115, -175, 105], side: [-95, 195, -175, 160] } as const;
/** the near eye and the far (the reference turns his left side to us, as ours does at + turns) */
const NEAR = 473;
const FAR = 468;

/** where the model's points are at a turn (turn-points.json) */
interface TurnPoint {
  mm: number;
  eye: Point;
}

/** What the turnaround is given. */
export interface TurnOptions {
  /** the views' prefix: <prefix>front.png, 34.png, side.png */
  prefix: string;
  out: string;
  /** the side's turn, ours rendered at it */
  sideAz: number;
}

/** A view laid out in the sheet's frame, and the map that laid it out. */
interface Framed {
  picture: Picture;
  map: Affine;
}

/** a picture laid out in a frame: `pxPerMm` of its pixels a millimetre, the near eye at the frame's origin */
function toFrame(
  picture: Picture, eye: Point, pxPerMm: number, frame: readonly number[], sampling: Sampling = 'area',
): Framed {
  const [x0, x1, y0, y1] = frame;
  const k = S / pxPerMm;
  const map: Affine = [k, 0, -x0 * S - eye[0] * k, 0, k, y1 * S - eye[1] * k];
  return { picture: warpAffine(picture, map, (x1 - x0) * S, (y1 - y0) * S, sampling, REPLICATE), map };
}

/** the reference red, ours cyan: grey where they agree, a red or cyan fringe where one stands out of the other */
function anaglyph(reference: Picture, ours: Picture): Picture {
  const a = toGrey(reference);
  const b = toGrey(ours);
  const out = new Picture(a.width, a.height, 3, true);
  for (let i = 0; i < a.data.length; i++) out.data.set([a.data[i], b.data[i], b.data[i]], i * 3);
  return out;
}

/** a picture's landmarks in 2D, or null */
async function landmarks2d(picture: Picture): Promise<Point[] | null> {
  const found = await findLandmarks(picture, TURN_SEARCH);
  return found ? found.map(([x, y]: Landmark) => [x, y] as Point) : null;
}

/** The turnaround's comparison: its report lines (added to report.txt) and sheet-turn.png. */
export async function turn(options: TurnOptions): Promise<string> {
  const { prefix, out, sideAz } = options;
  const views: Record<string, Picture> = {};
  for (const name of ['front', '34', 'side'] as const) {
    const view = await readView(`${prefix}${name}.png`, name);
    if (!view) throw new Error(`turn: no ${prefix}${name}.png`);
    views[name] = view;
  }
  const front = await landmarks2d(views.front);
  if (!front) throw new Error('turn: no face found in the front view');
  const refMm = distance(front[468], front[473]) / EYE_MM;
  const turnPoints = await readJson<Record<string, TurnPoint>>(joinPath(out, 'turn-points.json'));
  if (!turnPoints) throw new Error('turn: no turn-points.json (render with --turn)');
  const report = new Report();
  report.add('',
    `turnaround (${prefix}*): the reference at ${py(refMm, '.2f')} px/mm from its front view's eye spacing`);
  const rows: Picture[][] = [];
  rows.push(await threeQuarter(options, views['34'], refMm, turnPoints, report));
  rows.push(...await side(options, views.side, refMm, turnPoints[sideAz], report));
  const grid = rows.map((row) => rescale(besideEachOther(row), 0.6, 'area'));
  const widest = Math.max(...grid.map((row) => row.width));
  const padded = grid.map((row) => padRight(row, widest, [255, 255, 255]));
  await writePicture(joinPath(out, 'sheet-turn.png'), aboveEachOther(padded));
  const text = report.text();
  await appendText(joinPath(out, 'report.txt'), text + '\n');
  return text;
}

// the three-quarter's points compared: a name and the landmarks averaged for it
const POINTS_34: Record<string, number[]> = {
  'far eye': [FAR], 'nose tip': [1], 'nostril (far)': [64], 'mouth corner (far)': [61], 'mouth corner (near)': [291],
  chin: [152], 'far cheekbone outline': [234, 93], 'far cheek outline': [132, 58], 'far jaw outline': [172, 136],
  'near jaw angle': [397, 288], 'brow (far, middle)': [105], 'brow (near, middle)': [334],
};
const MARKED_34 = [1, 152, 61, 291, 234, 93, 132, 58, 172, 136, FAR];

/** the three-quarter view: the turn of ours that matches the reference's best, its landmarks' offsets in mm */
async function threeQuarter(
  options: TurnOptions, reference: Picture, refMm: number, turnPoints: Record<string, TurnPoint>, report: Report,
): Promise<Picture[]> {
  const L34 = await landmarks2d(reference);
  if (!L34) throw new Error('turn: no face found in the three-quarter view');
  let pick: { az: number; picture: Picture; L: Point[] } | null = null;
  let best = 1e9;
  const turns = Object.keys(turnPoints).map(Number).filter((az) => az <= 45).sort((a, b) => a - b);
  for (const az of turns) {
    const picture = await needPicture(joinPath(options.out, `turn-${az}.png`), 'turn');
    const L = await landmarks2d(picture);
    if (!L) continue;
    // (a similarity fit of all the landmarks: what's left is the shape and the turn)
    const map = fitSimilarity(L.slice(0, 468), L34.slice(0, 468));
    const off = mean(L.slice(0, 468).map((p, i) => distance(apply(map, p), L34[i]))) / distance(L34[NEAR], L34[FAR]);
    report.add(`  three-quarter turn ${py(az, '2d')} deg: landmarks off by ${py(off * 100, '.1f')} hundredths of ` +
      'the eye spacing after a fit');
    if (off < best) {
      best = off;
      pick = { az, picture, L };
    }
  }
  if (!pick) throw new Error('turn: no face found in any of our three-quarter turns');
  const { az } = pick;
  report.add(`  the reference's three-quarter matches ours at ${az} deg`);
  const frame = FRAMES['34'];
  const r34 = toFrame(reference, L34[NEAR], refMm, frame);
  const o34 = toFrame(pick.picture, turnPoints[az].eye, turnPoints[az].mm, frame);
  const clay = await needPicture(joinPath(options.out, `turn-clay-${az}.png`), 'turn');
  const c34 = toFrame(clay, turnPoints[az].eye, turnPoints[az].mm, frame);
  const mmOf = (L: Point[], map: Affine) =>
    L.map((p) => [apply(map, p)[0] / S + frame[0], apply(map, p)[1] / S - frame[3]] as Point);
  const mr = mmOf(L34, r34.map);
  const mo = mmOf(pick.L, o34.map);
  report.add("  points in mm from the near eye (x to the picture's right, y down): reference, ours, ours minus the " +
    'reference');
  const errors: number[] = [];
  const average = (L: Point[], ids: number[]): Point => [mean(ids.map((i) => L[i][0])), mean(ids.map((i) => L[i][1]))];
  for (const [name, ids] of Object.entries(POINTS_34)) {
    const [a, b] = [average(mr, ids), average(mo, ids)];
    errors.push(distance(a, b));
    report.add(`    ${left(name, 24)} (${py(a[0], '+6.1f')},${py(a[1], '+6.1f')})  (${py(b[0], '+6.1f')},` +
      `${py(b[1], '+6.1f')})  (${py(b[0] - a[0], '+5.1f')},${py(b[1] - a[1], '+5.1f')})`);
  }
  report.add(`    mean ${py(mean(errors), '.1f')} mm`);
  const overlay = new Drawing(anaglyph(r34.picture, o34.picture));
  const onSheet = (p: Point): Point => [Math.trunc((p[0] - frame[0]) * S), Math.trunc((p[1] + frame[3]) * S)];
  for (const i of MARKED_34) overlay.dot(onSheet(mr[i]), 4, [255, 0, 0]);
  for (const i of MARKED_34) overlay.dot(onSheet(mo[i]), 4, [0, 255, 255]);
  return [labelled(r34.picture, 'reference 3/4'), labelled(o34.picture, `ours at ${az} deg`),
    labelled(c34.picture, 'ours in clay'), overlay.label('reference red, ours cyan').picture()];
}

/**
 * how far forward the head reaches in each row (mm forward of the near eye, the picture's left), NaN where nothing;
 * a stray hair or two standing out of the outline smoothed by a short median along it
 */
function frontLine(mask: Mask, x0: number): number[] {
  const raw: number[] = [];
  for (let r = 0; r < mask.height; r++) {
    const columns = mask.columnsOn(r);
    raw.push(columns.length ? -(columns[0] / S + x0) : NaN);
  }
  const k = Math.trunc(2 * S);
  return raw.map((value, r) => {
    const window = raw.slice(Math.max(0, r - k), r + k + 1).filter(Number.isFinite);
    return window.length > k ? median(window) : value;
  });
}

/** the side: the profile from the brow to the chin, found alike on both, and the head's outline with the hair */
async function side(
  options: TurnOptions, reference: Picture, refMm: number, at: TurnPoint | undefined, report: Report,
): Promise<Picture[][]> {
  const LS = await landmarks2d(reference);
  // (a strict profile, under a hat's brim, may have no face the detector finds: the side is then skipped)
  if (!LS || !at) {
    report.add('  side: no face found in the side view of the reference: its profile is not compared');
    return [];
  }
  const { out, sideAz } = options;
  const frame = FRAMES.side;
  const [x0, , , y1] = frame;
  const ours = async (name: string, sampling: Sampling = 'area') =>
    toFrame(await needPicture(joinPath(out, name), 'turn'), at.eye, at.mm, frame, sampling).picture;
  const rs = toFrame(reference, LS[NEAR], refMm, frame).picture;
  const os = await ours(`turn-${sideAz}.png`);
  const cs = await ours(`turn-clay-${sideAz}.png`);
  const silhouette = await ours('turn-sil.png', 'linear');
  const withHair = await ours('turn-silhair.png', 'linear');
  // (the reference's head: skin, hair and beard, warm against the grey background; the hood under it is blue-green)
  const hsv = toHsv(rs);
  const background = [0, 1, 2].map((ch) => {
    const values: number[] = [];
    for (let y = 0; y < rs.height; y++) for (let x = 0; x < 12; x++) values.push(rs.at(x, y, ch));
    return median(values);
  });
  const ys = Array.from({ length: rs.height }, (_, r) => y1 - r / S);
  const { width, height } = rs;
  const warmAway = (i: number) => {
    const away = Math.hypot(rs.data[i * 3] - background[0], rs.data[i * 3 + 1] - background[1],
      rs.data[i * 3 + 2] - background[2]) > 28;
    const hue = hsv.data[i * 3];
    return away && (hue < 25 || hue > 165);
  };
  // (the hair hanging over the forehead isn't the forehead: above the eyes only skin, far lighter than the hair,
  // counts)
  const skin = (i: number) => hsv.data[i * 3 + 2] > 125 || ys[Math.floor(i / width)] < 5;
  const headR = open(Mask.where(width, height, warmAway), 3);
  const mR = open(Mask.where(width, height, (i) => warmAway(i) && skin(i)), 3);
  const mO = Mask.above(toGrey(silhouette), 128);
  const fR = frontLine(mR, x0);
  const fO = frontLine(mO, x0);
  const profile = profileReport(fR, fO, ys);
  if (sideAz !== 90) {
    report.add(`  (the side panel is turned about ${sideAz} deg, ours alike: the norms below are for a true profile)`);
  }
  report.add(...profile.lines);
  const profileJson = { ys, f: fR.map((v) => (Number.isFinite(v) ? v : null)) };
  await writeBytes(joinPath(out, 'turn-ref-profile.json'), JSON.stringify(profileJson));
  const overlay = new Drawing(anaglyph(rs, os));
  for (const [f, colour] of [[fR, [255, 0, 0]], [fO, [0, 255, 255]]] as const) {
    const points: Point[] = [];
    f.forEach((v, r) => {
      if (Number.isFinite(v)) points.push([Math.trunc((-v - x0) * S), r]);
    });
    for (let i = 1; i < points.length; i++) {
      if (Math.abs(points[i][0] - points[i - 1][0]) < 6 * S) overlay.line(points[i - 1], points[i], [...colour]);
    }
  }
  for (const [found, colour] of [[profile.reference, [255, 0, 0]], [profile.ours, [0, 255, 255]]] as const) {
    for (const [name, [forward, up]] of Object.entries(found ?? {})) {
      const p: Point = [Math.trunc((-forward - x0) * S), Math.trunc((y1 - up) * S)];
      overlay.dot(p, 4, [...colour]).text(name, p[0] - 40, p[1] + 4, [...colour], 11);
    }
  }
  // (the hair's outline too: ours with its hair against the reference's head)
  const outline = new Drawing(rs);
  for (const [mask, colour] of [[headR, [255, 0, 0]], [Mask.above(toGrey(withHair), 24), [0, 255, 255]]] as const) {
    for (const contour of outerContours(mask)) {
      if (contourArea(contour) > 2000) outline.polyline(contour, true, [...colour], 2);
    }
  }
  return [
    [labelled(rs, `reference side (turned about ${sideAz} deg)`), labelled(os, `ours at ${sideAz} deg`),
      labelled(cs, 'ours in clay'), overlay.label('profiles: reference red, ours cyan').picture()],
    [outline.label('head outline: reference red, ours (with hair) cyan').picture()],
  ];
}
