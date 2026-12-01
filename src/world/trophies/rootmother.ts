// The Rootmother's trophy (data/foes/rootmother.ts, a wall trophy): her heart, taken from behind the bark doors it beat
// behind and kept, still beating, held to the shield in her own roots as fingers hold a thing. Everything of it is hers
// as a player meets her in the fight (entities/models/rootmother.ts): the heart's dark flesh lit from within through a
// dense web of amber veins, the window's own colour; a burl of her old bark it's set on, her sap faint in its cracks;
// her roots, dark and damp; her crown of pale twigs budding green; her hair of hanging moss with her seed pods caught
// in it, their seams glowing. It beats slowly, under once a second, its light swelling with each beat (the flash rule:
// never past 1.5 a second): the heart is one mesh kept out of the room's merge (`moving`), its glow its own material's
// strength, no light of its own. A tree's stump with doors on a shield read as no one's (from Kenneth: "make it more
// obviously hers"). Nothing of her own chunk is loaded for it (entities/bosses/, the fight's alone).
import { Color, DoubleSide, Geometry, LitMaterial, Material, Node, Vec2, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { bark, grunge, pbrMaterialMaps, veins } from '../../core/textures';
import { branches, leaf, organic, taperTube } from '../../entities/models/shapes';
import { mulberry } from '../../util';
import type { TrophyDef } from '../../data/houses';
import { glowOf, moving, part, type TrophyModel } from '../trophyKit';

const V = (x: number, y: number, z: number) => new Vec3(x, y, z);
/** her heart: its middle (m, from the shield's middle and out from it) and its half sizes */
const HEART = { at: V(0, -0.03, 0.17), size: V(0.095, 0.115, 0.08) };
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
    color: lift(0x4a3a2a, 0.3), roughness: 0.95, normalMap: b.normalMap, normalScale: new Vec2(1.8, 1.8),
  });
  const moss = new LitMaterial({ color: 0x3e6a22, roughness: 1, normalMap: m.normalMap });
  const mossLight = new LitMaterial({ color: 0x5a8a30, roughness: 1, normalMap: m.normalMap });
  const leafy = new LitMaterial({ color: 0x4a7a30, roughness: 0.65, side: DoubleSide });
  const husk = new LitMaterial({ color: lift(0x7a6830, 0.15), roughness: 0.7, normalMap: m.normalMap });
  const bud = glowOf(0xc8ff60, 1.1);
  // (dark flesh, the glow in its veins: a dense web of them, so it reads as a heart lit from within, her own)
  const flesh = new LitMaterial({
    color: 0x8a2a10, roughness: 0.45, emissive: def.trim, emissiveMap: veins(91, 22), emissiveIntensity: BEAT.glow[0],
  });
  const rng = mulberry(53);

  // the burl of her old bark the heart is set on, its back on the shield
  part(g, organic(shapes.icosahedron(1, 3), 0.16, 1.7, 5), wood, [0, 0.03, 0.05], [0, 0, 0], [0.17, 0.2, 0.06]);
  // her heart, and the dark of the hollow it sat in round it
  part(g, organic(shapes.sphere(1, 14, 10), 0.1, 3, 9), new LitMaterial({ color: 0x0a0605, roughness: 1 }),
    [HEART.at.x, HEART.at.y, 0.09], [0, 0, 0], [0.12, 0.14, 0.04]);
  const heart = moving(part(g, organic(shapes.icosahedron(1, 3), 0.18, 2.5, 7), flesh,
    [HEART.at.x, HEART.at.y, HEART.at.z], [0, 0, 0], [HEART.size.x, HEART.size.y, HEART.size.z]));
  heart.name = 'trophy rootmother heart';
  heart.castShadow = false;

  // her roots holding it, as fingers: out of the burl round it, over its rim and laid along its front, each a
  // finger's thickness off its skin (stood straight out from the burl, they read as pegs driven into it)
  const onHeart = (a: number, share: number, off: number): Vec3 => {
    const c = Math.cos(a), s = Math.sin(a), rim = Math.sqrt(Math.max(0, 1 - share * share));
    return V(HEART.at.x + c * share * (HEART.size.x + off), HEART.at.y + s * share * (HEART.size.y + off),
      HEART.at.z + rim * (HEART.size.z + off));
  };
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.25, c = Math.cos(a), s = Math.sin(a);
    const from = V(HEART.at.x + c * 0.16, HEART.at.y + s * 0.18, 0.07);
    const pts = [from, onHeart(a, 1.02, 0.03), onHeart(a, 0.85, 0.014), onHeart(a, 0.62, 0.01), onHeart(a + 0.15, 0.4, 0.008)];
    part(g, organic(taperTube(pts, (t) => 0.02 * (1 - t * 0.85), 14, 6), 0.003, 40, 20 + i), rootWood);
  }

  // her crown: pale twigs rising from the burl's top, budding green at their tips, a leaf or two by each
  const twigs: Geometry[] = [], tips: Vec3[] = [];
  for (const s of [-1, 1]) branches(rng, V(s * 0.07, 0.2, 0.06), V(s * 0.6, 1, 0.12), 0.2, 0.02, 2, twigs, tips, 0.5, 5);
  branches(rng, V(0, 0.22, 0.05), V(0, 1, 0.1), 0.16, 0.017, 1, twigs, tips, 0.5, 5);
  for (const geo of twigs) part(g, geo, pale);
  for (const tip of tips) {
    part(g, shapes.sphere(0.012, 8, 6), bud, [tip.x, tip.y, tip.z]).castShadow = false;
    part(g, leaf(0.06, 0.028), leafy, [tip.x, tip.y - 0.03, tip.z + 0.01], [0.4, 0, tip.x > 0 ? -0.9 : 0.9])
      .castShadow = false;
  }

  // her hair: moss hanging in strands from the burl's sides and foot, longer at its sides
  const strands: Vec3[][] = [];
  for (let i = 0; i < 18; i++) {
    const a = Math.PI * 1.05 + (i / 17) * Math.PI * 0.9, x = Math.cos(a) * 0.17, y = 0.03 + Math.sin(a) * 0.18;
    const len = 0.22 + Math.abs(Math.cos(a)) * 0.2 + rng() * 0.08, sway = (rng() - 0.5) * 0.04;
    const pts = [V(x, y, 0.05), V(x * 1.08, y - len * 0.35, 0.06), V(x * 1.1 + sway, y - len * 0.75, 0.05), V(x * 1.06 + sway, y - len, 0.045)];
    strands.push(pts);
    part(g, organic(taperTube(pts, (t) => 0.014 * (1 - t * 0.6), 10, 5), 0.004, 30, 40 + i), i % 4 === 1 ? mossLight : moss);
  }
  // (two of her seed pods caught in it, hanging on their stalks)
  for (const k of [3, 14]) {
    const end = strands[k][2].clone().lerp(strands[k][3], 0.5);
    seedPod(g, V(end.x, end.y - 0.07, end.z + 0.02), 0.07, husk, bud);
  }

  // (its beat: the heart swelling and its veins brightening, then easing, under once a second)
  return (dt, t) => {
    const beat = Math.max(0, Math.sin(t * Math.PI * 2 * BEAT.rate)) ** 3;
    const swell = 1 + BEAT.swell * beat;
    heart.scale.set(HEART.size.x * swell, HEART.size.y * swell, HEART.size.z * swell);
    heart.updateMatrix();
    flesh.emissiveIntensity = BEAT.glow[0] + (BEAT.glow[1] - BEAT.glow[0]) * beat;
  };
};
