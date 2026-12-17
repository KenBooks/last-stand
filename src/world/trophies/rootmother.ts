// The Rootmother's trophy (data/foes/rootmother.ts, a wall trophy): her heart, taken from behind the bark doors it beat
// behind and kept, still beating, held to the shield in her own roots as fingers hold a thing. Everything of it is hers
// as a player meets her in the fight (entities/models/rootmother.ts): the heart's dark flesh lit from within through a
// dense web of amber veins, the window's own colour; a burl of her old bark it's set on, her sap faint in its cracks;
// her roots, dark and damp; her crown of pale twigs budding green; her hair of hanging moss with her seed pods caught
// in it, their seams glowing. It beats slowly, under once a second, its light swelling with each beat (the flash rule:
// never past 1.5 a second): the heart is one mesh kept out of the room's merge (`moving`), its glow its own material's
// strength, no light of its own. A tree's stump with doors on a shield read as no one's (from Kenneth: "make it more
// obviously hers"). Nothing of her own chunk is loaded for it (entities/bosses/, the fight's alone).
import { Color, DoubleSide, LitMaterial, Material, type Mesh, Node, Vec2, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { bark, grunge, pbrMaterialMaps, veins } from '../../core/textures';
import { frond, leaf, organic, taperTube } from '../../entities/models/shapes';
import type { TrophyDef } from '../../data/houses';
import { glowOf, moving, part, type TrophyLife, type TrophyModel } from '../trophyKit';

const V = (x: number, y: number, z: number) => new Vec3(x, y, z);
/** her heart's mesh's name, found by its life */
const HEART_NAME = 'trophy rootmother heart';
/** her heart: its middle (m, from the shield's middle and out from it) and its half sizes */
const HEART = { at: V(0, -0.03, 0.17), size: V(0.122, 0.145, 0.097) };
/** its beat: how often (a second: under once, the flash rule's 1.5 far off), how much it swells, and its light at
 *  rest and at the beat's height (its material's strength) */
const BEAT = { rate: 0.8, swell: 0.07, glow: [0.9, 1.9] as const };
/** a seed pod's husk bottom to top ([radius, height], shares of its size), as her model has it */
const POD: [number, number][] = [[0.12, 0], [0.3, 0.12], [0.42, 0.34], [0.44, 0.52], [0.36, 0.74], [0.2, 0.92], [0.05, 1.02], [0.01, 1.05]];

/** A seed pod hung at `at` (its foot), `size` m tall: a ribbed husk in `husk`, its four seams glowing in `seam`. */
function seedPod(g: Node, at: Vec3, size: number, husk: Material, seam: Material): void {
  const profile = POD.map(([r, h]) => new Vec2(Math.max(1e-4, r * size), h * size));
  part(g, shapes.lathe(profile, 12), husk, [at.x, at.y, at.z]);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + 0.4;
    const pts = POD.slice(1, -1).map(([r, h]) => V(Math.sin(a) * r * size * 1.03, h * size, Math.cos(a) * r * size * 1.03));
    part(g, taperTube(pts, () => size * 0.035, 8, 3), seam, [at.x, at.y, at.z]).castShadow = false;
  }
}

