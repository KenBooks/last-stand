// The key carried out of the fireplace, then used at the Sunken Door.
// The lock expects a 25 cm shaft along +x and the teeth hanging down -y.
import { Geometry, LitMaterial, Mesh, Vec2, type UnlitMaterial } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { Outline } from '../../engine/api/shapes/path.ts';
import { mergeGeometries } from '../../engine/api/geometry/index.ts';

export const KEY_GLOW = { halo: 0.06, base: 0.15, runes: 0.34 };
export const KEY_SIZE = {
  long: 0.25, ring: 0.042, shaftFrom: 0.08,
  bit: { from: 0.192, to: 0.242, thick: 0.0065, teeth: [0.04, 0.03, 0.045, 0.026, 0.037] },
} as const;

/** the shaft's turned profile (r, along the shaft from its start, m): a collar at the bow, a taper, a collar along it,
 *  one before the bit, a knob at its tip */
const SHAFT: readonly (readonly [number, number])[] = [
  [0, 0], [0.0105, 0], [0.012, 0.004], [0.012, 0.010], [0.0095, 0.013], [0.0085, 0.02],
  [0.0076, 0.064], [0.0104, 0.067], [0.0104, 0.073], [0.0074, 0.076],
  [0.007, 0.098], [0.0098, 0.1], [0.0098, 0.105], [0.0067, 0.108],
  [0.0064, 0.158], [0.0086, 0.161], [0.0076, 0.168], [0, 0.17],
];

/** The bit's outline (the xy plane): a plate under the shaft, its foot cut in steps into the teeth. */
function bitOutline(): Outline {
  const { from, to, teeth } = KEY_SIZE.bit, width = (to - from) / teeth.length;
  const outline = new Outline();
  outline.moveTo(from, 0.004);
  outline.lineTo(to, 0.004);
  for (let k = teeth.length - 1; k >= 0; k--) {
    const right = from + (k + 1) * width, left = from + k * width;
    outline.lineTo(right, -teeth[k]);
    outline.lineTo(left + width * 0.15, -teeth[k]);
  }
  outline.lineTo(from, -teeth[0] + 0.006);
  outline.lineTo(from, 0.004);
  return outline;
}

/** A bevelled, four-pointed leaf in the openwork bow, its point outwards. */
function leaf(length: number, half: number, depth: number): Geometry {
  const path = new Outline();
  path.moveTo(0, 0);
  path.lineTo(length * 0.36, -half);
  path.lineTo(length, 0);
  path.lineTo(length * 0.36, half);
  path.lineTo(0, 0);
  return shapes.extrude(path, { depth, bevelEnabled: true, bevelSize: 0.00045,
    bevelThickness: 0.0005, bevelSegments: 1, curveSegments: 1 }).translate(0, 0, -depth / 2);
}

export function keyMetal(): LitMaterial {
  return new LitMaterial({ color: 0x728197, metalness: 0.63, roughness: 0.32, emissive: 0x1e2a40 });
}

/** Four draws shared by both scenes. Keep the stone and the engraving legible
 * with the glow off, including when the firelight falls across the back. */
export function keyParts(steel: LitMaterial, runes: UnlitMaterial): Mesh[] {
  const gold = new LitMaterial({ color: 0xd9a557, metalness: 0.79, roughness: 0.29, emissive: 0x311b08 });
  const crystal = new LitMaterial({ color: 0x15799b, metalness: 0.36, roughness: 0.16, emissive: 0x09516c });
  const dark: Geometry[] = [], bright: Geometry[] = [], gems: Geometry[] = [], light: Geometry[] = [];
  const cx = KEY_SIZE.ring;
  const radial = (geo: Geometry, a: number, r: number) => geo.rotateZ(a).translate(cx + Math.cos(a) * r, Math.sin(a) * r, 0);
  const hoop = (r: number, tube: number) => shapes.torus(r, tube, 6, 40).translate(cx, 0, 0);
  dark.push(hoop(0.04, 0.005), hoop(0.017, 0.004),
    shapes.lathe(SHAFT.map(([r, u]) => new Vec2(r, u)), 16).rotateZ(-Math.PI / 2).translate(KEY_SIZE.shaftFrom, 0, 0));
  bright.push(hoop(0.0445, 0.0016), hoop(0.0354, 0.0013), hoop(0.016, 0.0026));
  // The compass rose has a hollow between each pair of points. The four
  // longer points extend through the rim, with turquoise studs between.
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    bright.push(radial(leaf(i % 2 ? 0.029 : 0.041, 0.006, 0.007), a, 0.012));
    gems.push(radial(shapes.octahedron(0.004).scale(1.32, 1, 1.6), a + Math.PI / 8, 0.04));
    for (const side of [-1, 1]) {
      light.push(radial(leaf(0.011, 0.0012, 0.0004).translate(0, 0, 0.0043 * side), a, 0.018));
      bright.push(radial(shapes.box(0.005, 0.0012, 0.0015).translate(0, 0, 0.005 * side), a + 0.18, 0.04));
    }
  }
  gems.push(shapes.icosahedron(0.016, 0).scale(1, 1, 0.85).translate(cx, 0, 0));
  for (const side of [-1, 1]) {
    light.push(shapes.octahedron(0.005).scale(0.78, 1.65, 0.4).translate(cx, 0, side * 0.0115));
    bright.push(hoop(0.015, 0.0014).translate(0, 0, side * 0.005));
  }
  // Paired gilt collars, fluting along the barrel, and a pierced-looking
  // line of inlaid stones down each tooth.
  for (const [x, r] of [[0.085, 0.012], [0.092, 0.01], [0.148, 0.01], [0.153, 0.01],
    [0.182, 0.0098], [0.187, 0.009], [0.243, 0.008]]) {
    bright.push(shapes.torus(r, 0.0016, 6, 16).rotateY(Math.PI / 2).translate(x, 0, 0));
  }
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    bright.push(shapes.box(0.056, 0.0015, 0.0014).rotateX(a).translate(0.12, Math.cos(a) * 0.00825, Math.sin(a) * 0.00825));
  }
  for (const sign of [-1, 1]) {
    bright.push(shapes.box(0.049, 0.003, 0.0012).translate(0.217, -0.01, sign * 0.0045));
    for (let i = 0; i < 9; i++) {
      bright.push(shapes.box(0.004, 0.004, 0.0012).rotateZ(Math.PI / 4).translate(0.197 + i * 0.005, -0.008, sign * 0.0046));
    }
    KEY_SIZE.bit.teeth.forEach((depth, i) => {
      const x = KEY_SIZE.bit.from + i * 0.01 + 0.0056;
      bright.push(shapes.box(0.0015, depth - 0.019, 0.001).translate(x, -depth / 2 - 0.001, sign * 0.0044));
      bright.push(shapes.box(0.007, 0.002, 0.001).translate(x, -depth + 0.001, sign * 0.0043));
      gems.push(shapes.octahedron(0.0033).scale(1, 1.28, 0.52).translate(x, -depth + 0.006, sign * 0.0045));
    });
  }
  const thick = KEY_SIZE.bit.thick;
  dark.push(shapes.extrude(bitOutline(), { depth: thick, bevelEnabled: true, bevelThickness: 0.0009,
    bevelSize: 0.0009, bevelSegments: 1, curveSegments: 1 }).translate(0, 0, -thick / 2));
  const join = (parts: Geometry[]) => mergeGeometries(parts.map(g => g.index ? g.toNonIndexed() : g));
  return [new Mesh(join(dark), steel), new Mesh(join(bright), gold), new Mesh(join(gems), crystal), new Mesh(join(light), runes)];
}
