// Colossus Form's shell (combat/colossusState.ts, docs/agents/colossus-form.md): a body of stone grown over the warrior,
// broader than he is: plates of rock curved round his trunk and limbs, layered as shingles over his back and shoulders,
// each chipped at its edges, banded with its strata and streaked with moss and dust (in its vertex colours), and under
// them a core of ember heat that shows through every gap between plates as a glowing fault line, and through his helm's
// eye slit. His helm is sculpted of three stones (a cranium, a heavy brow, a jaw guard), the slit the gap between them.
// Every plate rides one of his joints (`Joints`), so it moves with his pose; the plates of a joint are merged by their
// layer into one mesh, which grows from nothing in its turn as the form takes him (`ColossusShell.grow`, shins first,
// helm last) and falls off him at its end (`crumble`). His weapon and shield grow with him (`WEAPON`), as a giant's
// would. Each mesh draws alone (`userData.drawsAlone`): merged with his body (`models/heroAsOne.ts`) its own scale would
// be baked in. Built once a model, the first time the form takes him; its geometry is made once a detail and shared by
// every build.
import {
  Attribute, CanvasTexture, Color, Geometry, Material, Mesh, Node, Quat, RepeatWrapping, Vec3, mergeGeometries,
} from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { createKit } from '../../core/materials';
import { canvasOf, ctx2d, pbrMaterialMaps, rock, textureFromCanvas } from '../../core/textures';
import { mulberry } from '../../util';
import { lod } from './detail';
import { noise3, taperTube } from './shapes';
import type { Joints } from './rig';
import type { Model } from '../../types';

/** the ember's glow in the cracks: a molten orange, the stone's heat inside it */
export const COLOSSUS_GLOW = 0xff7a2a;
/** the ember's strength at its full (the cracks are narrow: a little over the runes' was) */
const EMBER = 3.6;
/** his weapon's and his shield's size in the form, times their own (his body is broadened by the shell, so they're
 *  grown with it, or they read as a child's in a giant's hand) */
const WEAPON = 1.3;

type Kit = ReturnType<typeof createKit>;
type JointName = Exclude<keyof Joints, 'P' | 'chestMesh'>;
type Radii = (v: number) => [number, number];

/** A plate of rock: a slab curved round its joint's Y axis between angles `a` (0 is +z, his front; a quarter turn is +x,
 *  his left) and heights `y`, at radii `r` by its height's share (inside face), `thick` deep, swelling `bulge` in its
 *  middle; then turned (`turn`) and moved (`at`). `layer` names the mesh of its joint it's merged into. */
interface Plate {
  on: JointName; layer: string;
  a: [number, number]; y: [number, number]; r: Radii | [number, number];
  thick: number; bulge?: number; turn?: [number, number, number]; at?: [number, number, number];
  /** hanging moss strands off its lower edge (how many) */
  moss?: number;
}

/** A core of ember under a joint's plates: an ellipsoid at `at` of radii `size`. */
interface Core { on: JointName; at: [number, number, number]; size: [number, number, number] }

const L = (on: 'L' | 'R', name: string): JointName => `${name}${on}` as JointName;
/** a plate on the left and its mirror on the right (its angles and its x turned round) */
function both(make: (side: 'L' | 'R', s: number) => Plate[]): Plate[] {
  const left = make('L', 1);
  const right = make('R', -1);
  for (const p of right) {
    p.a = [-p.a[1], -p.a[0]];
    if (p.at) p.at = [-p.at[0], p.at[1], p.at[2]];
    if (p.turn) p.turn = [p.turn[0], -p.turn[1], -p.turn[2]];
  }
  return [...left, ...right];
}
/** a dome's radius at height share `v`: `r` to `from` of its height, closing to `top` of it at the top */
const dome = (rx: number, rz: number, from: number, top = 0.25): Radii => (v) => {
  const k = v <= from ? 1 : Math.max(top, Math.sqrt(1 - ((v - from) / (1 - from)) ** 2));
  return [rx * k, rz * k];
};
const taper = (rx0: number, rz0: number, rx1: number, rz1: number): Radii => (v) =>
  [rx0 + (rx1 - rx0) * v, rz0 + (rz1 - rz0) * v];

