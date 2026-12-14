// The Stag of Ash's trophy (data/foes/stag.ts, a wall trophy): its head, mounted as a hunter mounts a stag's, still
// burning. Everything of it is the boss's own (entities/models/stag.ts, entities/stag.ts) as a player meets it in the
// fight: its hide wood burnt to char with the embers glowing through every crack (its fissure map, `veins`), its eyes
// and nostrils coals, its antlers swept back with three thin tongues of flame and a white-hot heart at
// every tine, and the smoke and embers its antlers shed, here with grey ash drifting down off them. The tongues are
// one mesh whose points sway and stretch each frame, as the rooms' candles do (world/candleFlames.ts), kept out of the
// room's merge (`moving`); the smoke, the embers and the ash are the particle pools' (fx/particles.ts), no light of its
// own. A pale skull with antlers read as any deer's (from Kenneth: "not obvious from which boss it came from, where are
// the ash/fire effects"). Nothing of the Stag's own chunk is loaded for it (entities/bosses/, the fight's alone).
import { Attribute, Color, DynamicDrawUsage, Euler, Geometry, LitMaterial, Mat4, Material, Node, Quat, RepeatWrapping, Vec2, Vec3, mergeGeometries } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { bark, pbrMaterialMaps, veins } from '../../core/textures';
import { organic, taperTube } from '../../entities/models/shapes';
import { col, particles } from '../../fx/particles';
import { mulberry } from '../../util';
import type { TrophyDef } from '../../data/houses';
import { glowOf, moving, part, type TrophyLife, type TrophyModel } from '../trophyKit';

const V = (x: number, y: number, z: number) => new Vec3(x, y, z);
/** where the antlers' roots stand on its crown (m, from the shield's middle) */
const ROOT: [number, number, number] = [0, 0.154, 0.18];
/** how much larger than as modelled its head and neck are (the antlers are fitted on their own) */
const HEAD = 1.2;
/** half the gap between the two roots (m) */
const APART = 0.064;
/** a tine's flame: its tongues' count, width and height (m), and how far they stretch and lean as they waver (a share
 *  of their height, rad) at three rates (rad/s), as a candle's in the rooms: none a steady beat, none a flash */
const FLAME = { tongues: 3, width: 0.017, tall: [0.05, 0.085] as const, stretch: 0.28, lean: 0.16, waves: [6.3, 11.1, 2.9] };
/** how far a tongue leans off upright as it stands (rad): a flame rises, and leant further they read as spikes */
const FLAME_TILT = 0.14;
/** what comes off the antlers (s between, at a random tine): smoke, an ember, a flake of ash */
const SHED = { smoke: 0.22, ember: 0.3, ash: 0.45 };

/** Swept beams with a forward brow tine and three upright points. Each flame starts on its own tip. */
function growPair(): { pieces: Geometry[]; tips: Vec3[] } {
  const pieces: Geometry[] = [], tips: Vec3[] = [];
  for (const s of [-1, 1]) {
    const p = (x: number, y: number, z: number) => V(s * x, y + s * x * 0.039, z);
    const beam = [p(APART, 0, 0), p(0.126, 0.077, 0.023), p(0.222, 0.116, 0.006),
      p(0.315, 0.174, -0.038), p(0.379, 0.261, -0.044), p(0.39, 0.368, -0.016)];
    const tine = (points: Vec3[], r: number) => {
      pieces.push(taperTube(points, t => r * (1 - 0.91 * t) * (1 + 0.06 * Math.cos(36 * t)), points.length * 4, 7));
      tips.push(points[points.length - 1]);
    };
    tine(beam, 0.036);
    tine([beam[1], p(0.12, 0.138, 0.094), p(0.085, 0.212, 0.136)], 0.019);
    tine([beam[2], p(0.185, 0.211, 0.005), p(0.193, 0.344, 0.034)], 0.023);
    tine([beam[3], p(0.297, 0.263, -0.008), p(0.271, 0.384, 0.042)], 0.018);
    tine([beam[3], p(0.414, 0.183, -0.016), p(0.469, 0.244, 0.026)], 0.015);
  }
  return { pieces, tips };
}