/** The Rootmother's heart on its mount, beating. */
export const model: TrophyModel = (g: Node, def: TrophyDef) => {
  const b = pbrMaterialMaps(bark(), 1, 1.8);
  const m = pbrMaterialMaps(grunge(), 2, 1);
  // (her colours as her model has them, each lifted a little off the shield's dark oak, which took them near black in
  // the room's firelight; their colour maps left off for the same reason, their relief kept)
  const lift = (hex: number, by: number): Color => new Color(hex).lerp(new Color(0xd8c8a8), by);
  const wood = new LitMaterial({
    color: lift(def.colour, 0.12), roughness: 0.92, normalMap: b.normalMap, normalScale: new Vec2(2, 2),
    emissive: 0x8cff40, emissiveMap: veins(81, 3), emissiveIntensity: 0.08,
  });
  const pale = new LitMaterial({ color: lift(0xa08e72, 0.2), roughness: 0.88, normalMap: b.normalMap });
  const rootWood = new LitMaterial({
    color: lift(0x4a3a2a, 0.13), roughness: 0.95, normalMap: b.normalMap, normalScale: new Vec2(1.8, 1.8),
  });
  const moss = new LitMaterial({ color: 0x3e6a22, roughness: 1, normalMap: m.normalMap, side: DoubleSide });
  const mossLight = new LitMaterial({ color: 0x5a8a30, roughness: 1, normalMap: m.normalMap, side: DoubleSide });
  const leafy = new LitMaterial({ color: 0x4a7a30, roughness: 0.65, side: DoubleSide });
  const husk = new LitMaterial({ color: lift(0x7a6830, 0.15), roughness: 0.7, normalMap: m.normalMap });
  const bud = glowOf(0xc8ff60, 1.1);
  // (dark flesh, the glow in its veins: a dense web of them, so it reads as a heart lit from within, her own)
  const flesh = new LitMaterial({
    color: 0x8a2a10, roughness: 0.45, emissive: def.trim, emissiveMap: veins(91, 22), emissiveIntensity: BEAT.glow[0],
  });
  part(g, organic(shapes.icosahedron(1, 2), 0.14, 1.7, 5), wood, [0, 0, 0.055], [0, 0, 0], [0.19, 0.23, 0.068]);
  // A split seed, heavy at the shoulders and tapering to its foot.
  const seed = organic(shapes.sphere(1, 22, 16), 0.07, 2.5, 7);
  const pos = seed.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    pos.setXYZ(i, x * (1 + y * 0.34), y - Math.max(0, y) ** 3 * 0.18 * Math.exp(-18 * x * x), pos.getZ(i));
  }
  seed.computeVertexNormals();
  const heart = moving(part(g, seed, flesh, [HEART.at.x, HEART.at.y, HEART.at.z], [0, 0, 0],
    [HEART.size.x, HEART.size.y, HEART.size.z]));
  heart.name = HEART_NAME;
  heart.castShadow = false;

  // Two pale boughs bend inward over the heart. Darker roots wrap around its sides, leaving the pulse visible.
  for (const s of [-1, 1]) {
    const p = (x: number, y: number, z: number) => V(s * x, y, z);
    const bough = [p(-0.012, -0.205, 0.084), p(0.158, -0.1, 0.128), p(0.209, 0.091, 0.1),
      p(0.185, 0.254, 0.082), p(0.086, 0.36, 0.074), p(0.043, 0.441, 0.096)];
    part(g, taperTube(bough, t => 0.043 * (1 - 0.94 * t), 22, 8), pale);
    for (const [i, base] of bough.entries()) {
      if (i < 2) continue;
      const end = base.clone().add(p(0.113 - i * 0.008, 0.064, 0.022));
      part(g, taperTube([base, base.clone().add(p(0.043, 0.007, 0.01)), end], t => 0.011 * (1 - t), 6, 5), pale);
      for (let k = 0; k < 3; k++) {
        part(g, leaf(0.067, 0.031, 0.6, 0.18, 4), k === 1 ? mossLight : leafy,
          [end.x, end.y, end.z], [0.17, 0, s * (0.42 - k * 1.05)]).castShadow = false;
      }
      part(g, shapes.icosahedron(0.012, 1), bud, [end.x, end.y, end.z + 0.006]).castShadow = false;
    }
    const ribs = [
      [bough[3], p(0.116, 0.167, 0.139), p(0.032, 0.116, 0.18), p(0.01, 0.061, 0.226)],
      [bough[2], p(0.143, 0.064, 0.174), p(0.117, 0.02, 0.223), p(0.076, -0.018, 0.254)],
      [bough[1], p(0.101, -0.121, 0.199), p(0.061, -0.115, 0.24), p(0.028, -0.073, 0.269)],
      [bough[0], p(0.141, -0.183, 0.084), p(0.229, -0.033, 0.1), p(0.216, 0.157, 0.091)],
    ];
    for (const rib of ribs) part(g, taperTube(rib, t => 0.028 * (1 - 0.96 * t), 13, 7), rootWood);
    // Hanging fronds and seed lanterns. The stalks end exactly at the tips of the pods.
    for (let i = 0; i < 4; i++) {
      part(g, frond(0.21 + 0.021 * i, 6, 0.19, 30 + i), i % 2 ? moss : mossLight,
        [s * (0.04 + i * 0.049), -0.15 + i * 0.048, 0.093], [0, 0, Math.PI + s * (i - 1) * 0.14]).castShadow = false;
    }
    for (const [x, y, start] of [[0.09, -0.323, bough[0]], [0.221, -0.235, bough[2]]] as const) {
      const tip = p(x, y, 0.153);
      part(g, taperTube([start, p(x + 0.018, y + 0.12, 0.141), tip], t => 0.009 - t * 0.005, 9, 5), moss);
      seedPod(g, tip.add(V(0, -0.082, 0)), 0.08, husk, bud);
    }
  }
  for (let i = -2; i <= 2; i++) {
    part(g, leaf(0.241 - Math.abs(i) * 0.04, 0.076, 0.55, 0.17), leafy,
      [0, 0.17, 0.118], [0.2, 0, i * 0.4]).castShadow = false;
  }

  // (it beats by its life on the page: world/trophies/lives/rootmother.ts)
};

/** Her heart on the trophy `g` built, beating: swelling and its veins brightening, then easing, under once a second. */
export function heartBeat(g: Node): TrophyLife {
  const heart = g.getObjectByName(HEART_NAME) as Mesh | null;
  if (!heart) throw new Error('the Rootmother\'s trophy has no heart');
  const flesh = heart.material as LitMaterial;
  return (_dt, t) => {
    const beat = Math.max(0, Math.sin(t * Math.PI * 2 * BEAT.rate)) ** 3;
    const swell = 1 + BEAT.swell * beat;
    heart.scale.set(HEART.size.x * swell, HEART.size.y * swell, HEART.size.z * swell);
    heart.updateMatrix();
    flesh.emissiveIntensity = BEAT.glow[0] + (BEAT.glow[1] - BEAT.glow[0]) * beat;
  };
}