const PI = Math.PI;
const PLATES: Plate[] = [
  // --- the legs: a greave round each shin but its inner side, a cap over the knee, a stone over the foot
  ...both((s) => [
    { on: L(s, 'knee'), layer: 'greave', a: [-0.95, 0.85], y: [-0.37, -0.02], r: taper(0.083, 0.078, 0.1, 0.098), thick: 0.058, bulge: 0.012 },
    { on: L(s, 'knee'), layer: 'greave', a: [0.95, 2.3], y: [-0.35, -0.05], r: taper(0.08, 0.08, 0.098, 0.096), thick: 0.055 },
    { on: L(s, 'knee'), layer: 'greave', a: [2.4, 3.55], y: [-0.3, -0.06], r: taper(0.08, 0.08, 0.1, 0.098), thick: 0.052, moss: 1 },
    { on: L(s, 'knee'), layer: 'kneecap', a: [-0.8, 0.8], y: [-0.07, 0.08], r: [0.112, 0.112], thick: 0.065, bulge: 0.03 },
    { on: L(s, 'ankle'), layer: 'boot', a: [-1.9, 1.9], y: [-0.07, 0.02], r: [0.092, 0.1], thick: 0.046 },
    { on: L(s, 'ankle'), layer: 'boot', a: [-0.8, 0.8], y: [-0.05, 0.035], r: [0.06, 0.05], thick: 0.046, bulge: 0.02, turn: [PI / 2, 0, 0], at: [0, -0.02, 0.12] },
    // (the thigh's: before it and at its outside, the inside left open for the legs to pass)
    { on: L(s, 'thigh'), layer: 'thigh', a: [-0.75, 0.55], y: [-0.33, -0.06], r: taper(0.11, 0.11, 0.135, 0.13), thick: 0.065, bulge: 0.02 },
    { on: L(s, 'thigh'), layer: 'thigh', a: [0.65, 2.1], y: [-0.36, -0.02], r: taper(0.115, 0.11, 0.14, 0.13), thick: 0.072, bulge: 0.02, moss: 1 },
  ]),
  // --- the hips: a belt of six stones
  ...both(() => [
    { on: 'hips', layer: 'belt', a: [0.04, 0.95], y: [-0.07, 0.07], r: [0.24, 0.2], thick: 0.072, bulge: 0.015 },
    { on: 'hips', layer: 'belt', a: [1.02, 2.0], y: [-0.08, 0.075], r: [0.245, 0.2], thick: 0.078, bulge: 0.015 },
    { on: 'hips', layer: 'belt', a: [2.08, 3.1], y: [-0.07, 0.07], r: [0.24, 0.2], thick: 0.072, bulge: 0.015 },
  ]),
  // --- the belly: two rows before, the flanks, two behind
  ...both((_s, k) => (k > 0 ? [
    { on: 'spine', layer: 'belly', a: [0.05, 0.95], y: [-0.01, 0.135], r: [0.225, 0.19], thick: 0.065, bulge: 0.008 },
    { on: 'spine', layer: 'belly', a: [0.05, 0.8], y: [0.148, 0.215], r: [0.235, 0.195], thick: 0.072, bulge: 0.008 },
    { on: 'spine', layer: 'belly', a: [1.02, 1.95], y: [0.0, 0.2], r: [0.23, 0.19], thick: 0.065, bulge: 0.006 },
    { on: 'spine', layer: 'belly', a: [2.02, 3.1], y: [-0.01, 0.2], r: [0.23, 0.195], thick: 0.072, bulge: 0.01 },
  ] : [
    { on: 'spine', layer: 'belly', a: [0.05, 0.7], y: [-0.01, 0.075], r: [0.225, 0.19], thick: 0.065, bulge: 0.008 },
    { on: 'spine', layer: 'belly', a: [0.05, 1.0], y: [0.088, 0.215], r: [0.235, 0.195], thick: 0.072, bulge: 0.008 },
    { on: 'spine', layer: 'belly', a: [0.78, 1.95], y: [-0.01, 0.08], r: [0.23, 0.19], thick: 0.065, bulge: 0.006 },
    { on: 'spine', layer: 'belly', a: [1.08, 1.95], y: [0.09, 0.21], r: [0.23, 0.19], thick: 0.065, bulge: 0.006 },
    { on: 'spine', layer: 'belly', a: [2.02, 3.1], y: [-0.01, 0.2], r: [0.23, 0.195], thick: 0.072, bulge: 0.01 },
  ])),
  // --- the chest: a great plate over each breast, the flanks under the arms, the back as shingles, a hump over his
  // shoulders behind and a collar of stone his head sits sunk in
  ...both((_s, k) => [
    { on: 'chest', layer: 'breast', a: [0.05, 1.2], y: [k > 0 ? 0.1 : 0.06, 0.33], r: taper(0.245, 0.2, 0.29, 0.215), thick: 0.098, bulge: 0.012 },
    { on: 'chest', layer: 'breast', a: [0.05, 1.05], y: [-0.04, k > 0 ? 0.095 : 0.055], r: taper(0.235, 0.195, 0.245, 0.2), thick: 0.078, bulge: 0.008 },
    { on: 'chest', layer: 'breast', a: [1.25, 1.95], y: [-0.04, 0.27], r: taper(0.23, 0.19, 0.27, 0.205), thick: 0.065 },
    { on: 'chest', layer: 'back', a: [2.0, 3.12], y: [-0.04, 0.14], r: [0.24, 0.2], thick: 0.078, bulge: 0.02 },
    { on: 'chest', layer: 'back', a: [1.95, 3.1], y: [0.11, 0.3], r: taper(0.255, 0.215, 0.29, 0.225), thick: 0.091, bulge: 0.03, moss: 2 },
    { on: 'chest', layer: 'collar', a: [0.15, 1.25], y: [0.25, 0.33], r: [0.15, 0.14], thick: 0.065, bulge: 0.01 },
    { on: 'chest', layer: 'collar', a: [1.3, 2.9], y: [0.24, 0.38], r: taper(0.17, 0.15, 0.14, 0.13), thick: 0.078, bulge: 0.015 },
  ]),
  { on: 'chest', layer: 'hump', a: [2.55, 3.73], y: [0.17, 0.4], r: taper(0.27, 0.24, 0.2, 0.2), thick: 0.117, bulge: 0.05, moss: 3 },
  // --- the shoulders: a domed stone over each, two slabs stacked down the arm under it
  ...both((s, k) => [
    { on: L(s, 'shoulder'), layer: 'pauldron', a: [PI / 2 - 2.1, PI / 2 + 2.1], y: [-0.03, 0.16], r: dome(0.17, 0.165, 0.3, 0.2), thick: 0.098, bulge: 0.025, at: [k * 0.025, 0, 0], moss: 3 },
    { on: L(s, 'shoulder'), layer: 'pauldron', a: [PI / 2 - 1.75, PI / 2 + 1.75], y: [-0.12, 0.02], r: [0.16, 0.155], thick: 0.078, bulge: 0.015, at: [k * 0.02, 0, 0] },
    { on: L(s, 'shoulder'), layer: 'pauldron', a: [PI / 2 - 1.55, PI / 2 + 1.55], y: [-0.2, -0.09], r: [0.135, 0.13], thick: 0.072, bulge: 0.012, at: [k * 0.012, 0, 0], moss: 1 },
    // (the upper arm under them: before, outside, behind)
    { on: L(s, 'shoulder'), layer: 'arm', a: [-1.2, 0.5], y: [-0.29, -0.15], r: [0.092, 0.092], thick: 0.052, bulge: 0.01 },
    { on: L(s, 'shoulder'), layer: 'arm', a: [2.65, 4.4], y: [-0.29, -0.15], r: [0.092, 0.092], thick: 0.052, bulge: 0.01 },
    // --- the forearm: a gauntlet of three rings flaring to the wrist
    { on: L(s, 'elbow'), layer: 'gauntlet', a: [-1.2, 1.2], y: [-0.11, 0.02], r: [0.082, 0.082], thick: 0.052, bulge: 0.01 },
    { on: L(s, 'elbow'), layer: 'gauntlet', a: [1.3, 3.3], y: [-0.11, 0.03], r: [0.084, 0.084], thick: 0.055, bulge: 0.012 },
    { on: L(s, 'elbow'), layer: 'gauntlet', a: [3.4, 4.95], y: [-0.11, 0.0], r: [0.08, 0.08], thick: 0.046 },
    { on: L(s, 'elbow'), layer: 'gauntlet', a: [-1.05, 1.35], y: [-0.27, -0.1], r: taper(0.088, 0.088, 0.104, 0.104), thick: 0.058, bulge: 0.015 },
    { on: L(s, 'elbow'), layer: 'gauntlet', a: [1.45, 3.45], y: [-0.28, -0.1], r: taper(0.09, 0.09, 0.108, 0.108), thick: 0.065, bulge: 0.015 },
    { on: L(s, 'elbow'), layer: 'gauntlet', a: [3.55, 5.1], y: [-0.26, -0.11], r: taper(0.086, 0.086, 0.1, 0.1), thick: 0.052 },
    // (the back of the hand and its knuckles, the palm's side, -z, left open for what it holds)
    { on: L(s, 'hand'), layer: 'fist', a: [-0.95, 0.95], y: [-0.08, 0.0], r: [0.052, 0.05], thick: 0.039, bulge: 0.012 },
    { on: L(s, 'hand'), layer: 'fist', a: [-1.05, 1.05], y: [-0.135, -0.075], r: [0.058, 0.056], thick: 0.046, bulge: 0.015 },
  ]),
  // --- the helm: a cranium round his head but its face, a crown over it, a heavy brow, and a jaw guard under the slit
  { on: 'head', layer: 'helm', a: [0.95, 2 * PI - 0.95], y: [-0.03, 0.25], r: dome(0.175, 0.18, 0.45, 0.35), thick: 0.078, bulge: 0.015 },
  { on: 'head', layer: 'helm', a: [-PI, PI], y: [0.18, 0.31], r: dome(0.155, 0.16, 0.0, 0.12), thick: 0.072, bulge: 0.02 },
  { on: 'head', layer: 'helm', a: [-1.15, 1.15], y: [0.124, 0.215], r: taper(0.176, 0.176, 0.168, 0.168), thick: 0.085, bulge: 0.03 },
  { on: 'head', layer: 'helm', a: [-0.16, 0.16], y: [0.05, 0.2], r: taper(0.172, 0.172, 0.18, 0.18), thick: 0.05, bulge: 0.01 },
  { on: 'head', layer: 'helm', a: [-1.1, 1.1], y: [-0.06, 0.106], r: taper(0.13, 0.13, 0.165, 0.165), thick: 0.078, bulge: 0.025 },
];

