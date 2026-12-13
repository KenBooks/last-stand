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

export const facingUV = (u: number, v: number): [number, number] => [(180 + 172 * u) / 768, 1 - (4 + v * 442) / 512];
export const shoulderUV = (u: number, v: number): [number, number] => [(364 + u * 224) / 768, 1 - (6 + v * 202) / 512];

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
        for (let i = 0; i < 5; i++) disc(s * (46 - i*5), -62 - i*21, 2.5, gold);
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
    crest(0, y, 0.83);
  }
  c.restore();
  // A scalloped fan on each shoulder, the pendant point at the sleeve.
  c.save(); c.translate(476, 0);
  for (const s of [-1, 1]) {
    path([0, 207, s * 110, 161, s * 110, 50, 0, 129], 0, silk, true);
    path([0, 181, s * 112, 140], 5, gold);
    path([0, 194, s * 112, 154], 3, braid);
    if (rich) for (let i = 1; i < 6; i++) {
      const x = s * i * 17;
      path([x, 156 - i*6, x, 124 - i*10], 3, gold);
      disc(x, 114 - i*10, 4, stone);
    }
  }
  c.save(); c.beginPath(); c.rect(-112, 2, 224, 208); c.clip();
  for (const x of [-112, 112]) {
    c.save(); c.translate(x, 0);
    for (const d of [-1, 1]) {
      path([0, 170, d * 39, 121, 0, 72], 2, braid);
      if (rich) path([0, 162, d * 30, 121, 0, 81], 2, gold);
    }
    crest(0, 121, 0.46);
    c.restore();
  }
  c.restore();
  crest(0, 110, 0.67);
  c.restore();
  // Weave the gold edge into the last rows. A separate round wire
  // intersected the moving hem and cost 960 triangles per layer.
  path([364, 205, 588, 205], 6, gold);
  // A shorter repeat follows the hem of the split tunic.
  c.fillStyle = silk; c.fillRect(364, 220, 224, 208);
  for (const y of [227, 246, 406, 421]) path([364, y, 588, y], 4, gold);
  for (const x of [420, 532]) {
    path([x - 56, 310, x, 255, x + 56, 310, x, 395, x - 56, 310], 4, braid);
    crest(x, 320, 0.71);
  }
  c.globalAlpha = 0.35;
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

// Shoulder pieces follow the same arm blend as the fitted sleeves. The long
// mantle falls in lobes over the upper arm. The short stole laps over it
// on ceremonial outfits. No rigid plates pivoting out of the collar.
export function* shoulderCloth(j: Joints, sets: SetInShoulders, silk: Material) {
  const layers: Mesh[][] = [];
  for (let k = 0; k < 2; k++) {
    const s = new Sculpt();
    for (const side of [-1, 1]) {
      const surface = (u: number, v: number, p: Vec3) => {
        // Cut each side from the centre of the sternum to the spine.
        // Both halves end on the same two lines, even at full arm raise.
        const angle = Math.PI * u, out = Math.sin(angle), front = Math.cos(angle);
        const t = v * (k ? 0.72 : 1), spread = Math.sin(1.51 * t);
        const fold = (0.004 + 0.006 * v) * Math.cos(angle * 8) * out;
        const width = 0.091 + 0.21 * spread + fold + 0.015 * k;
        const x = side * out * width;
        const y = 0.303 + 0.013 * k - 0.051 * t - 0.12 * t ** 3
          - (1 - out) * (0.03 + 0.04 * t) + 0.01 * v * Math.sin(3 * angle);
        // At the sternum lie outside the placket and under the pendant.
        const lift = 0.031 + 0.009 * k - 0.014 * (1 - v) ** 3;
        const torso = (front > 0 ? tunicFront : tunicBack)(x, y, lift);
        // Round the outer third over the deltoid. An ellipse from the
        // sternum flattened here and the arm broke through both hems.
        const depth = (0.096 + 0.084 * spread + fold + k * 0.009) * Math.abs(front);
        const sleeve = (0.103 + 0.008 * k) * Math.sqrt(Math.max(0, 1 - ((Math.abs(x) - 0.2) / 0.116) ** 2));
        const z = Math.max(
          (Math.abs(torso.z) + 0.009 * smooth(clamp(out / 0.32, 0, 1))) * smooth(clamp((1 - out) / 0.23, 0, 1)),
          depth * smooth(clamp((out - 0.35) / 0.38, 0, 1)),
          sleeve * smooth(clamp(Math.abs(front) * 5, 0, 1))
        );
        return p.set(x, y, Math.sign(front) * z);
      };
      const cloth = plate(surface, 20, 7, 0, shoulderUV, new Vec3(0, 0.16, 0));
      s.skinChain(sets.withArm(cloth, side), silk, j.chest, sets.chainOf(side));
    }
    layers.push(s.build());
    yield;
  }
  return layers;
}
