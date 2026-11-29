// Facelab's comparison, the appearance: proportions can match while the look doesn't (black brows, a beard like a
// mask, flat hair). Region by region in CIELAB on ours warped onto the reference (appearance frame): each region's
// colour, its lightness against the forehead's (the lighting cancels out) and its spread; the relief (forms 2 to 14 mm
// across, ours painted and in clay); the irises; the beard's tones and its edge down the cheeks; the mouth's width by
// the lips' colour; the eyes' look (ours from the eyeball the render shows); and the tone and likeness sheets.

import { applyColourMap, INFERNO, TWILIGHT_SHIFTED } from '../colormaps';
import { Drawing, labelled } from '../draw';
import { joinPath, writePicture } from '../files';
import { edgePixels, gaussianBlur, gaussianBlurRow, pieces } from '../filters';
import { left, py, right } from '../format';
import type { Point } from '../geometry';
import { Mask, polygonMask } from '../mask';
import { argMin, deviation, finiteMean, linspace, mean, median, percentile, percentiles, range } from '../numeric';
import { besideEachOther, Picture, toLab } from '../picture';
import { resize, rescale } from '../resample';
import { type Comparison, cropBox, eyeCentre, OVAL } from './context';
import {
  type AppearanceFrame, cropWindow, morph, oursThroughFrame, regions, up, windowBox, ZM,
} from './frame';

/** A region's colour on both: CIELAB means and the spread of its lightness. */
interface RegionTone {
  ref: number[];
  ours: number[];
  ref_sd: number;
  ours_sd: number;
  dE?: number;
}

/** a picture's mean of each channel where a mask is on */
function meanColour(picture: Picture, mask: Mask): number[] {
  return [0, 1, 2].map((channel) => mask.meanOf(picture, channel));
}

/** The appearance's measures and sheets; the forehead's lightness on both (the beard and shading read against it). */
export async function appearance(
  c: Comparison, frame: AppearanceFrame,
): Promise<{ foreheadRef: number; foreheadOurs: number }> {
  const masks = regions(frame);
  const tones = regionTones(c, frame, masks);
  const foreheadRef = tones.forehead.ref[0];
  const foreheadOurs = tones.forehead.ours[0];
  await relief(c, frame, masks);
  irises(c, frame, masks);
  beard(c, frame, masks, foreheadRef, foreheadOurs);
  mouthWidth(c, frame);
  await eyesLook(c, frame);
  await toneSheets(c, frame, masks);
  return { foreheadRef, foreheadOurs };
}

/** each region's colour on both, in the report and report.json */
function regionTones(c: Comparison, frame: AppearanceFrame, masks: Record<string, Mask>): Record<string, RegionTone> {
  const tones: Record<string, RegionTone> = {};
  for (const [name, mask] of Object.entries(masks)) {
    if (mask.count() < 4) continue;
    tones[name] = {
      ref: meanColour(frame.labR, mask),
      ours: meanColour(frame.labO, mask),
      ref_sd: deviation(mask.valuesOf(frame.labR)),
      ours_sd: deviation(mask.valuesOf(frame.labO)),
    };
  }
  const foreheadRef = tones.forehead.ref[0];
  const foreheadOurs = tones.forehead.ours[0];
  c.report.add('', "appearance (CIELAB; ours at the reference's resolution, warped onto its landmarks): L lightness " +
    '0..100, a green-red, b blue-yellow;');
  c.report.add('  "vs forehead" is the region\'s lightness minus the forehead\'s (the lighting cancels out), ' +
    '"sd" the spread of its lightness (texture, shading)');
  c.report.add(`  ${left('region', 14)} ${right('ref L    a    b', 17)}   ${right('ours L    a    b', 17)}   ` +
    `${right('dE', 5)}   ${right('vs forehead ref/ours', 21)}   ${right('sd ref/ours', 11)}`);
  const differences: number[] = [];
  for (const [name, tone] of Object.entries(tones)) {
    const [r, o] = [tone.ref, tone.ours];
    const dE = Math.hypot(o[0] - r[0], o[1] - r[1], o[2] - r[2]);
    tone.dE = dE;
    differences.push(dE);
    const lab = (v: number[]) => `${py(v[0], '5.1f')} ${py(v[1], '5.1f')} ${py(v[2], '5.1f')}`;
    c.report.add(`  ${left(name, 14)} ${lab(r)}   ${lab(o)}   ${py(dE, '5.1f')}   ` +
      `${py(r[0] - foreheadRef, '+8.1f')} / ${py(o[0] - foreheadOurs, '+6.1f')}   ` +
      `${py(tone.ref_sd, '5.1f')}/${py(tone.ours_sd, '4.1f')}`);
  }
  c.report.add(`  mean dE over the regions ${py(mean(differences), '.1f')}`);
  c.json.tone = tones;
  c.json.tone_dE = mean(differences);
  return tones;
}

