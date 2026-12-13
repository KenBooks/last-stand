// Colossus Form's shell (combat/colossusState.ts, docs/agents/colossus-form.md): obsidian plates edged in gold grow
// over the warrior's own armour, from his shins up to his helm, with glowing cracks and a split visor that
// burns. Every piece rides one of his joints (`Joints`), so it moves with his pose, and grows from nothing as the
// form takes him (`ColossusShell.grow`) and falls off him at its end (`crumble`). Each piece draws alone
// (`userData.drawsAlone`): merged with his body (`models/heroAsOne.ts`) its own scale would be baked in. Built once a
// model, the first time the form takes him; its geometry is made once and shared by every build.
import { floats, Geometry, Material, Mesh, Node, Vec2, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mergeGeometries } from '../../engine/api/geometry/index.ts';
import { createKit } from '../../core/materials';
import { granite, hammered, pbrMaterialMaps } from '../../core/textures';
import { mulberry } from '../../util';
import type { Joints } from './rig';
import type { Model } from '../../types';

/** the runes' and the visor's glow: a molten orange, the stone's heat inside it */
export const COLOSSUS_GLOW = 0xff8c22;
const HEAT = 2.45;

type Kit = ReturnType<typeof createKit>;
type JointName = Exclude<keyof Joints, 'P' | 'chestMesh'>;

/** Turn an armour profile from foot to crown. Hard facets catch narrow highlights on the
 * bevels. The profile closes at the axis so the plates still look solid as they break away. */
function plate(depth: number, profile: [number, number][], sides = 12): Geometry {
  const path = profile.map(([y, radius]) => new Vec2(radius, y));
  path.unshift(new Vec2(0, profile[0][0]));
  path.push(new Vec2(0, profile[profile.length - 1][0]));
  const g = shapes.lathe(path, sides).scale(1, 1, depth).toNonIndexed();
  g.computeVertexNormals();
  return g;
}

/** All the detail on a joint in one draw per material. */
const join = (...parts: Geometry[]): Geometry => mergeGeometries(parts.map((p) => p.index ? p.toNonIndexed() : p));
const pair = (part: (side: number) => Geometry): Geometry => join(part(-1), part(1));

/** Inlay set into the slope of a plate, rising to the outside. */
function chevron(x: number, y: number, z: number, length: number, width: number, slope: number, wrap: number): Geometry {
  return pair((side) => shapes.box(length, width, 0.012).rotateZ(side * slope).rotateY(side * wrap)
    .translate(side * x, y, z));
}

/** A cut jewel with a raised centre and a point below. */
function gem(w: number, h: number, y: number, z: number): Geometry {
  return shapes.octahedron(1, 0).scale(w, h, w * 0.42).translate(0, y, z);
}

/** A raised, folded strip following a row of stations on the armour. Each station gives the
 * centre of the fold and the offset to its edge, in millimetres. Close the underside so the
 * crest keeps its silhouette from behind. Mirror the winding with the side. */
type Station = [x: number, y: number, z: number, dx: number, dy: number, dz: number];
function fold(side: number, ...stations: Station[]): Geometry {
  const positions: number[] = [], uv: number[] = [];
  const ring = stations.map(([x, y, z, dx, dy, dz]) =>
    [[x - dx, y - dy, z - dz - 5], [x, y, z], [x + dx, y + dy, z + dz - 5], [x, y, z - 19]]);
  const face = (a: number[], b: number[], c: number[]): void => {
    for (const p of side > 0 ? [a, b, c] : [c, b, a]) {
      positions.push(side * p[0] / 1000, p[1] / 1000, p[2] / 1000);
      uv.push((p[0] + p[2]) / 210, (p[1] + p[2]) / 210);
    }
  };
  // Stations go upwards for a vertical ridge and outwards for a wing (its edge points down).
  for (let i = 1; i < ring.length; i++) for (let j = 0; j < 4; j++) {
    const prev = ring[i - 1], next = ring[i], k = (j + 1) % 4;
    face(prev[j], prev[k], next[k]);
    face(prev[j], next[k], next[j]);
  }
  const a = ring[0], b = ring[ring.length - 1];
  face(a[0], a[2], a[1]); face(a[0], a[3], a[2]);
  face(b[0], b[1], b[2]); face(b[0], b[2], b[3]);
  const result = new Geometry();
  result.setAttribute('position', floats(positions, 3));
  result.setAttribute('uv', floats(uv, 2));
  result.computeVertexNormals();
  return result;
}