const CORES: Core[] = [
  ...(['L', 'R'] as const).flatMap((s): Core[] => [
    { on: L(s, 'knee'), at: [0, -0.18, 0], size: [0.08, 0.19, 0.08] },
    { on: L(s, 'thigh'), at: [0, -0.2, 0], size: [0.11, 0.2, 0.11] },
    { on: L(s, 'shoulder'), at: [0, -0.1, 0], size: [0.12, 0.17, 0.12] },
    { on: L(s, 'elbow'), at: [0, -0.13, 0], size: [0.078, 0.16, 0.078] },
  ]),
  { on: 'hips', at: [0, 0, 0], size: [0.235, 0.1, 0.19] },
  { on: 'spine', at: [0, 0.1, 0], size: [0.22, 0.13, 0.18] },
  { on: 'chest', at: [0, 0.15, 0], size: [0.24, 0.26, 0.2] },
  { on: 'head', at: [0, 0.1, 0.01], size: [0.155, 0.17, 0.155] },
];

/** each joint's turn in the growth, 0 first (his shins) to 1 last (his helm) */
const ORDER: Record<string, number> = {
  ankle: 0, knee: 0.05, thigh: 0.18, hips: 0.28, spine: 0.36, chest: 0.46, shoulder: 0.6, elbow: 0.7, hand: 0.78, head: 0.92,
};
const orderOf = (on: JointName, layer: string): number => {
  const base = ORDER[on.replace(/[LR]$/, '')] ?? 0.5;
  // (a joint's layers in turn: the inner first, the hump and collar over the back, the brow's stones last)
  return base + (layer === 'collar' || layer === 'hump' || layer === 'kneecap' ? 0.05 : 0);
};