/** a lightness band-passed: Gaussians of 0.035 and 0.22 eye distances apart */
function bandPass(lightness: Picture, unit: number): Picture {
  const fine = gaussianBlur(lightness, 0.035 * unit);
  const broad = gaussianBlur(lightness, 0.22 * unit);
  return fine.map((value, i) => value - broad.data[i]);
}

/**
 * The relief: the light and shade of forms a few mm to a couple of cm across (a cheekbone, a brow ridge, a jaw
 * standing out), the skin's fine texture and the broad fall of the light filtered off. A face whose bones stand out
 * shades strongly over them, a smooth one gently. Its spread per region, on the reference, ours painted and ours in
 * clay under the same light (the share of the relief that is the shape, not the paint); sheet-relief.png.
 */
async function relief(c: Comparison, frame: AppearanceFrame, masks: Record<string, Mask>): Promise<void> {
  const { at, unit } = frame;
  const reliefR = bandPass(frame.labR.channel(0), unit);
  const reliefO = bandPass(frame.labO.channel(0), unit);
  const clay = await oursThroughFrame(c, frame, 'ours-clay.png', 'area');
  const reliefC = clay ? bandPass(toLab(morph(clay, frame.LO4, frame.LR4, frame.triangles)).channel(0), unit) : null;
  const { width, height } = frame.ref4;
  const circle = (u: number, v: number, radius: number) => {
    const mask = new Mask(width, height);
    const [x, y] = at(u, v);
    const r = Math.round(radius * unit);
    const cx = Math.round(x);
    const cy = Math.round(y);
    for (let yy = Math.max(0, cy - r); yy <= Math.min(height - 1, cy + r); yy++) {
      for (let xx = Math.max(0, cx - r); xx <= Math.min(width - 1, cx + r); xx++) {
        if ((xx - cx) ** 2 + (yy - cy) ** 2 <= r * r) mask.data[yy * width + xx] = 1;
      }
    }
    return mask;
  };
  const reliefRegions: Record<string, Mask> = {
    forehead: masks.forehead,
    'temple R': circle(-0.95, -0.35, 0.13), 'temple L': circle(0.95, -0.35, 0.13),
    'brow R': masks['brow R'], 'brow L': masks['brow L'],
    'upper lid R': masks['upper lid R'], 'upper lid L': masks['upper lid L'],
    'under eye R': masks['under eye R'], 'under eye L': masks['under eye L'],
    'cheekbone R': circle(-0.72, 0.35, 0.16), 'cheekbone L': circle(0.72, 0.35, 0.16),
    'cheek R': circle(-0.7, 0.85, 0.16), 'cheek L': circle(0.7, 0.85, 0.16),
    'beside nose R': circle(-0.3, 0.45, 0.1), 'beside nose L': circle(0.3, 0.45, 0.1),
    'jaw R': masks['jaw R'], 'jaw L': masks['jaw L'], chin: masks.chin,
  };
  c.report.add('', "relief (lightness of forms 2-14 mm across, the texture and the light's broad fall filtered off): " +
    'its spread per region,');
  c.report.add('  ref / ours painted / ours in clay (the shape alone, same light); more: the forms there stand out ' +
    'more, or the paint is blotchier');
  const rows: Array<[number, number, number]> = [];
  for (const [name, mask] of Object.entries(reliefRegions)) {
    if (mask.count() < 4) continue;
    const a = deviation(mask.valuesOf(reliefR));
    const b = deviation(mask.valuesOf(reliefO));
    const clayed = reliefC ? deviation(mask.valuesOf(reliefC)) : NaN;
    rows.push([a, b, clayed]);
    c.report.add(`  ${left(name, 14)} ${py(a, '5.2f')} / ${py(b, '5.2f')} / ${py(clayed, '5.2f')}   ` +
      `painted ${py(b / Math.max(a, 1e-3), '4.1f')}x, clay ${py(clayed / Math.max(a, 1e-3), '4.1f')}x`);
  }
  c.report.add(`  all regions: ref ${py(mean(rows.map((r) => r[0])), '.2f')}, ours painted ` +
    `${py(mean(rows.map((r) => r[1])), '.2f')}, in clay ${py(finiteMean(rows.map((r) => r[2])), '.2f')}`);
  const cut = windowBox(frame, cropBox(c, OVAL, 0.35));
  const tile = (values: Picture) => {
    const coloured = applyColourMap(values.map((v) => Math.trunc(Math.min(255, Math.max(0, v * 6 + 128))), true),
      TWILIGHT_SHIFTED);
    const part = cropWindow(coloured, cut);
    return resize(part, 700, Math.trunc((700 * (cut[3] - cut[1])) / (cut[2] - cut[0])), 'area');
  };
  const tiles = [labelled(tile(reliefR), 'relief: reference'), labelled(tile(reliefO), 'ours painted')];
  if (reliefC) tiles.push(labelled(tile(reliefC), 'ours in clay'));
  await writePicture(joinPath(c.out, 'sheet-relief.png'), besideEachOther(tiles));
}