/** Thin, branching seams following the facets, separate from the gold rims. */
function fissure(...points: [number, number, number][]): Geometry {
  return join(...points.slice(1).map(([x, y, z], i) => {
    const [ax, ay, az] = points[i], dx = x - ax, dy = y - ay, dz = z - az;
    const length = Math.hypot(dx, dy, dz);
    return shapes.cylinder(i === points.length - 2 ? 0.0004 : 0.002, 0.0024, (length + 2) / 1000, 5)
      .rotateX(Math.acos(dy / length)).rotateY(Math.atan2(dx, dz))
      .translate((x + ax) / 2000, (y + ay) / 2000, (z + az) / 2000);
  }));
}

/** a piece of the shell: its geometry, the material it's of, the joint it rides, where on it and in what order it
 *  grows (0, first: his shins; 1, last: his helm) */
interface PieceSpec { geo: () => Geometry; mat: 'stone' | 'iron' | 'rune'; on: JointName; at: [number, number, number]; turn?: [number, number, number]; order: number }

const once = <T>(make: () => T): (() => T) => { let v: T | undefined; return () => (v ??= make()); };

// the pieces' geometry, made once (every build shares it: `userData.shared`, which a model's dispose keeps)
const G = {
  greave: once(() => join(
    plate(1.06, [[-0.37, 0.077], [-0.35, 0.086], [-0.29, 0.081], [-0.13, 0.106], [-0.07, 0.095]]),
    plate(1.18, [[-0.114, 0.086], [-0.048, 0.115], [0.012, 0.108], [0.038, 0.08]], 10))),
  greaveRim: once(() => join(
    plate(1.18, [[-0.103, 0.094], [-0.092, 0.102], [-0.082, 0.104]], 10),
    plate(1.06, [[-0.363, 0.082], [-0.35, 0.092], [-0.335, 0.087]]),
    gem(0.038, 0.112, -0.218, 0.101).rotateX(0.12).translate(0, 0.01, 0.027))),
  greaveRune: once(() => gem(0.018, 0.037, -0.042, 0.136)),
  tasset: once(() => join(
    plate(1.21, [[-0.313, 0.079], [-0.28, 0.109], [-0.155, 0.11], [-0.142, 0.09]], 10),
    plate(1.25, [[-0.206, 0.109], [-0.192, 0.122], [-0.073, 0.109], [-0.062, 0.09]], 10)).translate(0, 0, 0.006)),
  belt: once(() => join(plate(0.97, [[-0.009, 0.217], [0.012, 0.241], [0.065, 0.23], [0.08, 0.217]]),
    gem(0.06, 0.05, 0.034, 0.234), gem(0.062, 0.057, 0.036, -0.232))),
  girdle: once(() => join(
    plate(0.97, [[0.007, 0.24], [0.016, 0.245], [0.055, 0.236], [0.064, 0.232]]),
    gem(0.032, 0.034, 0.035, 0.259), gem(0.033, 0.035, 0.036, -0.258))),
  breast: once(() => join(
    plate(1, [[0.244, 0.182], [0.271, 0.181], [0.31, 0.166]]),
    plate(0.8, [[-0.1, 0.17], [-0.084, 0.204], [-0.01, 0.217], [0.04, 0.198]]),
    plate(0.8, [[-0.023, 0.211], [0, 0.228], [0.085, 0.219], [0.13, 0.194]]),
    plate(0.86, [[0.048, 0.203], [0.074, 0.23], [0.162, 0.253], [0.234, 0.228], [0.274, 0.152]]))),
  band: once(() => join(
    plate(0.82, [[-0.093, 0.195], [-0.082, 0.21], [-0.064, 0.211]]),
    plate(0.95, [[0.227, 0.2], [0.244, 0.224], [0.26, 0.192], [0.272, 0.164]]),
    pair((s) => fold(s, [0, 170, 232, 0, -33, 0], [40, 186, 214, 0, -16, 0],
      [105, 193, 193, 0, -10, 0], [160, 178, 158, 0, -12, 0], [204, 139, 113, 0, -2, 0])),
    pair((s) => fold(s, [0, 44, 195, 0, -22, 0], [58, 87, 195, 0, -11, -3],
      [102, 109, 187, 0, -6, -4], [154, 123, 153, 0, -2, 0])),
    gem(0.069, 0.113, 0.129, 0.21).rotateY(Math.PI),
    chevron(0.107, 0.15, 0.184, 0.164, 0.025, 0.46, 0.49).rotateY(Math.PI))),
  heart: once(() => join(
    fissure([4, 56, 183], [24, 82, 197], [17, 108, 207], [32, 126, 207], [30, 159, 214]),
    fissure([17, 108, 207], [-23, 124, 209], [-54, 116, 201], [-80, 142, 197]),
    fissure([32, 126, 207], [52, 135, 204], [83, 128, 195], [109, 146, 193]),
    pair((s) => fissure([0, 171, 234], [s * 40, 186, 216], [s * 105, 193, 195], [s * 160, 178, 160])),
    fissure([28, 88, -202], [59, 98, -190], [78, 126, -197], [120, 144, -183]),
    fissure([78, 126, -197], [68, 154, -207], [80, 182, -198]),
    gem(0.021, 0.047, 0.132, 0.239).rotateY(Math.PI))),
  pauldron: once(() => join(
    plate(1.08, [[-0.175, 0.095], [-0.16, 0.121], [-0.035, 0.132]]),
    plate(1.03, [[-0.099, 0.133], [-0.083, 0.158], [0.02, 0.145]]),
    plate(1, [[-0.032, 0.153], [-0.012, 0.181], [0.056, 0.183], [0.108, 0.132], [0.124, 0.075]]))),
  pauldronRim: once(() => join(
    plate(1.04, [[-0.099, 0.137], [-0.088, 0.159], [-0.077, 0.159]]),
    plate(1, [[-0.031, 0.163], [-0.012, 0.188], [0.002, 0.188]]),
    plate(1, [[0.067, 0.177], [0.081, 0.164], [0.09, 0.149]]),
    pair((s) => fold(s, [0, -36, 187, 0, -4, 0], [42, 40, 181, 0, -15, 0],
      [87, 70, 168, 0, -19, 0], [136, 75, 117, 0, -14, 0], [180, 44, 39, 0, -4, 0])))),
  pauldronHeat: once(() => join(
    pair((s) => fissure([0, -36, 188], [42 * s, 40, 183], [87 * s, 70, 170], [136 * s, 75, 119], [180 * s, 44, 41])),
    fissure([85, 76, -141], [54, 55, -171], [59, 34, -170], [27, 12, -181], [30, -9, -186]),
    fissure([59, 34, -170], [84, 22, -162], [107, 36, -145]),
    fissure([-67, -9, 169], [-36, 20, 178], [-41, 43, 177], [-14, 70, 171]),
    fissure([-36, 20, 178], [8, 26, 186], [31, 12, 180]),
    fissure([-50, -91, 152], [-41, -62, 152], [-57, -46, 146], [-48, -28, 148]))),
  bracer: once(() => plate(1, [[-0.25, 0.066], [-0.23, 0.081], [-0.15, 0.082], [-0.065, 0.102], [-0.025, 0.09]])),
  bracerRim: once(() => join(plate(1, [[-0.234, 0.078], [-0.22, 0.089], [-0.2, 0.085]]),
    plate(1, [[-0.093, 0.098], [-0.071, 0.108], [-0.057, 0.103]]))),
  bracerRune: once(() => plate(1, [[-0.12, 0.093], [-0.112, 0.095]])),
  helm: once(() => join(
    plate(1.14, [[-0.043, 0.096], [0.006, 0.14], [0.105, 0.151], [0.183, 0.142], [0.24, 0.094], [0.254, 0.058]]),
    pair((side) => shapes.roundedBox(0.077, 0.116, 0.059, 1, 0.012).rotateZ(-0.28 * side)
      .rotateY(0.52 * side).translate(0.084 * side, 0.027, 0.122)),
    plate(1.15, [[0.12, 0.155], [0.148, 0.159], [0.218, 0.128], [0.256, 0.075], [0.263, 0.043]]))),
  crest: once(() => join(
    // The high point and swept brow share a central ridge, with a dark split below the eyes.
    fold(1, [0, 113, 207, 2, 0, 0], [0, 151, 201, 72, 17, 0],
      [0, 196, 184, 43, 0, 0], [0, 236, 147, 41, 0, 0],
      [0, 270, 114, 65, 0, 0], [0, 343, 80, 1, 0, 0]),
    pair((s) => fold(s, [33, -51, 191, 2, 0, 0], [30, -19, 193, 24, 13, -9],
      [30, 37, 197, 21, 0, -8], [29, 90, 196, 19, -7, -7])),
    pair((s) => fold(s, [37, 148, 195, 0, -8, 0], [78, 162, 172, 0, -16, 0],
      [125, 162, 126, 0, -24, 0], [170, 74, 66, 0, -4, 0])),
    pair((s) => fold(s, [54, 62, 174, 0, -10, 0], [86, 76, 157, 0, -10, 0],
      [117, 63, 125, 0, -15, 0], [155, 11, 85, 0, -3, 0])),
    plate(1.16, [[0.219, 0.131], [0.235, 0.111], [0.243, 0.094]]))),
  visor: once(() => join(
    pair((s) => fold(s, [25, 105, 185, 0, -1, 0], [63, 112, 174, 0, -10, 0], [103, 119, 148, 0, -1, 0])),
    pair((s) => fissure([s * 9, -32, 198], [s * 9, 37, 201], [s * 10, 96, 199], [s * 48, 83, 185])),
    pair((s) => fissure([0, 114, 205], [s * 47, 149, 198], [s * 78, 162, 174], [s * 125, 162, 128], [s * 170, 74, 68])),
    pair((s) => fissure([0, 235, 149], [s * 64, 270, 113], [0, 342, 81])),
    fissure([0, 114, 208], [0, 152, 202], [0, 195, 185], [0, 235, 148], [0, 274, 115], [0, 342, 81]))),
};