/** One tongue of flame: where its foot stands on its tine and its lean (no size: its height is scaled with its
 *  sway, after it's leant; scaled before, a cone a metre tall leant and squashed to its height lay near flat), its
 *  height (m) and its own phase. */
interface Tongue { at: Mat4; tall: number; phase: number }

/** A wavering from -1 to 1 at time `t`, a tongue's own by `phase`. */
function waver(t: number, phase: number, by: number): number {
  const [a, b, c] = FLAME.waves;
  return 0.5 * Math.sin(t * a + phase * by) + 0.3 * Math.sin(t * b + phase * 2.3 * by) + 0.2 * Math.sin(t * c + phase);
}

/** The tongues at every tine drawn as one mesh, and the life that sways and stretches them a frame. */
function flamesAt(g: Node, tips: Vec3[], material: Material, rng: () => number): TrophyLife {
  const tongue = shapes.cone(FLAME.width, 1, 6, 1).translate(0, 0.5, 0).toNonIndexed();
  const shape = (tongue.attributes.position.array as Float32Array).slice();
  const points = tongue.attributes.position.count;
  const tongues: Tongue[] = [];
  for (const tip of tips) {
    for (let f = 0; f < FLAME.tongues; f++) {
      const tall = FLAME.tall[0] + rng() * (FLAME.tall[1] - FLAME.tall[0]);
      const lean = new Euler((rng() * 2 - 1) * FLAME_TILT, rng() * Math.PI, (rng() * 2 - 1) * FLAME_TILT);
      const at = new Mat4().compose(tip, new Quat().setFromEuler(lean), V(1, 1, 1));
      tongues.push({ at, tall, phase: rng() * 10 });
    }
  }
  const geometry = mergeGeometries(tongues.map(({ at, tall }) => tongue.clone().scale(1, tall, 1).applyMatrix4(at)));
  (geometry.attributes.position as Attribute).setUsage(DynamicDrawUsage);
  geometry.computeBoundingSphere();
  geometry.boundingSphere!.radius += FLAME.tall[1] * FLAME.stretch;
  const mesh = moving(part(g, geometry, material));
  mesh.name = 'trophy stag flames';
  mesh.castShadow = false;
  const sway = new Mat4(), turn = new Euler(), size = new Vec3(), placed = new Mat4();
  const point = new Vec3(), foot = new Vec3(), turned = new Quat();
  return (dt, t) => {
    const position = geometry.attributes.position as Attribute;
    const out = position.array as Float32Array;
    tongues.forEach((one, k) => {
      const up = 1 + FLAME.stretch * waver(t, one.phase, 1);
      turn.set(FLAME.lean * waver(t * 0.9, one.phase, 1.7), 0, FLAME.lean * waver(t * 1.1, one.phase, 2.9));
      size.set(1 / Math.sqrt(up), up * one.tall, 1 / Math.sqrt(up));
      placed.multiplyMatrices(one.at, sway.compose(foot, turned.setFromEuler(turn), size));
      for (let i = 0; i < points; i++) point.fromArray(shape, i * 3).applyMatrix4(placed).toArray(out, (k * points + i) * 3);
    });
    position.needsUpdate = true;
  };
}

/** What its antlers shed, a little at a time at a random tine: smoke trailing up, an ember floating up and out as
 *  the boss's do (entities/stag.ts, its frame's), and a flake of grey ash drifting down. */