// --- a plate's geometry

const _p = new Vec3();
/** the stone's colours: a grey, a brown, a dark grey and a dusty one, each plate one of them */
/** each plate's stone: a grey, a warmer brown, a darker grey, a sandy one, an umber */
// (their green a little under their red: the rock's moss turned to an old, dried olive)
const STONES = [0xe8dcdc, 0xf4dcc8, 0xc4b6b2, 0xf4e0d0, 0xdcc6b8].map((c) => new Color(c));
const DUST = new Color(0xb3a58c);
const MOSS = new Color(0x56682c);
const MOSS_DARK = new Color(0x3a4a20);
/** the hanging moss: pale and grey-green, as old moss on stone dries */
const MOSS_HANGING = [0x7e8a5c, 0x6d7a4a, 0x8c9468].map((c) => new Color(c));

/** The plate's slab: a box bent round the joint's axis, its edges' outline made uneven and chipped, its face rough and
 *  banded by its strata, coloured stone by stone (moss on its faces turned up, dust in its hollows). Every move is a
 *  function of the box's own coordinates, so the box's faces stay joined at its edges. */
function plateGeometry(plate: Plate, seed: number): Geometry {
  const rnd = mulberry(seed);
  const facets = facetsOf(plate, rnd);
  const noise = noise3(seed);
  const radii: Radii = typeof plate.r === 'function' ? plate.r : () => plate.r as [number, number];
  const [a0, a1] = plate.a;
  const [y0, y1] = plate.y;
  const width = (a1 - a0) * (radii(0.5)[0] + radii(0.5)[1]) / 2;
  const height = y1 - y0;
  // (indexed: each face of the box its own vertices, so a face is shaded smooth and its rim's edges stay hard)
  const g = shapes.box(1, 1, 1, lod(Math.max(4, Math.round(width / 0.03)), 3), lod(Math.max(3, Math.round(height / 0.03)), 2), 1);
  const pos = g.getAttribute('position');
  const facing = g.getAttribute('normal');
  const a = pos.array as Float32Array;
  const depth = new Float32Array(pos.count);
  const worn = new Float32Array(pos.count);
  // (the uneven outline: each edge moved by a slow noise of its own along it)
  const edge = (t: number, k: number) => (noise(t * 3.1, k * 7.3, 0.5) - 0.5) * 0.3;
  for (let i = 0; i < pos.count; i++) {
    const u0 = a[i * 3] + 0.5, v0 = a[i * 3 + 1] + 0.5, w = a[i * 3 + 2] + 0.5;
    const u = u0 + (1 - u0) * edge(v0, 1) * 0.6 + u0 * edge(v0, 2) * 0.6;
    const v = v0 + (1 - v0) * edge(u0, 3) + v0 * edge(u0, 4);
    const ang = a0 + (a1 - a0) * u;
    const y = y0 + height * v;
    const [rx, rz] = radii(Math.min(1, Math.max(0, v)));
    // (how far in from its nearest edge, in metres: its rim chipped and worn round)
    const inU = Math.min(u, 1 - u) * width, inV = Math.min(v, 1 - v) * height;
    const rim = Math.max(0, 1 - Math.min(inU, inV) / (0.022 + 0.03 * noise(u * 5, v * 5, 8.8)));
    const chip = rim * rim * plate.thick * (0.45 + 0.55 * noise(u * 9, v * 9, 3.7));
    const swell = (plate.bulge ?? 0) * Math.sin(PI * Math.min(1, Math.max(0, u))) * Math.sin(PI * Math.min(1, Math.max(0, v)));
    // (its face: rough at two scales, a groove at each of its strata, which run level and wander a little)
    const rough = (noise(u * width * 22, v * height * 22, 1.3) - 0.5) * 0.35 + (noise(u * width * 60, v * height * 60, 9.1) - 0.5) * 0.15;
    const band = (y * 42 + noise(u * 2, 0.5, 5.5) * 1.4) % 1;
    const groove = band < 0.18 ? -Math.sin((band / 0.18) * PI) * 0.07 : 0;
    // (its face the lowest of its facets' planes, so it reads as split stone, not a cushion)
    const cut = Math.min(...facets.map((f) => f.at + f.du * (u - 0.5) * width + f.dv * (v - 0.5) * height));
    const out = Math.min(plate.thick + swell, cut) + plate.thick * (rough + groove) - chip;
    const d = w * Math.max(plate.thick * 0.25, out);
    // (its broken sides darker than its face, its inside darkest: the gaps between plates read as deep)
    const face = facing.getZ(i);
    depth[i] = face > 0.5 ? (rough + groove * 2 - chip / plate.thick) : face < -0.5 ? -1.4 : -0.7;
    worn[i] = rim;
    a[i * 3] = Math.sin(ang) * (rx + d);
    a[i * 3 + 1] = y;
    a[i * 3 + 2] = Math.cos(ang) * (rz + d);
  }
  pos.needsUpdate = true;
  tilt(g, rnd);
  if (plate.turn) {
    g.rotateX(plate.turn[0]);
    g.rotateY(plate.turn[1]);
    g.rotateZ(plate.turn[2]);
  }
  if (plate.at) g.translate(...plate.at);
  g.computeVertexNormals();
  placeOnRock(g, width, height, rnd);
  const shade = 0.82 + rnd() * 0.3;
  colourStone(g, depth, worn, STONES[Math.floor(rnd() * STONES.length)].clone().multiplyScalar(shade), noise);
  return g;
}