const SPECS: readonly PieceSpec[] = [
  { geo: G.greave, mat: 'stone', on: 'kneeL', at: [0, 0, 0], order: 0 },
  { geo: G.greave, mat: 'stone', on: 'kneeR', at: [0, 0, 0], order: 0 },
  { geo: G.greaveRim, mat: 'iron', on: 'kneeL', at: [0, 0, 0], order: 0.05 },
  { geo: G.greaveRune, mat: 'rune', on: 'kneeL', at: [0, 0, 0], order: 0.1 },
  { geo: G.greaveRim, mat: 'iron', on: 'kneeR', at: [0, 0, 0], order: 0.05 },
  { geo: G.greaveRune, mat: 'rune', on: 'kneeR', at: [0, 0, 0], order: 0.1 },
  { geo: G.tasset, mat: 'stone', on: 'thighL', at: [0.02, 0, 0], order: 0.2 },
  { geo: G.tasset, mat: 'stone', on: 'thighR', at: [-0.02, 0, 0], order: 0.2 },
  { geo: G.belt, mat: 'iron', on: 'hips', at: [0, 0.04, 0], order: 0.3 },
  { geo: G.girdle, mat: 'stone', on: 'hips', at: [0, 0.04, 0], order: 0.3 },
  { geo: G.breast, mat: 'stone', on: 'chest', at: [0, 0, 0], order: 0.45 },
  { geo: G.band, mat: 'iron', on: 'chest', at: [0, 0, 0], order: 0.5 },
  { geo: G.heart, mat: 'rune', on: 'chest', at: [0, 0, 0], order: 0.55 },
  { geo: G.pauldron, mat: 'stone', on: 'shoulderL', at: [0.02, 0, 0], order: 0.6 },
  { geo: G.pauldron, mat: 'stone', on: 'shoulderR', at: [-0.02, 0, 0], order: 0.6 },
  { geo: G.pauldronRim, mat: 'iron', on: 'shoulderL', at: [0.02, 0, 0], order: 0.65 },
  { geo: G.pauldronRim, mat: 'iron', on: 'shoulderR', at: [-0.02, 0, 0], order: 0.65 },
  { geo: G.pauldronHeat, mat: 'rune', on: 'shoulderL', at: [0.02, 0, 0], order: 0.68 },
  { geo: G.pauldronHeat, mat: 'rune', on: 'shoulderR', at: [-0.02, 0, 0], order: 0.68 },
  { geo: G.bracer, mat: 'stone', on: 'elbowL', at: [0, 0, 0], order: 0.7 },
  { geo: G.bracer, mat: 'stone', on: 'elbowR', at: [0, 0, 0], order: 0.7 },
  { geo: G.bracerRim, mat: 'iron', on: 'elbowL', at: [0, 0, 0], order: 0.72 },
  { geo: G.bracerRune, mat: 'rune', on: 'elbowL', at: [0, 0, 0], order: 0.75 },
  { geo: G.bracerRim, mat: 'iron', on: 'elbowR', at: [0, 0, 0], order: 0.72 },
  { geo: G.bracerRune, mat: 'rune', on: 'elbowR', at: [0, 0, 0], order: 0.75 },
  { geo: G.helm, mat: 'stone', on: 'head', at: [0, 0, 0], order: 0.85 },
  { geo: G.crest, mat: 'iron', on: 'head', at: [0, 0, 0], order: 0.9 },
  { geo: G.visor, mat: 'rune', on: 'head', at: [0, 0, 0], order: 1 },
];