/**
 * The iris's own colour: at a full-body shot's resolution an iris is a few pixels, its mean mixed with the pupil,
 * lashes and the lid's shadow; its lightest quarter is the iris itself.
 */
function irises(c: Comparison, frame: AppearanceFrame, masks: Record<string, Mask>): void {
  for (const side of ['R', 'L']) {
    const mask = masks[`iris ring ${side}`];
    if (mask.count() < 8) continue;
    const lightest = (lab: Picture) => {
      const lightness = mask.valuesOf(lab, 0);
      const threshold = percentile(lightness, 75);
      const keep = Mask.where(mask.width, mask.height, (i) => mask.data[i] === 1 && lab.data[i * 3] >= threshold);
      return meanColour(lab, keep);
    };
    const [a, b] = [lightest(frame.labR), lightest(frame.labO)];
    const lab = (v: number[]) => `L ${py(v[0], '4.1f')} a ${py(v[1], '4.1f')} b ${py(v[2], '4.1f')}`;
    c.report.add(`  iris ${side} lightest quarter: ref ${lab(a)}   ours ${lab(b)}`);
  }
}

/**
 * The beard: hairs on skin, not a flat block. Its lightness percentiles (the darkest hairs .. the skin showing between
 * them) region by region, then the lightness down each cheek into it: where it starts and how softly (a block's edge
 * is hard).
 */