/** A shard of rock standing out of the shell (its hump's ridge, his shoulders): `len` long from `at` along `dir`,
 *  `base` wide at its foot, its five faces split. */
interface Shard { on: JointName; at: [number, number, number]; dir: [number, number, number]; len: number; base: number; seed: number }

const SHARDS: Shard[] = [
  { on: 'chest', at: [0.0, 0.36, -0.27], dir: [0, 0.6, -0.8], len: 0.13, base: 0.05, seed: 1 },
  { on: 'chest', at: [0.08, 0.33, -0.28], dir: [0.3, 0.55, -0.8], len: 0.1, base: 0.04, seed: 2 },
  { on: 'chest', at: [-0.09, 0.32, -0.28], dir: [-0.35, 0.5, -0.8], len: 0.09, base: 0.038, seed: 3 },
  { on: 'chest', at: [0.04, 0.25, -0.31], dir: [0.1, 0.3, -1], len: 0.07, base: 0.035, seed: 4 },
  ...(['L', 'R'] as const).flatMap((s): Shard[] => {
    const k = s === 'L' ? 1 : -1;
    return [
      { on: L(s, 'shoulder'), at: [k * 0.07, 0.17, -0.03], dir: [k * 0.45, 1, -0.25], len: 0.12, base: 0.045, seed: 5 },
      { on: L(s, 'shoulder'), at: [k * 0.13, 0.12, 0.05], dir: [k * 0.8, 0.8, 0.1], len: 0.08, base: 0.035, seed: 6 },
      { on: L(s, 'shoulder'), at: [k * 0.02, 0.17, 0.07], dir: [k * 0.2, 1, 0.3], len: 0.07, base: 0.03, seed: 7 },
    ];
  }),
];

/** A shard's geometry: a five-sided cone, its corners moved apart, laid along its way and coloured as stone. */
function shardGeometry(shard: Shard): Geometry {
  const rnd = mulberry(400 + shard.seed);
  const g = shapes.cone(shard.base * 1.35, shard.len * 0.9, 5, 2);
  const pos = g.getAttribute('position');
  const moved = new Map<string, [number, number]>();
  for (let i = 0; i < pos.count; i++) {
    const key = `${pos.getX(i).toFixed(4)},${pos.getY(i).toFixed(4)},${pos.getZ(i).toFixed(4)}`;
    let m = moved.get(key);
    if (!m) moved.set(key, m = [0.75 + rnd() * 0.5, (rnd() - 0.5) * 0.3]);
    pos.setXYZ(i, pos.getX(i) * m[0], pos.getY(i) + shard.len * m[1] * 0.2, pos.getZ(i) * m[0]);
  }
  g.translate(0, shard.len / 2, 0);
  const dir = new Vec3(...shard.dir).normalize();
  const axis = new Vec3(0, 1, 0).cross(dir);
  const angle = Math.acos(Math.max(-1, Math.min(1, dir.y)));
  if (axis.length() > 1e-6) g.applyQuaternion(new Quat().setFromAxisAngle(axis.normalize(), angle));
  g.translate(...shard.at);
  const out = g.index ? g : g;
  out.computeVertexNormals();
  const depth = new Float32Array(pos.count);
  const worn = new Float32Array(pos.count).fill(0.3);
  colourStone(out, depth, worn, STONES[shard.seed % STONES.length], noise3(shard.seed));
  if (!out.getAttribute('uv')) out.setAttribute('uv', new Attribute(new Float32Array(pos.count * 2), 2));
  return keepStone(out);
}

/** A plate's facets: planes over its face, each its own slope, the face the lowest of them (m over its inside face by
 *  where across it, `du` and `dv` its slopes across and up). */