function shedding(g: Node, tips: Vec3[], rng: () => number): TrophyLife {
  const due = { smoke: 0, ember: SHED.ember / 2, ash: SHED.ash / 3 };
  const at = new Vec3();
  const tipNow = (): Vec3 => g.localToWorld(at.copy(tips[Math.floor(rng() * tips.length)]));
  const smoke = col(0x231c18), ember = col(0xffa040, 3), emberEnd = col(0xff3010, 1.2), ash = col(0x9a9088);
  return (dt) => {
    due.smoke -= dt;
    due.ember -= dt;
    due.ash -= dt;
    if (due.smoke <= 0) {
      due.smoke += SHED.smoke;
      const p = tipNow();
      particles.smoke.spawn({ x: p.x, y: p.y + 0.04, z: p.z, vx: (rng() - 0.5) * 0.05, vy: 0.2, vz: (rng() - 0.5) * 0.05,
        life: 1.6, size: 0.1, sizeEnd: 0.32, color: smoke, alpha: 0.3, gravity: -0.05, drag: 0.4 });
    }
    if (due.ember <= 0) {
      due.ember += SHED.ember * (0.6 + rng() * 0.8);
      const p = tipNow();
      particles.glow.spawn({ x: p.x, y: p.y + 0.03, z: p.z, vx: (rng() - 0.5) * 0.12, vy: 0.25 + rng() * 0.15,
        vz: rng() * 0.08, life: 1.1, size: 0.035, sizeEnd: 0.01, color: ember, colorEnd: emberEnd, gravity: -0.15, drag: 0.6 });
    }
    if (due.ash <= 0) {
      due.ash += SHED.ash * (0.6 + rng() * 0.8);
      const p = tipNow();
      particles.smoke.spawn({ x: p.x, y: p.y - 0.02, z: p.z + 0.02, vx: (rng() - 0.5) * 0.08, vy: -0.02,
        vz: 0.03 + rng() * 0.05, life: 2.4, size: 0.022, sizeEnd: 0.015, color: ash, alpha: 0.8, gravity: 0.1, drag: 1.5 });
    }
  };
}

/** One hide from the rounded breast to the jaw. The lower rings sink into the shield at the back.
 *  Keep the texture seam there too, so the ember cracks flow across the throat. */
function stagNeck(): Geometry {
  // Height, half-width, back and front of each oval, in the head's frame.
  const rings = [
    [-0.232, 0.001, -0.002, 0.006],
    [-0.221, 0.042, -0.006, 0.053],
    [-0.198, 0.078, -0.008, 0.093],
    [-0.165, 0.106, -0.008, 0.127],
    [-0.126, 0.121, -0.008, 0.149],
    [-0.087, 0.119, -0.006, 0.161],
    [-0.051, 0.105, 0.003, 0.174],
    [-0.018, 0.089, 0.024, 0.191],
    [0.014, 0.081, 0.051, 0.214],
    [0.048, 0.076, 0.084, 0.227],
    [0.078, 0.062, 0.109, 0.221],
  ];
  const neck = shapes.lathe(rings.map(([y, width]) => new Vec2(width, y)), 32, Math.PI);
  const pos = neck.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const [, width, back, front] = rings[i % rings.length];
    const x = pos.getX(i), facing = pos.getZ(i) / width;
    // A central ridge with a shallow hollow to either side, fading into the shoulders.
    const ridge = 0.055 * width * Math.max(0, facing) ** 3 * Math.cos(8 * x / width);
    pos.setZ(i, back + (front - back) * (1 + facing) / 2 + ridge);
  }
  neck.computeVertexNormals();
  return organic(neck, 0.003, 26, 4);
}