function beard(
  c: Comparison, frame: AppearanceFrame, masks: Record<string, Mask>, foreheadRef: number, foreheadOurs: number,
): void {
  c.report.add('', 'beard: lightness percentiles 10 / 50 / 90 (its dark hairs .. the skin between them), ref | ours');
  for (const name of ['moustache', 'chin', 'jaw R', 'jaw L', 'lower cheek R', 'lower cheek L']) {
    const mask = masks[name];
    if (mask.count() < 8) continue;
    const pr = percentiles(mask.valuesOf(frame.labR), [10, 50, 90]);
    const po = percentiles(mask.valuesOf(frame.labO), [10, 50, 90]);
    const three = (p: number[]) => p.map((v) => py(v, '5.1f')).join(' ');
    c.report.add(`  ${left(name, 14)} ${three(pr)}   |   ${three(po)}   spread ${py(pr[2] - pr[0], '5.1f')} | ` +
      `${py(po[2] - po[0], '5.1f')}`);
  }
  const blurredR = gaussianBlur(frame.labR.channel(0), 0.03 * frame.unit);
  const blurredO = gaussianBlur(frame.labO.channel(0), 0.03 * frame.unit);
  const valueAt = (picture: Picture, u: number, v: number) => {
    const [x, y] = frame.at(u, v);
    const column = Math.min(picture.width - 1, Math.max(0, Math.round(x)));
    const row = Math.min(picture.height - 1, Math.max(0, Math.round(y)));
    return picture.at(column, row);
  };
  const columns = [-0.75, -0.55, 0.55, 0.75];
  const rows = range(0.3, Math.min(frame.chinV, 2.2) + 1e-6, 0.1).map((v) => Math.round(v * 100) / 100);
  c.report.add("beard's edge down the cheek: lightness minus the forehead's at u eye distances from the middle " +
    '(- his right), by v below the eye line');
  c.report.add('  v      ' + columns.map((u) => `u ${py(u, '+.2f')} ref / ours`).join('   '));
  const profile = new Map(columns.map((u) => [u, [
    rows.map((v) => valueAt(blurredR, u, v) - foreheadRef),
    rows.map((v) => valueAt(blurredO, u, v) - foreheadOurs),
  ]]));
  rows.forEach((v, i) => {
    const cells = columns.map((u) => {
      const [ref, ours] = profile.get(u)!;
      return `     ${py(ref[i], '+6.1f')} / ${py(ours[i], '+6.1f')}`;
    });
    c.report.add(`  ${py(v, '4.1f')}   ${cells.join('   ')}`);
  });
  // (from the cheek's skin, the mean over v 0.3..0.5, down to the beard's darkest: where it's a quarter, half and three
  // quarters down)
  const edge = (values: number[]) => {
    const top = mean(values.slice(0, 3));
    const lowest = argMin(values);
    const bottom = values[lowest];
    if (top - bottom < 4) return null;
    const cross = (share: number) => {
      for (let i = 0; i <= lowest; i++) if (values[i] <= top - share * (top - bottom)) return rows[i];
      return NaN;
    };
    return [cross(0.25), cross(0.5), cross(0.75), top - bottom];
  };
  const show = (e: number[] | null) => (e === null ? 'no edge'
    : `starts ${py(e[0], '.2f')}, half ${py(e[1], '.2f')}, 3/4 ${py(e[2], '.2f')} (width ${py(e[2] - e[0], '.2f')}), ` +
      `drop ${py(e[3], '4.1f')}`);
  for (const u of columns) {
    const [ref, ours] = profile.get(u)!;
    c.report.add(`  u ${py(u, '+.2f')}: ref ${show(edge(ref))}   ours ${show(edge(ours))}`);
  }
}

/**
 * The mouth's width by the lips' colour (the detector places our mouth's corners by its own idea of a mouth: they
 * barely moved when our lips widened 13%): out along the eye line from the mouth's middle, the redness (a*) of the
 * reddest pixel across the lips, until it falls halfway from the lips' to the skin's beside the mouth.
 */
