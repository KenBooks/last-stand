// Facelab's profile measures (sideprofile.py until #975): the face's profile in a side view, measured alike on a
// reference and on ours (turn.ts): soft-tissue landmarks down it and the angles and distances anthropometry gives
// norms for. A profile is `f`, how far forward the head reaches (mm, + forward of the near eye), at heights `ys`
// (mm above the eye), running down; NaN where nothing.

import { left, py } from './format';
import type { Point } from './geometry';

/** the row nearest a height */
function rowOf(ys: number[], y: number): number {
  let best = 0;
  for (let i = 1; i < ys.length; i++) if (Math.abs(ys[i] - y) < Math.abs(ys[best] - y)) best = i;
  return best;
}

/**
 * the point between heights ya and yb (mm, either order) where the profile reaches furthest forward (`most`) or back
 */
function extreme(f: number[], ys: number[], ya: number, yb: number, most: boolean): Point {
  const [a, b] = [rowOf(ys, ya), rowOf(ys, yb)].sort((p, q) => p - q);
  let best = -1;
  for (let r = a; r <= b; r++) {
    if (!Number.isFinite(f[r])) continue;
    if (best < 0 || (most ? f[r] > f[best] : f[r] < f[best])) best = r;
  }
  if (best < 0) throw new Error(`nothing between ${ya.toFixed(0)} and ${yb.toFixed(0)} mm`);
  return [f[best], ys[best]];
}

/** Soft-tissue landmarks down a profile, each the furthest forward or back point of its stretch: (forward, up) mm. */
export function profilePoints(f: number[], ys: number[]): Record<string, Point> {
  const P: Record<string, Point> = {};
  P.Prn = extreme(f, ys, -15, -75, true); // nose tip
  P.N = extreme(f, ys, P.Prn[1] + 22, P.Prn[1] + 48, false); // nasion: the deepest point above it
  P.G = extreme(f, ys, P.N[1] + 3, P.N[1] + 22, true); // glabella: the brow's most forward point
  P.Sn = extreme(f, ys, P.Prn[1] - 6, P.Prn[1] - 28, false); // subnasale
  P.Ls = extreme(f, ys, P.Sn[1] - 3, P.Sn[1] - 20, true); // upper lip
  P.Li = extreme(f, ys, P.Ls[1] - 6, P.Ls[1] - 26, true); // lower lip
  P.Sto = extreme(f, ys, P.Ls[1] - 1, P.Li[1] + 1, false); // the lips' meeting
  P.Sm = extreme(f, ys, P.Li[1] - 3, P.Li[1] - 25, false); // the fold under the lower lip
  P.Pg = extreme(f, ys, P.Sm[1] - 3, P.Sm[1] - 32, true); // chin
  // the chin's bottom: the lowest row still within 12 mm of the chin's front
  let r = rowOf(ys, P.Pg[1]);
  while (r + 1 < f.length && Number.isFinite(f[r + 1]) && f[r + 1] > P.Pg[0] - 12) r++;
  P.Me = [f[r], ys[r]];
  // a point on the columella (the nose's underside) halfway from the tip to the subnasale
  const yc = (P.Prn[1] + P.Sn[1]) / 2;
  P.Cm = [f[rowOf(ys, yc)], yc];
  return P;
}

/** the angle at b between a and c, degrees */
function angle(a: Point, b: Point, c: Point): number {
  const u = [a[0] - b[0], a[1] - b[1]];
  const v = [c[0] - b[0], c[1] - b[1]];
  const cosine = (u[0] * v[0] + u[1] * v[1]) / Math.hypot(u[0], u[1]) / Math.hypot(v[0], v[1]);
  return (Math.acos(Math.min(1, Math.max(-1, cosine))) * 180) / Math.PI;
}

