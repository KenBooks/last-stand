// A bolt of brocade unrolled from the skirt's front seam to the middle of
// the back. The unused space between the two facings holds the matching
// placket and shoulder borders. Mirror the same stitches on the other half.
import { Attribute, type Geometry, type Material, type Mesh, type Texture, Vec3 } from '../../engine/api/index.ts';
import { canvasOf, ctx2d, textureFromCanvas, wool } from '../../core/textures';
import { clamp, lerp, smooth, TAU } from '../../util';
import { plate } from './armor';
import type { Joints } from './rig';
import { Sculpt } from './shapes';
import { type SetInShoulders, tunicBack, tunicFront } from './tunic';

const bolts = new Map<number, Texture>();
// velvet, silk inset, couching thread, accent, stone
const palette = [
  ['#42212a', '#2d1820', '#ce955b', '#996542', '#f1ba71'],
  ['#263947', '#122b36', '#f2d8a8', '#68908d', '#8be2cf'],
  ['#193d42', '#162533', '#e2cb91', '#548584', '#7ae5d3'],
  ['#352951', '#17172e', '#e0e4f5', '#818bb6', '#b69af5'],
  ['#252448', '#101528', '#ffda8a', '#6874ac', '#ace9ff'],
  ['#70232a', '#341629', '#ffe59c', '#ce703a', '#ffac45'],
  ['#40162c', '#160e20', '#ffcf76', '#ae3351', '#ff4256'],
];

// Narrow straps use the border lengthwise, at a constant stitch spacing.
// Reserve the large crests for the skirt and the full-width chest.
export const ribbonUV = (u: number, v: number): [number, number] => [(4 + 755 * v) / 768, (5 + 52 * u) / 512];
export const facingUV = (u: number, v: number): [number, number] => [(180 + 172 * u) / 768, 1 - (4 + v * 442) / 512];
// Roll the long axis along the hem. Keep the motif clear of the shoulder
// crown where the fabric turns away and its apparent width collapses.
const shoulderUV = (u: number, v: number): [number, number] => [(366 + 218 * v) / 768, (74 + 432 * u) / 512];