function lipWidth(frame: AppearanceFrame, lab: Picture, L: Point[]): [number, number, number] {
  const { ex, ey, unit } = frame;
  const middle: Point = [(L[13][0] + L[14][0]) / 2, (L[13][1] + L[14][1]) / 2];
  const steps = range(-0.65, 0.651, 0.01);
  const redness = (s: number) => {
    const values: number[] = [];
    for (const q of linspace(-0.06, 0.06, 7)) {
      const x = Math.round(middle[0] + (s * ex[0] + q * ey[0]) * unit);
      const y = Math.round(middle[1] + (s * ex[1] + q * ey[1]) * unit);
      if (lab.inside(x, y)) values.push(lab.at(x, y, 1));
    }
    return values.length ? Math.max(...values) : NaN;
  };
  const along = gaussianBlurRow(steps.map(redness), 1.5);
  const lip = median(along.filter((_, i) => Math.abs(steps[i]) < 0.12));
  const skin = median(along.filter((_, i) => Math.abs(steps[i]) > 0.58));
  const half = (lip + skin) / 2;
  const start = argMin(steps.map(Math.abs));
  let width = 0;
  for (const sign of [-1, 1]) {
    let i = start;
    while (i + sign >= 0 && i + sign < steps.length && along[i + sign] > half) i += sign;
    width += Math.abs(steps[i]);
  }
  return [width, lip, skin];
}

/** the mouth's width by its colour on both */
function mouthWidth(c: Comparison, frame: AppearanceFrame): void {
  const [refWidth, refLip, refSkin] = lipWidth(frame, frame.labR, frame.LR4);
  const [ourWidth, ourLip, ourSkin] = lipWidth(frame, frame.labU, frame.LO4);
  c.report.add('', `mouth width by the lips' colour (eye distances): ref ${py(refWidth, '.3f')}  ours ` +
    `${py(ourWidth, '.3f')}  (${py((ourWidth / refWidth - 1) * 100, '+.0f')}%)   lips' redness a* ref ` +
    `${py(refLip, '.1f')} ours ${py(ourLip, '.1f')}, beside them ref ${py(refSkin, '.1f')} ours ${py(ourSkin, '.1f')}`);
}

/** An eye's pixels in the zoomed window, its iris's centre and radius. */
interface EyePixels {
  xs: number[];
  ys: number[];
  iris: Point;
  radius: number;
}

/** an eye's width along an axis and its heights across it at 15, 30, 50, 70 and 85% of the way */
function eyeProfile(eye: EyePixels, centre: Point, along: Point, across: Point): [number, number[]] {
  const t = eye.xs.map((x, i) => (x - centre[0]) * along[0] + (eye.ys[i] - centre[1]) * along[1]);
  const h = eye.xs.map((x, i) => (x - centre[0]) * across[0] + (eye.ys[i] - centre[1]) * across[1]);
  const t0 = Math.min(...t);
  const width = Math.max(...t) - t0;
  const heights = [0.15, 0.3, 0.5, 0.7, 0.85].map((share) => {
    const picked = h.filter((_, i) => Math.abs(t[i] - (t0 + share * width)) < 0.02 * width + 1);
    return picked.length ? Math.max(...picked) - Math.min(...picked) : 0;
  });
  return [width, heights];
}

/** the reference's eye from its lid contour */
function referenceEye(frame: AppearanceFrame, side: 'R' | 'L'): EyePixels {
  const L = frame.LR4;
  const [inner, outer, upper, lower, iris] = side === 'R'
    ? [133, 33, [173, 157, 158, 159, 160, 161, 246], [155, 154, 153, 145, 144, 163, 7], 468]
    : [362, 263, [398, 384, 385, 386, 387, 388, 466], [382, 381, 380, 374, 373, 390, 249], 473];
  const outline = [L[inner], ...upper.map((i) => L[i]), L[outer], ...[...lower].reverse().map((i) => L[i])];
  const mask = polygonMask(frame.ref4.width, frame.ref4.height, outline);
  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 0; i < mask.data.length; i++) {
    if (!mask.data[i]) continue;
    xs.push(i % mask.width);
    ys.push(Math.floor(i / mask.width));
  }
  const radius = mean([1, 2, 3, 4].map((k) => Math.hypot(L[iris + k][0] - L[iris][0], L[iris + k][1] - L[iris][1])));
  return { xs, ys, iris: L[iris], radius };
}