/** the shell's three materials, of a kit (the hero's own, so it dissolves and flashes with him) */
function shellMaterials(kit: Kit): Record<PieceSpec['mat'], Material> {
  const stone = pbrMaterialMaps(granite(17), 1.5, 1.2), iron = pbrMaterialMaps(hammered(), 1, 0.8);
  return {
    stone: kit.std({ color: 0xb6a8be, emissive: 0x191622, roughness: 0.77, map: stone.map, normalMap: stone.normalMap, roughnessMap: stone.roughnessMap, normalScale: stone.normalScale }),
    iron: kit.std({ color: 0xffbd6a, emissive: 0x854909, metalness: 0.58, roughness: 0.65, map: iron.map, normalMap: iron.normalMap, roughnessMap: iron.roughnessMap, normalScale: iron.normalScale }),
    // (not dimmed near the camera: through the eyes his bracers' runes are in view, as a hero's glows are kept)
    rune: kit.glow(COLOSSUS_GLOW, HEAT, false),
  };
}

interface Piece { mesh: Mesh; spec: PieceSpec; off: Vec3; spin: Vec3 }

/** The shell on one hero's model. */
export class ColossusShell {
  private readonly pieces: Piece[] = [];
  private readonly rune: Material & { emissiveIntensity?: number };