/** how far a lip is behind (-) the line from the nose tip to the chin (mm) */
function eLine(P: Record<string, Point>, key: string): number {
  const [a, b, p] = [P.Prn, P.Pg, P[key]];
  const d = [b[0] - a[0], b[1] - a[1]];
  const length = Math.hypot(d[0], d[1]);
  let normal = [d[1] / length, -d[0] / length];
  if (normal[0] < 0) normal = [-normal[0], -normal[1]];
  return (p[0] - a[0]) * normal[0] + (p[1] - a[1]) * normal[1];
}

/** each measure's name, how it is read off the landmarks, and the norm for a man's face where there is one */
const MEASURES: Array<[string, (P: Record<string, Point>) => number, string]> = [
  ['facial convexity G-Sn-Pg (deg)', (P) => angle(P.G, P.Sn, P.Pg), '165 +- 5'],
  ['nasofrontal G-N-Prn (deg)', (P) => angle(P.G, P.N, P.Prn), '115-135'],
  ['nasolabial Cm-Sn-Ls (deg)', (P) => angle(P.Cm, P.Sn, P.Ls), '90-110'],
  ['upper lip to the E-line (mm)', (P) => eLine(P, 'Ls'), '-4'],
  ['lower lip to the E-line (mm)', (P) => eLine(P, 'Li'), '-2'],
  ['nose projection, tip ahead of Sn (mm)', (P) => P.Prn[0] - P.Sn[0], '~17-20'],
  ['nose length N-Prn (mm)', (P) => Math.hypot(P.Prn[0] - P.N[0], P.Prn[1] - P.N[1]), '~50-55'],
  ['glabella ahead of the nasion (mm)', (P) => P.G[0] - P.N[0], ''],
  ['chin (Pg) ahead of the nasion (mm)', (P) => P.Pg[0] - P.N[0], '~0 (beard adds ~5)'],
  ['chin (Pg) ahead of the lower lip (mm)', (P) => P.Pg[0] - P.Li[0], ''],
  ['mid face N-Sn (mm)', (P) => P.N[1] - P.Sn[1], '~55'],
  ['lower face Sn-Me (mm)', (P) => P.Sn[1] - P.Me[1], '~65-70 (beard adds ~5)'],
  ['upper lip Sn-Sto (mm)', (P) => P.Sn[1] - P.Sto[1], '~20-22'],
  ['nasion above the eye (mm)', (P) => P.N[1], ''],
  ['nasion ahead of the eye (mm)', (P) => P.N[0], ''],
];

/** The profile's measures and the profile row by row, the reference's beside ours; both profiles' landmarks. */
export function profileReport(
  fR: number[], fO: number[], ys: number[], beard = "the reference's chin and lips under its beard",
): { lines: string[]; reference: Record<string, Point> | null; ours: Record<string, Point> | null } {
  const lines = ['', `profile (the side view, mm from the near eye; ${beard}): reference, ours, norm`];
  let reference: Record<string, Point> | null = null;
  let ours: Record<string, Point> | null = null;
  try {
    reference = profilePoints(fR, ys);
    ours = profilePoints(fO, ys);
    for (const [name, measure, norm] of MEASURES) {
      lines.push(`  ${left(name, 40)} ${py(measure(reference), '+7.1f')} ${py(measure(ours), '+7.1f')}   ${norm}`);
    }
  } catch (error) {
    // (a profile the search can't follow: the rows below still show it)
    lines.push(`  landmarks not found (${(error as Error).message})`);
  }
  lines.push('  the profile, forward of the near eye (mm) by height (mm above it): reference, ours, ours minus the ' +
    'reference');
  for (let y = 40; y >= -150; y -= 10) {
    const a = fR[rowOf(ys, y)];
    const b = fO[rowOf(ys, y)];
    lines.push(Number.isFinite(a) && Number.isFinite(b)
      ? `    ${py(y, '+5d')}  ${py(a, '+7.1f')} ${py(b, '+7.1f')} ${py(b - a, '+6.1f')}`
      : `    ${py(y, '+5d')}       .       .`);
  }
  return { lines, reference, ours };
}
