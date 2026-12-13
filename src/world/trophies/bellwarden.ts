// The Bell-Warden's trophy (data/foes/bellwarden.ts, a cabinet trophy): the lesser bell it was, cracked and silenced,
// set mouth down in the middle of an oak plinth as a bell taken down from its tower is kept. Its pieces are the
// guard's own (entities/models/bellWarden.ts: cast bronze gone brown, verdigris on its bands round the sound bow and
// the shoulder, the broken iron loop on its crown), at a cabinet piece's size. Everything rests on what's under it:
// the lip on the plinth, the loop in the crown's boss. Its clapper laid beside it, a pale glowing ball on a short
// shank, read as an odd orb and pushed the bell off its middle (from Kenneth: "odd orb, remove it, center the bell").
// Nothing of the guard's own chunk is loaded for it (entities/foes/, the fight's alone).
import { LitMaterial, Node, Vec2, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { grunge, pbrMaterialMaps } from '../../core/textures';
import { organic, taperTube } from '../../entities/models/shapes';
import type { TrophyDef } from '../../data/houses';
import type { Mats } from '../rooms';
import { part, type TrophyModel } from '../trophyKit';

const V = (x: number, y: number, z: number) => new Vec3(x, y, z);
/** the bell's profile bottom to top, the guard's own (faces out): radius against the lip's, height against the bell's */
const SHAPE: [number, number][] = [
  [0.93, 0], [1, 0.015], [0.99, 0.05], [0.9, 0.1], [0.76, 0.17], [0.64, 0.27], [0.57, 0.42], [0.54, 0.6],
  [0.53, 0.76], [0.52, 0.84], [0.47, 0.9], [0.35, 0.95], [0.18, 0.98], [0.01, 0.99],
];
/** the bell's lip radius and height (m): squat as a lesser bell is, within the cabinet's 0.34 m of depth */
const LIP = 0.137, HIGH = 0.25;
/** the plinth it stands on: width, depth and height (m) */
const PLINTH = { w: 0.42, d: 0.29, h: 0.035 };

/** The bell's outer radius at `h` of its height (0 the lip, 1 the crown), read off its profile. */
function radiusAt(h: number): number {
  for (let i = 1; i < SHAPE.length; i++) {
    const [r1, h1] = SHAPE[i], [r0, h0] = SHAPE[i - 1];
    if (h <= h1) return LIP * (r0 + ((h - h0) / (h1 - h0)) * (r1 - r0));
  }
  return 0;
}

/** The Bell-Warden's bell on its plinth. */
export const model: TrophyModel = (g: Node, def: TrophyDef, M: Mats) => {
  const maps = pbrMaterialMaps(grunge(), 2, 1);
  // (cast bronze gone brown, as the guard's own)
  const bronze = new LitMaterial({
    color: def.colour, metalness: 0.5, roughness: 0.5, map: maps.map, roughnessMap: maps.roughnessMap,
    normalMap: maps.normalMap, normalScale: new Vec2(0.9, 0.9),
  });
  const verdigris = new LitMaterial({ color: 0x368c7b, metalness: 0.25, roughness: 0.65 });
  const iron = new LitMaterial({ color: 0x686566, metalness: 0.7, roughness: 0.6 });
  const crack = new LitMaterial({ color: 0x0c0907, roughness: 1 });
  const top = PLINTH.h;

  // the plinth: an oak block with a moulded edge, on the stand
  part(g, shapes.box(PLINTH.w, PLINTH.h, PLINTH.d), M.oak, [0, PLINTH.h / 2, 0]);
  part(g, shapes.box(PLINTH.w + 0.012, 0.008, PLINTH.d + 0.012), M.oak, [0, 0.004, 0]);

  part(g, shapes.box(PLINTH.w + 0.004, 0.004, PLINTH.d + 0.004), M.brass, [0, 0.025, 0]);
  for (const s of [-1, 1]) for (const side of [-1, 1]) {
    part(g, shapes.box(0.042, 0.029, 0.04), M.brass, [s * 0.191, 0.022, side * 0.127]);
    part(g, shapes.icosahedron(0.007), iron, [s * 0.191, 0.036, side * 0.127]);
  }

  // the bell, mouth down, its lip on the plinth's middle
  const bell = new Node();
  bell.position.set(0, top, 0);
  bell.rotation.y = 0.12;
  g.add(bell);
  const profile = SHAPE.map(([r, h]) => new Vec2(Math.max(1e-4, LIP * r), HIGH * h));
  part(bell, organic(shapes.lathe(profile, 28), 0.0005, 3, 5), bronze);
  // (the lip's rim and the inside's edge, a thickness of bronze seen as the bell is looked at from a little above)
  part(bell, shapes.torus(LIP * 0.975, 0.006, 6, 32).rotateX(Math.PI / 2), bronze, [0, 0.005, 0]);
  // the bands round the sound bow and the shoulder, gone green where the rain ran
  for (const h of [0.08, 0.82]) {
    part(bell, shapes.torus(radiusAt(h) + 0.001, 0.0045, 6, 32).rotateX(Math.PI / 2), verdigris, [0, HIGH * h, 0]);
  }
  // Fillets around the waist and a row of raised pointed arches cast onto the shoulder.
  for (const h of [0.14, 0.34, 0.39, 0.76, 0.88]) {
    part(bell, shapes.torus(radiusAt(h), 0.0025, 5, 32).rotateX(Math.PI / 2), M.brass, [0, HIGH * h, 0]);
  }
  const surface = (a: number, h: number) => V(Math.sin(a) * radiusAt(h), HIGH * h, Math.cos(a) * radiusAt(h));
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    const arch = [surface(a - 0.262, 0.395), surface(a - 0.253, 0.609), surface(a, 0.745),
      surface(a + 0.253, 0.609), surface(a + 0.262, 0.395)];
    part(bell, taperTube(arch, () => 0.0026, 12, 4), M.brass).castShadow = false;
    const p = surface(a, 0.56);
    part(bell, shapes.octahedron(1), verdigris, [p.x, p.y, p.z], [0, a, 0], [0.012, 0.029, 0.005]);
    const stud = surface(a, 0.26);
    part(bell, shapes.icosahedron(0.005), M.brass, [stud.x, stud.y, stud.z]);
  }
  // the crack that silenced it: up from the lip through the sound bow, a dark line in the bronze, a hair proud of it
  const along: Vec3[] = [];
  for (let i = 0; i <= 6; i++) {
    const h = 0.005 + i * 0.075, a = 0.25 + (i % 2 ? 0.06 : -0.04) + i * 0.015;
    const r = radiusAt(h) + 0.0006;
    along.push(V(Math.sin(a) * r, HIGH * h, Math.cos(a) * r));
  }
  part(bell, taperTube(along, (t) => 0.0038 * (1 - t * 0.83), 18, 4), crack).castShadow = false;
  // the crown: a boss the headstock was bolted to, the iron loop standing in it, broken through at its upper left where
  // it was torn down (its arc turned so its gap is there, its foot whole in the boss)
  const crownY = HIGH * 0.985;
  part(bell, shapes.cylinder(0.022, 0.026, 0.014, 14), bronze, [0, crownY + 0.005, 0]);
  part(bell, shapes.torus(0.034, 0.0085, 6, 16, Math.PI * 1.45), iron,
    [0, crownY + 0.012 + 0.034 * 0.55, 0], [0, 0, 1.025 * Math.PI]);
};