export function brocade(rank: number, runes = false): Texture {
  const key = rank * 2 + Number(runes);
  const prior = bolts.get(key);
  if (prior) return prior;
  const cv = canvasOf(768, 512), c = ctx2d(cv);
  const [velvet, silk, gold, braid, stone] = palette[rank];
  const rich = rank >= 4;
  function path(points: number[], width = 2, color = gold, fill = false) {
    c.beginPath();
    for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
    if (fill) { c.fillStyle = color; c.fill(); }
    else { c.lineWidth = width; c.strokeStyle = color; c.stroke(); }
  }
  function disc(x: number, y: number, r: number, color: string, width = 0) {
    c.beginPath(); c.arc(x, y, r, 0, TAU);
    if (width) { c.strokeStyle = color; c.lineWidth = width; c.stroke(); }
    else { c.fillStyle = color; c.fill(); }
  }
  const lozenge = (w: number, h: number, paint: string, stroke = 0) =>
    path([0, -h, w, 0, 0, h, -w, 0, 0, -h], stroke, paint, !stroke);
  function crest(x: number, y: number, scale: number) {
    c.save(); c.translate(x, y); c.scale(scale, scale);
    if (runes) {
      path([0, -78, 0, 78], 6);
      path([-26, -50, 0, -71, 24, -48, 0, -27, -25, -49], 5);
      path([-30, -14, 0, 11, 30, -14], 6, stone);
      path([-22, 53, 0, 26, 22, 53], 5);
    } else if (rank < 3) {
      lozenge(21, 45, gold, 4);
      lozenge(11, 25, stone);
      if (rank === 2) for (const s of [-1, 1]) path([0, -64, s * 34, 0, 0, 64], 3, braid);
    } else {
      // Silver compass, star chart, solar disc, eclipsed sun.
      const rays = rank === 3 ? 8 : rank === 4 ? 12 : 24;
      for (let i = 0; i < rays; i++) {
        c.save(); c.rotate(TAU * i / rays);
        const reach = i % 2 ? 33 : i % 3 ? 44 : 53;
        path([0, -21, -3, -26, 0, -reach, 3, -26], 0, i % 2 ? braid : gold, true);
        c.restore();
      }
      disc(0, 0, 23, silk); disc(0, 0, 23, gold, 3);
      if (rank >= 5) {
        disc(0, 0, 19, stone);
        if (rank === 6) disc(0, -5, 17, '#120d21');
        else disc(0, 0, 12, gold);
      } else {
        lozenge(9, 21, stone); lozenge(18, 5, stone);
        disc(0, 0, 4, gold);
      }
    }
    c.restore();
  }
  c.fillStyle = velvet; c.fillRect(0, 0, 768, 512);
  // The hem and both vertical facings meet on the same vertices, including
  // the swinging rear folds. Leave the outermost stitches clear of the seam.
  for (const rear of [false, true]) {
    c.save();
    if (rear) { c.translate(768, 0); c.scale(-1, 1); }
    const inset = rich ? 42 : 75;
    path([8, 0, inset, 0, 151, 455, 8, 455], 0, silk, true);
    path([inset, 0, 151, 455], 4, gold);
    path([inset + 9, 0, 160, 455], 2, braid);
    path([8, 0, 8, 455], 5, gold);
    if (rank > 0) {
      path([18, 0, 18, 455], 2, braid);
      for (let i = 0; i < 10; i++) {
        const y = i * 42 + 24;
        path([8, y - 9, 15, y, 8, y + 9, 1, y, 8, y - 9], 2, gold);
      }
    }
    c.translate(77, 351);
    if (rank >= 2) {
      lozenge(58, 91, braid, 4);
      path([0, -91, 0, -198], 3, gold);
      for (let i = 0; i < 3; i++) disc(0, -112 - 31 * i, 5 - i, stone);
    }
    if (rich) {
      lozenge(64, 106, gold, 2);
      for (const s of [-1, 1]) {
        path([s * 47, -47, s * 17, -173, 0, -210], 2, gold);
        path([s * 9, -139, 0, -176, -s * 9, -139], 2, stone);
        for (let i = 0; i < 5; i++) disc(s * (46 - i * 5), -62 - i * 21, 2.5, gold);
      }
    }
    crest(0, 0, rear ? 0.88 : 0.95);
    c.restore();
  }
  c.fillStyle = silk; c.fillRect(0, 453, 768, 59);
  for (const y of [455, 466, 504]) path([0, y, 768, y], y === 466 ? 2 : 5, gold);
  if (rank) for (let x = 0; x < 768; x += 48) {
    path([x, 486, x + 24, 472, x + 48, 486, x + 24, 499, x, 486], 3, braid);
    disc(x + 24, 486, rich ? 5 : 3, gold);
  }
  c.save(); c.translate(266, 0);
  c.fillStyle = silk; c.fillRect(-86, 0, 172, 448);
  for (const s of [-1, 1]) {
    path([s * 79, 0, s * 79, 446], 5, gold);
    path([s * 68, 0, s * 68, 446], 2, braid);
    if (rich) for (let y = 0; y < 455; y += 36) path([s * 68, y, s * 55, y + 18, s * 68, y + 36], 3, gold);
  }
  for (const y of [106, 316]) {
    path([0, y - 98, 51, y, 0, y + 98, -51, y, 0, y - 98], 3, braid);
    c.save(); c.translate(0, y); c.scale(1, 0.78);
    crest(0, 0, 0.83);
    c.restore();
  }
  c.restore();
  // Single continuous embroidered border. The short and long cuts share
  // this strip. Save the heraldry for the flat panels on chest and skirt.
  c.save(); c.translate(366, 438); c.rotate(-Math.PI / 2);
  c.fillStyle = velvet; c.fillRect(-4, -4, 440, 227);
  c.fillStyle = silk; c.fillRect(-4, 156, 440, 67);
  for (const y of [155, 162, 204, 216]) path([-4, y, 436, y], y === 216 ? 6 : 3, y === 162 ? braid : gold);
  if (rank >= 2) for (let x = 0; x < 432; x += 54) {
    path([x, 182, x + 27, 166, x + 54, 182, x + 27, 200, x, 182], 2, gold);
    if (rich) {
      path([x + 14, 182, x + 27, 174, x + 40, 182, x + 27, 192, x + 14, 182], 0, braid, true);
      disc(x + 27, 183, 4, stone);
    }
  }
  c.restore();
  c.globalAlpha = 0.22;
  c.globalCompositeOperation = 'multiply';
  c.fillStyle = c.createPattern(wool().albedo, 'repeat')!;
  c.fillRect(0, 0, 768, 512);
  const map = textureFromCanvas(cv);
  bolts.set(key, map);
  return map;
}