function facetsOf(plate: Plate, rnd: () => number): { at: number; du: number; dv: number }[] {
  return Array.from({ length: 5 }, () => ({
    at: plate.thick * (0.75 + rnd() * 0.45),
    du: (rnd() - 0.5) * 0.9,
    dv: (rnd() - 0.5) * 0.9,
  }));
}

/** A plate's patch of the rock's tile (a metre): its own place on it, at its own size, so no two plates show the same
 *  stone. */
function placeOnRock(g: Geometry, width: number, height: number, rnd: () => number): void {
  const uv = g.getAttribute('uv');
  const du = rnd(), dv = rnd();
  for (let i = 0; i < uv.count; i++) uv.setXY(i, du + uv.getX(i) * width, dv + uv.getY(i) * height);
  uv.needsUpdate = true;
}

/** A plate tipped a little about its own middle, each its own way, so no two lie in line. */
function tilt(g: Geometry, rnd: () => number): void {
  g.computeBoundingBox();
  const mid = g.boundingBox!.getCenter(new Vec3());
  g.translate(-mid.x, -mid.y, -mid.z);
  g.rotateX((rnd() - 0.5) * 0.12);
  g.rotateY((rnd() - 0.5) * 0.1);
  g.rotateZ((rnd() - 0.5) * 0.12);
  g.translate(mid.x, mid.y, mid.z);
}

/** Each vertex's colour: its stone's, varied by a noise, darker in a groove or chip and lighter on a ridge, banded by its
 *  strata, and mossy where its face turns up. */
function colourStone(g: Geometry, depth: Float32Array, worn: Float32Array, stone: Color, noise: (x: number, y: number, z: number) => number): void {
  const pos = g.getAttribute('position'), nr = g.getAttribute('normal');
  const colours = new Float32Array(pos.count * 3);
  const c = new Color();
  for (let i = 0; i < pos.count; i++) {
    _p.set(pos.getX(i), pos.getY(i), pos.getZ(i));
    const n = noise(_p.x * 14, _p.y * 14, _p.z * 14);
    // (its strata: bands of a lighter and a darker bed, a fine dark line between)
    const bed = Math.sin(_p.y * 70 + n * 4);
    const strata = 0.86 + 0.14 * bed - (Math.abs(bed) > 0.96 ? 0.1 : 0);
    const wear = Math.max(0.3, 1 + Math.max(-1, Math.min(0.2, depth[i] * 0.9)) + (depth[i] > -0.5 ? worn[i] * 0.22 : 0));
    c.copy(stone).multiplyScalar((0.84 + 0.3 * n) * strata * wear);
    const up = nr.getY(i);
    // (dust settled on what faces up; moss in patches, most on what faces up and in the hollows)
    if (up > 0.45) c.lerp(DUST, Math.min(0.35, (up - 0.45) * 0.8));
    const patch = noise(_p.x * 6, _p.y * 6 + 4, _p.z * 6);
    const moss = Math.max(0, Math.min(1, (patch - 0.8) * 6)) * Math.max(0, Math.min(1, up + 0.35 - depth[i] * 0.5));
    if (moss > 0) c.lerp(n > 0.5 ? MOSS : MOSS_DARK, Math.min(0.9, moss));
    colours[i * 3] = c.r; colours[i * 3 + 1] = c.g; colours[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new Attribute(colours, 3));
}

/** Strands of moss hanging off a plate's lower edge, `count` of them, a little curled, in its stone's mesh. */
function mossGeometry(plate: Plate, count: number, seed: number): Geometry[] {
  const rnd = mulberry(seed + 7);
  const radii: Radii = typeof plate.r === 'function' ? plate.r : () => plate.r as [number, number];
  const [rx, rz] = radii(0);
  const out: Geometry[] = [];
  // (each tuft a few thin strands from one spot, each waving its own way as it hangs)
  for (let k = 0; k < count; k++) {
    const ang = plate.a[0] + (plate.a[1] - plate.a[0]) * (0.2 + 0.6 * rnd());
    const r = 1 + (plate.thick * 0.7) / Math.max(rx, rz);
    const root = new Vec3(Math.sin(ang) * rx * r, plate.y[0] + 0.012, Math.cos(ang) * rz * r);
    const outward = new Vec3(Math.sin(ang), 0, Math.cos(ang));
    for (let strand = 0; strand < 4; strand++) {
      const len = 0.05 + rnd() * 0.08;
      const phase = rnd() * PI * 2, wave = 0.006 + rnd() * 0.008;
      const pts: Vec3[] = [];
      for (let s = 0; s <= 4; s++) {
        const t = s / 4;
        const side = Math.sin(phase + t * 5) * wave * t;
        pts.push(root.clone().addScaledVector(outward, 0.004 + t * 0.006).add(new Vec3(side * outward.z, -len * t, -side * outward.x)));
      }
      const g = taperTube(pts, (t) => 0.0035 * (1 - t) + 0.0012, lod(5, 3), 3);
      if (plate.turn) { g.rotateX(plate.turn[0]); g.rotateY(plate.turn[1]); g.rotateZ(plate.turn[2]); }
      if (plate.at) g.translate(...plate.at);
      const colours = new Float32Array(g.getAttribute('position').count * 3);
      const shade = MOSS_HANGING[Math.floor(rnd() * MOSS_HANGING.length)];
      for (let i = 0; i < colours.length; i += 3) { colours[i] = shade.r; colours[i + 1] = shade.g; colours[i + 2] = shade.b; }
      g.setAttribute('color', new Attribute(colours, 3));
      out.push(g);
    }
  }
  return out;
}

/** The ember core under a joint's plates. */
function coreGeometry(core: Core): Geometry {
  return shapes.sphere(1, lod(14, 6), lod(10, 4)).scale(...core.size).translate(...core.at);
}

/** A mesh of the shell: a joint's layer of stone, or its core. */
interface PartSpec { on: JointName; layer: string; ember: boolean; order: number; geo: Geometry }

/** The shell's meshes' geometry, merged by joint and layer, made once a detail (`lod`'s, as the hero's own is). */
const made = new Map<string, PartSpec[]>();
function partSpecs(): PartSpec[] {
  const key = String(lod(100, 1));
  const had = made.get(key);
  if (had) return had;
  const byLayer = new Map<string, { on: JointName; layer: string; geos: Geometry[] }>();
  PLATES.forEach((plate, index) => {
    const id = `${plate.on}/${plate.layer}`;
    let entry = byLayer.get(id);
    if (!entry) byLayer.set(id, entry = { on: plate.on, layer: plate.layer, geos: [] });
    const seed = 101 + index;
    entry.geos.push(plateGeometry(plate, seed));
    if (plate.moss) entry.geos.push(...mossGeometry(plate, plate.moss, seed));
  });
  const specs: PartSpec[] = [];
  for (const { on, layer, geos } of byLayer.values()) {
    for (const g of geos) if (!g.getAttribute('uv')) g.setAttribute('uv', new Attribute(new Float32Array(g.getAttribute('position').count * 2), 2));
    specs.push({ on, layer, ember: false, order: orderOf(on, layer), geo: mergeGeometries(geos.map(keepStone)) });
  }
  for (const shard of SHARDS) {
    const id = `${shard.on}/shards`;
    const entry = specs.find((s) => `${s.on}/${s.layer}` === id);
    const g = shardGeometry(shard);
    if (entry) entry.geo = mergeGeometries([entry.geo, g]);
    else specs.push({ on: shard.on, layer: 'shards', ember: false, order: orderOf(shard.on, 'hump'), geo: g });
  }
  for (const core of CORES) specs.push({ on: core.on, layer: 'core', ember: true, order: orderOf(core.on, 'core'), geo: coreGeometry(core) });
  made.set(key, specs);
  return specs;
}
/** a stone part's attributes alone (what every piece of a layer has: merged, they must match) */
function keepStone(g: Geometry): Geometry {
  for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(name)) g.deleteAttribute(name);
  return g;
}

