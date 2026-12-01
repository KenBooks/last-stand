// The Stag of Ash's trophy (data/foes/stag.ts, a wall trophy): its head, mounted as a hunter mounts a stag's, still
// burning. Everything of it is the boss's own (entities/models/stag.ts, entities/stag.ts) as a player meets it in the
// fight: its hide wood burnt to char with the embers glowing through every crack (its fissure map, `veins`), its eyes
// and nostrils coals, its antlers blackened `branches()` with three thin tongues of flame and a white-hot heart at
// every tine, and the smoke and embers its antlers shed, here with grey ash drifting down off them. The tongues are
// one mesh whose points sway and stretch each frame, as the rooms' candles do (world/candleFlames.ts), kept out of the
// room's merge (`moving`); the smoke, the embers and the ash are the particle pools' (fx/particles.ts), no light of its
// own. A pale skull with antlers read as any deer's (from Kenneth: "not obvious from which boss it came from, where are
// the ash/fire effects"). Nothing of the Stag's own chunk is loaded for it (entities/bosses/, the fight's alone).
import { Attribute, Box3, Color, DynamicDrawUsage, Euler, Geometry, LitMaterial, Mat4, Material, Node, Quat, RepeatWrapping, Vec2, Vec3, mergeGeometries } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { bark, pbrMaterialMaps, veins } from '../../core/textures';
import { branches, organic, taperTube } from '../../entities/models/shapes';
import { col, particles } from '../../fx/particles';
import { mulberry } from '../../util';
import type { TrophyDef } from '../../data/houses';
import { glowOf, moving, part, type TrophyLife, type TrophyModel } from '../trophyKit';

const V = (x: number, y: number, z: number) => new Vec3(x, y, z);
/** where the antlers' roots stand on its crown (m, from the shield's middle) */
const ROOT: [number, number, number] = [0, 0.12, 0.13];
/** half the gap between the two roots (m) */
const APART = 0.055;
/** the room the antlers may grow into beside and above their roots, and out from the shield (m): within its field */
const REACH = { wide: 0.46, high: 0.32, nearest: 0.03, farthest: 0.36 };
/** a tine's flame: its tongues' count, width and height (m), and how far they stretch and lean as they waver (a share
 *  of their height, rad) at three rates (rad/s), as a candle's in the rooms: none a steady beat, none a flash */
const FLAME = { tongues: 3, width: 0.017, tall: [0.05, 0.085] as const, stretch: 0.28, lean: 0.16, waves: [6.3, 11.1, 2.9] };
/** how far a tongue leans off upright as it stands (rad): a flame rises, and leant further they read as spikes */
const FLAME_TILT = 0.14;
/** what comes off the antlers (s between, at a random tine): smoke, an ember, a flake of ash */
const SHED = { smoke: 0.22, ember: 0.3, ash: 0.45 };

/** The pair grown at its roots: the beams forking twice into their tines, a brow tine low over the face. */
function growPair(rng: () => number): { pieces: Geometry[]; tips: Vec3[] } {
  const pieces: Geometry[] = [], tips: Vec3[] = [];
  for (const s of [-1, 1]) {
    branches(rng, V(s * APART, 0, 0), V(s * 0.6, 1, 0.2), 0.36, 0.046, 2, pieces, tips, 0.45, 6);
    branches(rng, V(s * APART, 0.02, 0.01), V(s * 0.3, 0.4, 1), 0.11, 0.018, 0, pieces, [], 0.5, 5);
  }
  return { pieces, tips };
}

/** The scale that keeps the grown pair within `REACH` (across and up alike, so they keep their shape), and the squash
 *  of its depth that keeps it off the shield and within its room out. */
function fitOf(pieces: Geometry[]): { k: number; kz: number } {
  const box = new Box3();
  for (const geo of pieces) {
    geo.computeBoundingBox();
    box.union(geo.boundingBox!);
  }
  const wide = Math.max(Math.abs(box.min.x), Math.abs(box.max.x));
  const k = Math.min(1, REACH.wide / wide, REACH.high / Math.max(box.max.y, 1e-3));
  const back = Math.max(-box.min.z, 1e-3), front = Math.max(box.max.z, 1e-3);
  const kz = Math.min(k, (ROOT[2] - REACH.nearest) / back, (REACH.farthest - ROOT[2]) / front);
  return { k, kz };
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

  // the neck, cut where it was mounted, its back on the shield, and the head over it turned out to the room
  part(g, organic(shapes.sphere(1, 16, 12), 0.08, 4, 3), char, [0, -0.1, 0.06], [0.1, 0, 0], [0.12, 0.2, 0.07]);
  part(g, organic(shapes.sphere(1, 18, 14), 0.06, 4, 5), char, [0, 0.05, 0.14], [-0.2, 0, 0], [0.095, 0.1, 0.11]);
  // (the long face out and down to its muzzle, a deer's)
  const face = [V(0, 0.03, 0.17), V(0, -0.05, 0.27), V(0, -0.13, 0.34), V(0, -0.18, 0.37)];
  part(g, organic(taperTube(face, (t) => 0.072 - t * 0.034, 10, 12), 0.004, 30, 7), char);
  part(g, organic(shapes.sphere(1, 12, 10), 0.08, 5, 9), coal, [0, -0.19, 0.375], [0.4, 0, 0],
    [0.04, 0.032, 0.035]);
  // (its eyes and nostrils coals, as the boss's)
  for (const s of [-1, 1]) {
    part(g, shapes.sphere(0.019, 10, 8), eye, [s * 0.064, 0.035, 0.215]).castShadow = false;
    part(g, shapes.sphere(0.007, 6, 5), eye, [s * 0.013, -0.2, 0.402]).castShadow = false;
    // (its ears, laid back and out)
    part(g, organic(shapes.sphere(1, 10, 8), 0.1, 5, 11 + s), char, [s * 0.105, 0.11, 0.09],
      [0.3, s * 0.4, s * -0.7], [0.065, 0.024, 0.032]);
  }

  // its antlers, the boss's own grown small, fitted to the shield's room
  const { pieces, tips } = growPair(rng);
  const { k, kz } = fitOf(pieces);
  for (const geo of pieces) part(g, geo.scale(k, k, kz).translate(...ROOT), antlerChar);
  // (a burr ring at each root, where antler meets skull)
  for (const s of [-1, 1]) {
    part(g, organic(shapes.torus(0.024, 0.011, 6, 14), 0.003, 90, 40 + s), antlerChar,
      [ROOT[0] + s * APART * k, ROOT[1] + 0.006, ROOT[2]], [Math.PI / 2 - 0.2, 0, s * -0.4]);
  }
  // (at every tine its white-hot heart, and its tongues of flame over it, alive)
  const placed = tips.map((tip) => V(ROOT[0] + tip.x * k, ROOT[1] + tip.y * k, ROOT[2] + tip.z * kz));
  for (const tip of placed) part(g, shapes.sphere(0.012, 6, 5), core, [tip.x, tip.y + 0.006, tip.z]).castShadow = false;
  const flames = flamesAt(g, placed, flame, rng);
  const shed = shedding(g, placed, mulberry(67));
  return (dt, t) => {
    flames(dt, t);
    shed(dt, t);
  };
};
