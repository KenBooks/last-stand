// The Ossuary Twins' trophy (data/foes/twins.ts, keyed by Slab's id as the pair is counted; a cabinet trophy): their two skulls on a velvet cushion, bound together
// by a length of their chain of bone, its gold light still in a few links. The skulls are the crypt's (world/skull.ts:
// a distance field meshed with surface nets, its hollows darkened in its vertex colours, as the Twins' own are made
// from), Slab's broad with an ember in its sockets, Reliquary's drawn long with a cold light and the third eye in its
// brow; the links are the Twins' chain's (entities/models/twins.ts). Nothing of the Twins' own chunk is loaded for it.
import { CatmullRom3, Color, LitMaterial, Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { netGeometry, skullParts, SKULL_BOX } from '../skull';
import { fieldOf } from '../../entities/models/sdf';
import { SKULL_EYE } from '../../entities/models/ossuary';
import type { TrophyDef } from '../../data/houses';
import type { Mats } from '../rooms';
import { glowOf, part, type TrophyModel } from '../trophyKit';

/** the grid a skull is meshed on (m), the crypt's own: 4.4k triangles each (at 11 mm its sockets were lost) */
const SKULL_CELL = 0.008;
/** the skulls' size against the crypt's, how far apart their middles stand, and how they turn in to each other */
const SKULL = 1.16;
const APART = 0.115;
const TURN = 0.22;
/** the cushion's top (m), and the link's size and spacing along the chain */
const CUSHION_TOP = 0.055;
const LINK = 0.013;
const STEP = 0.027;

/** The Twins' skulls on their cushion, bound by their chain. */
export const model: TrophyModel = (g: Node, def: TrophyDef, M: Mats) => {
  // (a bone a shade darker than the pair's colour: in the room's firelight it burned to a peach)
  const bone = new LitMaterial({ color: new Color(def.colour).multiplyScalar(0.78), roughness: 0.8,
    vertexColors: true });
  const link = new LitMaterial({ color: def.colour, roughness: 0.7 });
  const lit = new LitMaterial({ color: def.colour, roughness: 0.6, emissive: def.trim, emissiveIntensity: 0.6 });
  const velvet = new LitMaterial({ color: 0x82182a, roughness: 0.95 });
  // The piped cushion rounds under the skulls, resting on the stand.
  const cushion = shapes.box(0.46, CUSHION_TOP, 0.278, 10, 4, 8);
  const pos = cushion.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const edge = Math.max(Math.abs(x / 0.23), Math.abs(z / 0.139));
    const round = 1 - (2 * y / CUSHION_TOP) ** 2;
    pos.setXYZ(i, x * (1 + round * 0.035), y * (1 - 0.39 * edge ** 4), z * (1 + round * 0.07));
  }
  cushion.computeVertexNormals();
  part(g, cushion, velvet, [0, CUSHION_TOP / 2, 0]);
  for (const s of [-1, 1]) {
    part(g, shapes.box(0.478, 0.004, 0.004), M.brass, [0, 0.028, s * 0.149]);
    part(g, shapes.box(0.004, 0.004, 0.3), M.brass, [s * 0.238, 0.028, 0]);
    for (const z of [-0.147, 0.147]) {
      part(g, shapes.sphere(0.009, 7, 5), M.brass, [s * 0.237, 0.028, z]);
      part(g, shapes.cylinder(0.005, 0.012, 0.024, 8), M.brass, [s * 0.237, 0.013, z]);
    }
  }
  // (the skulls, sunk a little into the cushion: Slab's broad, Reliquary's long, each turned in to the other)
  // Work in the sculpt's frame. The Crypt's floor prop is enlarged after meshing, burying the bands and eyes.
  const geo = netGeometry(fieldOf(skullParts()), SKULL_BOX, SKULL_CELL);
  const twins: { x: number; turn: number; scale: [number, number, number]; eyes: number; third: boolean }[] = [
    { x: -APART, turn: TURN, scale: [SKULL * 1.19, SKULL, SKULL], eyes: 0xffb060, third: false },
    { x: APART, turn: -TURN, scale: [SKULL * 0.96, SKULL * 1.16, SKULL * 1.12], eyes: 0x8fe8ff, third: true },
  ];
  for (const twin of twins) {
    const skull = new Node();
    skull.position.set(twin.x, CUSHION_TOP - 0.004, -0.012);
    skull.rotation.y = twin.turn;
    skull.scale.set(...twin.scale);
    g.add(skull);
    part(skull, geo, bone);
    const ember = glowOf(twin.eyes, 1.85);
    for (const s of [-1, 1]) {
      part(skull, shapes.sphere(0.009, 8, 6), ember, [s * SKULL_EYE[0], SKULL_EYE[1], SKULL_EYE[2] - 0.01]).castShadow = false;
    }
    // Slab's battered iron and Reliquary's bronze circlet, each fitted to the brow.
    const metal = twin.third ? M.brass : M.pewter;
    const band = shapes.cylinder(0.071, 0.074, twin.third ? 0.011 : 0.022, 24, 1, true).scale(1, 1, 1.31);
    part(skull, band, metal, [0, 0.108, -0.012]);
    for (let i = -3; i <= 3; i++) {
      const a = i * 0.42;
      part(skull, shapes.icosahedron(0.004, 0), twin.third ? lit : M.brass,
        [0.073 * Math.sin(a), 0.108, 0.095 * Math.cos(a) - 0.012]);
    }
    if (twin.third) {
      part(skull, shapes.octahedron(1), M.brass, [0, 0.11, 0.084], [0, 0, 0], [0.021, 0.033, 0.008]);
      part(skull, shapes.octahedron(1), ember, [0, 0.11, 0.09], [0, 0, 0], [0.011, 0.021, 0.007]);
    }
  }
  // Space the links by arc length so the chain stays joined through the bends and clears both faces.
  const chain = new CatmullRom3([
    new Vec3(-0.19, 0.069, -0.073), new Vec3(-0.211, 0.064, 0.02), new Vec3(-0.174, 0.059, 0.093),
    new Vec3(-0.091, 0.068, 0.122), new Vec3(0, 0.071, 0.11), new Vec3(0.109, 0.068, 0.124),
    new Vec3(0.19, 0.064, 0.082), new Vec3(0.209, 0.065, 0.012), new Vec3(0.181, 0.068, -0.072),
  ]);
  const links = Math.round(chain.getLength() / STEP);
  const ring = shapes.torus(LINK, LINK * 0.3, 5, 12).scale(1, 1.5, 1);
  for (let i = 0; i <= links; i++) {
    const t = i / links, at = chain.getPointAt(t);
    const mesh = part(g, ring, i % 5 === 2 ? lit : link, [at.x, at.y, at.z]);
    mesh.quaternion.setFromUnitVectors(new Vec3(0, 1, 0), chain.getTangentAt(t));
    mesh.rotateY(i % 2 ? Math.PI / 2 : 0);
    mesh.castShadow = false;
  }
};