/** our eye from the eyeball the render shows (ours-parts.png's cyan), its iris from its darker pixels */
function ourEye(frame: AppearanceFrame, eyes: Mask | null, side: 'R' | 'L'): EyePixels | null {
  if (!eyes) return null;
  const centre = eyeCentre(frame.LR4, side === 'R' ? 'r' : 'l');
  const found = pieces(eyes);
  let best = 0;
  let bestDistance = 1e9;
  const members = new Map<number, number[]>();
  for (let i = 0; i < found.labels.length; i++) {
    const label = found.labels[i];
    if (!label) continue;
    const list = members.get(label);
    if (list) list.push(i);
    else members.set(label, [i]);
  }
  for (const [label, indices] of members) {
    if (indices.length < 20) continue;
    const mx = mean(indices.map((i) => i % eyes.width));
    const my = mean(indices.map((i) => Math.floor(i / eyes.width)));
    const away = Math.hypot(mx - centre[0], my - centre[1]);
    if (away < bestDistance) {
      bestDistance = away;
      best = label;
    }
  }
  if (!best) return null;
  const indices = members.get(best)!;
  const xs = indices.map((i) => i % eyes.width);
  const ys = indices.map((i) => Math.floor(i / eyes.width));
  // (the iris: the eyeball's darker pixels; its centre and radius from their spread along the eye line)
  const lightness = indices.map((i) => frame.labU.data[i * 3]);
  const [p35, p90] = percentiles(lightness, [35, 90]);
  const dark = lightness.map((value) => value < p35 + 0.5 * (p90 - p35) * 0.4);
  const darkX = xs.filter((_, i) => dark[i]);
  const darkY = ys.filter((_, i) => dark[i]);
  const cx = mean(darkX);
  const cy = mean(darkY);
  const t = darkX.map((x, i) => (x - cx) * frame.ex[0] + (darkY[i] - cy) * frame.ex[1]);
  const radius = (percentile(t, 97) - percentile(t, 3)) / 2;
  return { xs, ys, iris: [cx, cy], radius };
}

/**
 * The eyes' look: the reference's opening from the detector's lid contour (reliable on a photo), ours from the
 * render's own mask of the eyeball that shows (on our render the detector draws its idea of an eye, and missed that
 * ours was a slot): width and height, height across it from the inner corner to the outer (an almond tapers to its
 * corners, a slot stays tall), the iris across against the eye, the white either side of it (against the iris's area).
 */
async function eyesLook(c: Comparison, frame: AppearanceFrame): Promise<void> {
  const parts = await oursThroughFrame(c, frame, 'ours-parts.png', 'nearest');
  // (the eyes' cyan as drawn: the parts are read back as the flat colours they were given, facelab's masks.ts; three's
  // grade had lifted its red to 120-200)
  const eyes = parts ? Mask.where(parts.width, parts.height,
    (i) => parts.data[i * 3 + 2] > 200 && parts.data[i * 3 + 1] > 200 && parts.data[i * 3] < 60) : null;
  c.report.add('', "eyes' look: the reference's lid contour, ours the eyeball the render shows; width and " +
    'height (eye distances), height from the inner');
  c.report.add('  corner to the outer (shares of its tallest), the iris across against the eye, the white either ' +
    'side of it (area against the iris)');
  for (const side of ['R', 'L'] as const) {
    const eyesFound = [referenceEye(frame, side), ourEye(frame, eyes, side)];
    const [ref, ours] = eyesFound.map((eye) => eye && eyeLook(frame, eye, side));
    if (!ref || !ours) continue;
    const across = (heights: number[]) => heights.map((h) => py(h, '.2f')).join(' ');
    const width = `${py(ref.width, '.3f')} / ${py(ours.width, '.3f')}`;
    const height = `${py(ref.height, '.3f')} / ${py(ours.height, '.3f')}`;
    c.report.add(`  ${side} width ${width}   height ${height}   ` +
      `height across ref ${across(ref.across)}   ours ${across(ours.across)}`);
    const white = (look: typeof ref) => `${py(look.inner, '.2f')} | ${py(look.outer, '.2f')}`;
    c.report.add(`  ${side} iris / eye width ${py(ref.iris, '.2f')} / ${py(ours.iris, '.2f')}   white inner | outer: ` +
      `ref ${white(ref)}   ours ${white(ours)}`);
  }
}