  constructor(model: Model, kit: Kit = model.kit) {
    const j = model.joints;
    const mats = shellMaterials(kit);
    this.rune = mats.rune as Material & { emissiveIntensity?: number };
    const rnd = mulberry(91);
    for (const spec of SPECS) {
      const mesh = new Mesh(spec.geo(), mats[spec.mat]);
      mesh.position.set(...spec.at);
      mesh.userData.drawsAlone = true;
      mesh.userData.shared = true;
      mesh.castShadow = spec.mat !== 'rune';
      mesh.visible = false;
      mesh.name = `colossus ${spec.on}`;
      (j ? j[spec.on] : model.root).add(mesh);
      // (where it falls as it crumbles: out from his middle and down, turning)
      const side = spec.on.endsWith('L') ? 1 : spec.on.endsWith('R') ? -1 : rnd() - 0.5;
      this.pieces.push({ mesh, spec, off: new Vec3(side * (0.1 + rnd() * 0.12), -0.25 - rnd() * 0.2, 0.05 + rnd() * 0.1), spin: new Vec3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5) });
    }
  }

  /** Meshes of the shell, for a warm-up: one of each material on a kit of their own. */
  static samples(): Node[] {
    const kit = createKit();
    const mats = shellMaterials(kit);
    return (['stone', 'iron', 'rune'] as const).map((m) => new Mesh(m === 'stone' ? G.helm() : m === 'iron' ? G.band() : G.visor(), mats[m]));
  }

  /** Grown `k` of the way (0..1): each piece from nothing to its size in its turn, shins first, helm last, overshooting
   *  a little as it sets. `glow`: the runes' light now (1, full). `helm`: whether what rides the head is shown (not
   *  through his own eyes, where it would close round the camera). */
  grow(k: number, glow: number, helm: boolean): void {
    for (const p of this.pieces) {
      const own = Math.min(1, Math.max(0, (k - p.spec.order * 0.55) / 0.45));
      const s = own <= 0 ? 0 : own < 1 ? settle(own) : 1;
      this.place(p, s, 0, helm);
    }
    if (this.rune.emissiveIntensity !== undefined) this.rune.emissiveIntensity = HEAT * glow;
  }

  /** Falling off him `k` of the way (0..1): each piece drops out and down from where it rode, turning, and shrinks to
   *  nothing, the helm first and the greaves last (the reverse of its growth). */
  crumble(k: number, helm: boolean): void {
    for (const p of this.pieces) {
      const own = Math.min(1, Math.max(0, (k - (1 - p.spec.order) * 0.4) / 0.6));
      this.place(p, 1 - own * own, own, helm);
    }
    if (this.rune.emissiveIntensity !== undefined) this.rune.emissiveIntensity = HEAT * Math.max(0, 1 - k * 2);
  }

  /** Every piece's world position now that is shown (where the dust of its crumbling rises), into `out`. */
  shownAt(out: Vec3[]): Vec3[] {
    out.length = 0;
    for (const p of this.pieces) if (p.mesh.visible && p.spec.mat === 'stone') out.push(p.mesh.getWorldPosition(new Vec3()));
    return out;
  }

  /** Gone: every piece hidden and back where it rides. */
  hide(): void { for (const p of this.pieces) this.place(p, 0, 0, false); }

  dispose(): void {
    for (const p of this.pieces) p.mesh.removeFromParent();
    this.pieces.length = 0;
  }

  private place(p: Piece, s: number, fall: number, helm: boolean): void {
    const shown = s > 0.001 && (helm || p.spec.on !== 'head');
    p.mesh.visible = shown;
    if (!shown) return;
    p.mesh.scale.setScalar(s);
    p.mesh.position.set(p.spec.at[0] + p.off.x * fall, p.spec.at[1] + p.off.y * fall * fall, p.spec.at[2] + p.off.z * fall);
    p.mesh.rotation.set(p.spin.x * fall * 2, p.spin.y * fall * 2, p.spin.z * fall * 2);
  }
}

/** an ease that overshoots by a few per cent and settles (a slab slammed into place) */
function settle(t: number): number {
  const c = 1.6;
  return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2;
}