/** The Stag of Ash's head on its mount, burning. */
export const model: TrophyModel = (g: Node, def: TrophyDef) => {
  const maps = pbrMaterialMaps(bark(), 1.4, 2);
  // (its hide as the boss's: the char's colour lifted a little off the shield's dark oak, which took the boss's own
  // near-black in the room's firelight, and the embers through its fissures)
  const fine = veins(73, 14).clone();
  fine.wrapS = fine.wrapT = RepeatWrapping;
  fine.repeat.set(2.4, 1.8);
  const char = new LitMaterial({
    color: new Color(def.colour).lerp(new Color(0x6a5240), 0.5), roughness: 0.94, normalMap: maps.normalMap,
    normalScale: new Vec2(2.4, 2.4), emissive: 0xff5a14, emissiveMap: fine, emissiveIntensity: 1.6,
  });
  // (its antlers the same char, their fissures finer)
  const fineAntler = fine.clone();
  fineAntler.repeat.set(3, 3);
  const antlerChar = char.clone();
  antlerChar.emissiveMap = fineAntler;
  const coal = new LitMaterial({ color: 0x0c0a09, roughness: 0.9 });
  const eye = glowOf(0xffc070, 3);
  const flame = glowOf(def.trim, 1.5);
  const core = glowOf(0xffd890, 2);
  const rng = mulberry(61);

  // (the head and neck in a node of their own, grown to the shield's size about its face)
  const head = new Node();
  head.scale.setScalar(HEAD);
  g.add(head);
  part(head, stagNeck(), char);
  // the head held up and out to the room: a broad deep skull, a short muzzle tapering to its blunt nose (a stag's
  // head is short and deep; a long thin face read as an anteater's snout, from Kenneth)
  part(head, organic(shapes.sphere(1, 18, 14), 0.05, 4, 5), char, [0, 0.07, 0.17], [-0.15, 0, 0],
    [0.098, 0.088, 0.1]);
  // (the bridge of its nose and its cheeks into the muzzle, deep, down and out a little)
  const face = [V(0, 0.06, 0.2), V(0, 0.015, 0.265), V(0, -0.03, 0.31)];
  part(head, organic(taperTube(face, (t) => 0.068 - t * 0.024, 8, 14), 0.004, 30, 7).scale(1, 1.2, 1), char);
  part(head, organic(shapes.sphere(1, 14, 10), 0.04, 5, 8), char, [0, -0.025, 0.3], [0.6, 0, 0],
    [0.046, 0.05, 0.05]);
  part(head, organic(shapes.sphere(1, 12, 10), 0.08, 5, 9), coal, [0, -0.035, 0.342], [0.6, 0, 0],
    [0.034, 0.028, 0.022]);
  // (its eyes and nostrils coals, as the boss's)
  for (const s of [-1, 1]) {
    part(head, shapes.sphere(1, 10, 6), coal, [s * 0.072, 0.076, 0.224], [0, s * 0.6, s * 0.28], [0.028, 0.019, 0.015]);
    part(head, shapes.sphere(1, 10, 6), eye, [s * 0.077, 0.077, 0.234], [0, s * 0.55, s * 0.31],
      [0.017, 0.009, 0.008]).castShadow = false;
    part(head, shapes.sphere(0.004, 6, 5), eye, [s * 0.015, -0.04, 0.36]).castShadow = false;
    part(head, taperTube([V(s * 0.025, 0.095, 0.253), V(s * 0.073, 0.102, 0.235),
      V(s * 0.101, 0.087, 0.18)], t => 0.014 - 0.009 * t, 9, 6), char);
    // Cupped ears.
    for (const inner of [false, true]) {
      part(head, shapes.sphere(1, 12, 7), inner ? coal : char, [s * 0.138, 0.103, inner ? 0.157 : 0.144],
        [0, s * 0.21, s * 0.4], inner ? [0.062, 0.019, 0.012] : [0.084, 0.031, 0.021]);
    }
  }

  const { pieces, tips } = growPair();
  for (const geo of pieces) part(g, geo.translate(...ROOT), antlerChar);
  // (a burr ring at each root, where antler meets skull)
  for (const s of [-1, 1]) {
    part(g, organic(shapes.torus(0.024, 0.011, 6, 14), 0.003, 90, 40 + s), antlerChar,
      [ROOT[0] + s * APART, ROOT[1] + 0.006, ROOT[2]], [Math.PI / 2 - 0.2, 0, s * -0.4]);
  }
  // (at every tine its white-hot heart, and its tongues of flame over it, alive)
  const placed = tips.map(tip => tip.add(V(...ROOT)));
  for (const tip of placed) part(g, shapes.sphere(0.012, 6, 5), core, [tip.x, tip.y + 0.006, tip.z]).castShadow = false;
  const flames = flamesAt(g, placed, flame, rng);
  const shed = shedding(g, placed, mulberry(67));
  return (dt, t) => {
    flames(dt, t);
    shed(dt, t);
  };
};