/** The core's molten rock: bright for the most part, with dark crust drifting on it and hotter streaks, so what shows
 *  through a gap between plates reads as heat moving, not as a flat paint (made once). */
let molten: CanvasTexture | null = null;
function moltenMap(): CanvasTexture {
  if (molten) return molten;
  const size = 128;
  const canvas = canvasOf(size);
  const g = ctx2d(canvas);
  const img = g.createImageData(size, size);
  const noise = noise3(61);
  // (tiled: the noise read round a torus, so its edges meet)
  const at = (x: number, y: number, f: number, z: number) => {
    const a = (x / size) * 2 * PI, b = (y / size) * 2 * PI;
    return noise(Math.cos(a) * f + 9, Math.sin(a) * f + Math.cos(b) * f, Math.sin(b) * f + z);
  };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const crust = at(x, y, 1.6, 0) * 0.65 + at(x, y, 4, 3) * 0.35;
    const streak = Math.max(0, 1 - Math.abs(at(x, y, 2.4, 7) - 0.5) * 9);
    const heat = Math.min(1, Math.max(0.12, (crust - 0.3) * 2.2) * 0.8 + streak * 0.4);
    const i = (y * size + x) * 4;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.round(heat * 255);
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  molten = textureFromCanvas(canvas);
  molten.wrapS = molten.wrapT = RepeatWrapping;
  molten.repeat.set(3, 2);
  return molten;
}

/** the shell's two materials, of a kit (the hero's own, so it dissolves and flashes with him) */
function shellMaterials(kit: Kit): { stone: Material; ember: Material } {
  // (the world's rock, its boulders' and standing stones': made as the game loads, `PRELOAD` in core/pbr.ts)
  const maps = pbrMaterialMaps(rock(17), 1, 1.8);
  return {
    stone: kit.std({
      // (each plate its own patch of the rock at its true size, `placeOnRock`: the same corner of it on every plate,
      // its moss and lichen with it, read as camouflage)
      color: 0xb6ae9f, roughness: 0.95, vertexColors: true,
      map: maps.map, normalMap: maps.normalMap, roughnessMap: maps.roughnessMap, normalScale: maps.normalScale,
    }),
    // (the heat under his plates: a dark crust lit by the scene, its molten part glowing)
    ember: kit.std({ color: 0x2a0d05, roughness: 0.9, emissive: new Color(COLOSSUS_GLOW), emissiveMap: moltenMap(), emissiveIntensity: EMBER }),
  };
}