// In the chest's frame the belt sits one spine segment down. Carry all
// plackets, harnesses and their piping onto that same bone before the belt.
export const beltLine = (j: Joints) => 0.018 - j.chest.position.y;
export function waistBlend(g: Geometry): Geometry {
  const p = g.attributes.position;
  const weights = Float32Array.from({ length: p.count }, (_, i) => smooth(clamp((0.06 - p.getY(i)) / 0.12, 0, 1)));
  g.setAttribute('skinK', new Attribute(weights, 1));
  return g;
}

// Each cut follows the existing sleeve blend. Only one is worn at once.
export function* shoulderCloth(j: Joints, sets: SetInShoulders, silk: Material) {
  const layers: Mesh[][] = [];
  for (let k = 0; k < 2; k++) {
    const s = new Sculpt();
    for (const side of [-1, 1]) {
      const surface = (u: number, v: number, p: Vec3) => {
        // Cut each side from the centre of the sternum to the spine.
        // Both halves end on the same two lines, even at full arm raise.
        const angle = Math.PI * u, out = Math.sin(angle), front = Math.cos(angle);
        // Roll over the shoulder first, then drop almost vertically down
        // the sleeve. The shorter cut needs the same drop at the sides.
        const t = v * (k ? 0.94 : 1), spread = Math.sin(Math.PI * 0.5 * t);
        const fold = 0.004 * Math.cos(angle * 8) * out * v;
        const x = side * out * (0.089 + 0.207 * spread + fold);
        const y = 0.297 - 0.071 * t - 0.101 * t ** 3 + 0.027 * out * (1 - t ** 2)
          - (1 - out * out) * (0.022 + (k ? 0.03 : 0.046) * t) + 0.005 * v * Math.sin(3 * angle);
        const lift = 0.03 - 0.012 * (1 - v) ** 3;
        const torso = (front > 0 ? tunicFront : tunicBack)(x, y, lift);
        // Round the outer third over the deltoid. An ellipse from the
        // sternum flattened here and the arm broke through both hems.
        const depth = (0.088 + 0.083 * spread + fold) * Math.abs(front);
        const sleeve = 0.099 * Math.sqrt(Math.max(0, 1 - ((Math.abs(x) - 0.2) / 0.104) ** 2));
        const z = Math.max(
          (Math.abs(torso.z) + 0.013 * smooth(clamp((out - 0.23) / 0.22, 0, 1))) * smooth(clamp((1 - out) / 0.23, 0, 1)),
          depth * smooth(clamp((out - 0.35) / 0.38, 0, 1)),
          sleeve * smooth(clamp(Math.abs(front) * 4, 0, 1))
        );
        return p.set(x, y, Math.sign(front) * z);
      };
      const cloth = plate(surface, 24, 9, 0, shoulderUV, new Vec3(0, 0.16, 0));
      s.skinChain(sets.withArm(cloth, side), silk, j.chest, sets.chainOf(side));
    }
    layers.push(s.build());
    yield;
  }
  return layers;
}