/** an eye's measures from its pixels */
function eyeLook(frame: AppearanceFrame, eye: EyePixels, side: 'R' | 'L') {
  const { ex, ey, unit } = frame;
  const centre: Point = [mean(eye.xs), mean(eye.ys)];
  const [width, heights] = eyeProfile(eye, centre, ex, ey);
  const tallest = Math.max(...heights) || 1;
  // (inner corner first)
  const across = (side === 'L' ? [...heights].reverse() : heights).map((h) => h / tallest);
  const area = Math.PI * eye.radius * eye.radius;
  let inner = 0;
  let outer = 0;
  eye.xs.forEach((x, i) => {
    const dx = x - eye.iris[0];
    const dy = eye.ys[i] - eye.iris[1];
    if (Math.hypot(dx, dy) <= eye.radius * 1.05) return;
    const t = dx * ex[0] + dy * ex[1];
    if (t * (side === 'R' ? 1 : -1) > 0) inner++;
    else outer++;
  });
  return {
    width: width / unit, height: tallest / unit, across, iris: (2 * eye.radius) / width, inner: inner / area,
    outer: outer / area,
  };
}

/** the tone and likeness sheets: reference, ours at its resolution, ours warped, the colour difference, the regions */
async function toneSheets(c: Comparison, frame: AppearanceFrame, masks: Record<string, Mask>): Promise<void> {
  // (the colour difference blurred over about a reference pixel: its noise isn't a difference)
  const blurredO = gaussianBlur(frame.labO, ZM);
  const blurredR = gaussianBlur(frame.labR, ZM);
  const difference = new Picture(blurredO.width, blurredO.height, 1, true);
  for (let i = 0; i < difference.data.length; i++) {
    const channel = (k: number) => blurredO.data[i * 3 + k] - blurredR.data[i * 3 + k];
    const dE = Math.hypot(channel(0), channel(1), channel(2));
    difference.data[i] = Math.trunc(Math.min(255, (dE / 40) * 255));
  }
  const heat = applyColourMap(difference, INFERNO);
  const box = windowBox(frame, cropBox(c, OVAL, 0.45));
  const regionsDrawn = new Drawing(cropWindow(frame.ref4, box));
  for (const mask of Object.values(masks)) {
    const edge = edgePixels(mask).map(([x, y]) => [x - Math.max(0, box[0]), y - Math.max(0, box[1])] as Point);
    regionsDrawn.pixels(edge, [255, 255, 0]);
  }
  const shown = regionsDrawn.picture();
  let zoom = Math.max(1, Math.round(600 / shown.width));
  const big = (picture: Picture) => rescale(picture, zoom, 'cubic');
  await writePicture(joinPath(c.out, 'sheet-tone.png'), besideEachOther([
    labelled(big(cropWindow(frame.ref4, box)), 'reference'),
    labelled(big(cropWindow(frame.ours4, box)), 'ours at its resolution'),
    labelled(big(cropWindow(frame.morphed, box)), 'ours warped onto it'),
    labelled(big(cropWindow(heat, box)), 'colour difference (dE 0..40)'),
    labelled(big(shown), 'regions'),
  ]));
  // the whole head at the reference's resolution, side by side: how alike they look at the detail the reference has
  const head = windowBox(frame, cropBox(c, OVAL, 1.1));
  zoom = Math.max(1, Math.round(900 / (head[2] - head[0])));
  await writePicture(joinPath(c.out, 'sheet-likeness.png'), besideEachOther([
    labelled(big(cropWindow(frame.ref4, head)), 'reference'),
    labelled(big(cropWindow(frame.ours4, head)), "ours at the reference's resolution"),
  ]));
}
