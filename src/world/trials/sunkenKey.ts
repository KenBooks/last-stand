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

/** A slotted comb with a peaked arch cut between neighbouring teeth. */
function bitOutline(): Outline {
  const { from, to, teeth } = KEY_SIZE.bit, width = (to - from) / teeth.length;
  const outline = new Outline();
  outline.moveTo(from, 0.004);
  outline.lineTo(to, 0.004);
  for (let k = teeth.length - 1; k >= 0; k--) {
    const x = from + (k + 0.5) * width, y = -teeth[k];
    outline.lineTo(x + 0.003, y + 0.002);
    outline.lineTo(x, y);
    outline.lineTo(x - 0.003, y + 0.002);
    if (k > 0) {
      outline.lineTo(x - 0.003, -0.019);
      outline.lineTo(x - width / 2, -0.016);
      outline.lineTo(x - width + 0.003, -0.019);
    }
  }
  outline.lineTo(from, 0.004);
  return outline;
}

/** Paired scrolls brace the neck. Leave daylight through the curls. */
function scroll(): Geometry {
  const path = new Outline();
  path.moveTo(0.079, 0.011);
  path.quadraticCurveTo(0.089, 0.026, 0.099, 0.022);
  path.quadraticCurveTo(0.105, 0.019, 0.099, 0.015);
  path.quadraticCurveTo(0.096, 0.014, 0.095, 0.018);
  path.quadraticCurveTo(0.092, 0.021, 0.085, 0.014);
  path.quadraticCurveTo(0.103, 0.013, 0.115, 0.007);
  path.lineTo(0.079, 0.006);
  path.lineTo(0.079, 0.011);
  return shapes.extrude(path, { depth: 0.005, bevelEnabled: true, bevelSize: 0.0007,
    bevelThickness: 0.001, bevelSegments: 1, curveSegments: 5 }).translate(0, 0, -0.0025);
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
  const gold = new LitMaterial({ color: 0xd9a557, metalness: 0.79, roughness: 0.34, emissive: 0x311b08 });
  const crystal = new LitMaterial({ color: 0x128cba, metalness: 0.36, roughness: 0.28, emissive: 0x073d59 });
  const dark: Geometry[] = [], bright: Geometry[] = [], gems: Geometry[] = [], light: Geometry[] = [];
  const cx = KEY_SIZE.ring;
  const radial = (geo: Geometry, a: number, r: number) => geo.rotateZ(a).translate(cx + Math.cos(a) * r, Math.sin(a) * r, 0);
  const hoop = (r: number, tube: number) => shapes.torus(r, tube, 6, 40).translate(cx, 0, 0);
  dark.push(hoop(0.04, 0.005), hoop(0.017, 0.004),
    shapes.lathe(SHAFT.map(([r, u]) => new Vec2(r, u)), 16).rotateZ(-Math.PI / 2).translate(KEY_SIZE.shaftFrom, 0, 0));
  bright.push(hoop(0.0445, 0.0016), hoop(0.0354, 0.0013), hoop(0.016, 0.0026));
  // The stone is cut on both faces as the key turns over in the hero's hand.
  const jewel = shapes.lathe([new Vec2(0, -0.013), new Vec2(0.008, -0.012),
    new Vec2(0.015, -0.006), new Vec2(0.016, 0), new Vec2(0.015, 0.006),
    new Vec2(0.008, 0.012), new Vec2(0, 0.013)], 8).toNonIndexed();
  jewel.computeVertexNormals();
  gems.push(jewel.rotateX(Math.PI / 2).translate(cx, 0, 0));
  // The compass rose has a hollow between each pair of points. The four
  // longer points extend through the rim, with turquoise studs between.
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4, between = a + Math.PI / 8;
    const length = i % 2 ? 0.029 : 0.041;
    bright.push(radial(leaf(length, 0.0065, 0.007), a, 0.012));
    bright.push(radial(leaf(0.016, 0.005, 0.01), between, 0.033));
    gems.push(radial(shapes.octahedron(0.004).scale(1.32, 1, 2.2), between, 0.04));
    for (const side of [-1, 1]) {
      dark.push(radial(leaf(length * 0.68, 0.0037, 0.0016).translate(0, 0, 0.0048 * side), a, 0.017));
      bright.push(radial(shapes.octahedron(0.003).scale(1.35, 0.85, 1).translate(0, 0, 0.007 * side), a, 0.016));
      light.push(radial(leaf(0.01, 0.001, 0.0004).translate(0, 0, 0.0063 * side), a, 0.022));
      for (const offset of [-0.19, 0.19]) {
        bright.push(radial(shapes.octahedron(0.0022).translate(0, 0, 0.0048 * side), a + offset, 0.04));
      }
    }
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      light.push(radial(leaf(0.009, 0.0017, 0.0005).translate(0, 0, 0.0132 * side), i * Math.PI / 2, 0));
    }
    bright.push(hoop(0.015, 0.0014).translate(0, 0, side * 0.005));
  }
  bright.push(scroll(), scroll().rotateX(Math.PI));
  // The enamel panels sit between the raised collars on the barrel.
  for (const [x, r] of [[0.085, 0.012], [0.092, 0.01], [0.148, 0.01], [0.153, 0.01],
    [0.182, 0.0098], [0.187, 0.009], [0.243, 0.008]]) {
    bright.push(shapes.torus(r, 0.0016, 6, 16).rotateY(Math.PI / 2).translate(x, 0, 0));
  }
  for (let i = 0; i < 4; i++) {
    const a = (i + 0.5) * Math.PI / 2;
    bright.push(shapes.box(0.056, 0.0015, 0.0014).rotateX(a).translate(0.12, Math.cos(a) * 0.00825, Math.sin(a) * 0.00825));
  }
  for (const sign of [-1, 1]) {
    for (const [x, length, z] of [[0.12, 0.025, 0.008], [0.167, 0.013, 0.007]]) {
      bright.push(shapes.octahedron(1).scale(length, 0.0055, 0.003).translate(x, 0, sign * z));
      gems.push(shapes.octahedron(1).scale(length * 0.66, 0.0036, 0.0024).translate(x, 0, sign * (z + 0.0016)));
    }
    bright.push(shapes.box(0.049, 0.002, 0.0012).translate(0.217, -0.008, sign * 0.0045));
    KEY_SIZE.bit.teeth.forEach((depth, i) => {
      const x = KEY_SIZE.bit.from + i * 0.01 + 0.005;
      bright.push(leaf(depth - 0.009, 0.0027, 0.0014).rotateZ(-Math.PI / 2).translate(x, -0.007, sign * 0.0046));
      gems.push(shapes.octahedron(0.003).scale(0.85, 1.42, 0.65).translate(x, -0.013, sign * 0.0058));
    });
  }
  const thick = KEY_SIZE.bit.thick;
  dark.push(shapes.extrude(bitOutline(), { depth: thick, bevelEnabled: true, bevelThickness: 0.0009,
    bevelSize: 0.0009, bevelSegments: 1, curveSegments: 1 }).translate(0, 0, -thick / 2));
  const join = (parts: Geometry[]) => mergeGeometries(parts.map(g => g.index ? g.toNonIndexed() : g));
  return [new Mesh(join(dark), steel), new Mesh(join(bright), gold), new Mesh(join(gems), crystal), new Mesh(join(light), runes)];
}