interface Part { mesh: Mesh; spec: PartSpec; off: Vec3; spin: Vec3 }

/** The shell on one hero's model. */
export class ColossusShell {
  private readonly parts: Part[] = [];
  private readonly ember: Material & { emissiveIntensity?: number };
  /** what he holds, grown with him: his weapons' grip and his shield */
  private readonly held: Node[] = [];

  constructor(model: Model, kit: Kit = model.kit) {
    const j = model.joints;
    const mats = shellMaterials(kit);
    this.ember = mats.ember as Material & { emissiveIntensity?: number };
    const rnd = mulberry(91);
    for (const spec of partSpecs()) {
      const mesh = new Mesh(spec.geo, spec.ember ? mats.ember : mats.stone);
      mesh.userData.drawsAlone = true;
      mesh.userData.shared = true;
      mesh.castShadow = !spec.ember;
      mesh.visible = false;
      mesh.name = `colossus ${spec.on} ${spec.layer}`;
      (j ? j[spec.on] : model.root).add(mesh);
      // (where it falls as it crumbles: out from his middle and down, turning)
      const side = spec.on.endsWith('L') ? 1 : spec.on.endsWith('R') ? -1 : rnd() - 0.5;
      this.parts.push({ mesh, spec, off: new Vec3(side * (0.1 + rnd() * 0.12), -0.25 - rnd() * 0.2, 0.05 + rnd() * 0.1), spin: new Vec3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5) });
    }
    if (j) {
      const grip = j.handR.getObjectByName('grip');
      const shield = j.handL.getObjectByName('shield');
      for (const n of [grip, shield]) if (n) this.held.push(n);
    }
  }

  /** Meshes of the shell, for a warm-up: one of each material on a kit of their own. */
  static samples(): Node[] {
    const kit = createKit();
    const mats = shellMaterials(kit);
    const specs = partSpecs();
    return [new Mesh(specs.find((s) => !s.ember)!.geo, mats.stone), new Mesh(specs.find((s) => s.ember)!.geo, mats.ember)];
  }

  /** Grown `k` of the way (0..1): each part from nothing to its size in its turn, shins first, helm last, overshooting
   *  a little as it sets. `glow`: the ember's light now (1, full). `helm`: whether what rides the head is shown (not
   *  through his own eyes, where it would close round the camera), and what he holds grown with him. */
  grow(k: number, glow: number, helm: boolean): void {
    for (const p of this.parts) {
      const own = Math.min(1, Math.max(0, (k - p.spec.order * 0.55) / 0.45));
      const s = own <= 0 ? 0 : own < 1 ? settle(own) : 1;
      this.place(p, s, 0, helm);
    }
    this.hold(helm ? k : 0);
    if (this.ember.emissiveIntensity !== undefined) this.ember.emissiveIntensity = EMBER * glow;
  }

  /** Falling off him `k` of the way (0..1): each part drops out and down from where it rode, turning, and shrinks to
   *  nothing, the helm first and the greaves last (the reverse of its growth); the ember dies first. */
  crumble(k: number, helm: boolean): void {
    for (const p of this.parts) {
      const own = Math.min(1, Math.max(0, (k - (1 - p.spec.order) * 0.4) / 0.6));
      this.place(p, 1 - own * own, own, helm);
    }
    this.hold(helm ? 1 - k : 0);
    if (this.ember.emissiveIntensity !== undefined) this.ember.emissiveIntensity = EMBER * Math.max(0, 1 - k * 2);
  }

  /** Every stone part's world position now that is shown (where the dust of its crumbling rises), into `out`. */
  shownAt(out: Vec3[]): Vec3[] {
    out.length = 0;
    for (const p of this.parts) if (p.mesh.visible && !p.spec.ember) out.push(p.mesh.getWorldPosition(new Vec3()));
    return out;
  }

  /** Gone: every part hidden and back where it rides, what he holds at its own size. */
  hide(): void {
    for (const p of this.parts) this.place(p, 0, 0, false);
    this.hold(0);
  }

  dispose(): void {
    for (const p of this.parts) p.mesh.removeFromParent();
    this.parts.length = 0;
    this.hold(0);
  }

  /** What he holds at `k` of its growth with him (0: its own size). */
  private hold(k: number): void {
    const s = 1 + (WEAPON - 1) * Math.min(1, Math.max(0, k));
    for (const n of this.held) n.scale.setScalar(s);
  }

  private place(p: Part, s: number, fall: number, helm: boolean): void {
    const shown = s > 0.001 && (helm || p.spec.on !== 'head');
    p.mesh.visible = shown;
    if (!shown) return;
    p.mesh.scale.setScalar(s);
    p.mesh.position.set(p.off.x * fall, p.off.y * fall * fall, p.off.z * fall);
    p.mesh.rotation.set(p.spin.x * fall * 2, p.spin.y * fall * 2, p.spin.z * fall * 2);
  }
}

/** an ease that overshoots by a few per cent and settles (a slab slammed into place) */
function settle(t: number): number {
  const c = 1.6;
  return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2;
}
