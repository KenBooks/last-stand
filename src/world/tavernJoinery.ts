// The Ember & Oak's cabinet work. All heights measured from the finished surface, so the
// candle sockets, the boards and the keeper's resting mugs share the same plane.
import { LitMaterial, Node, Outline } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { granite, pbrMaterialMaps } from '../core/textures';
import { part, turned } from './decorKit';
import { box, type Mats } from './rooms';

const SIDES = 96;

/** Cut the marquetry into the surface. Each strip starts on the exact boundary of
 * its neighbour, even at the tips of the diamonds. No decals competing with the wood. */
function marquetry(g: Node, M: Mats, maple: LitMaterial, inner: number, outer: number): void {
  const mid = (inner + outer) / 2;
  const half = (outer - inner) / 2;
  const lines = [
    () => inner, () => inner + 0.004,
    (i: number) => mid - (i % 2 ? half * 0.65 : 0),
    (i: number) => mid + (i % 2 ? half * 0.65 : 0),
    () => outer - 0.004, () => outer,
  ];
  [M.brass, M.timber, maple, M.timber, M.brass].forEach((mat, strip) => {
    const face = shapes.ring(inner, outer, SIDES);
    const pos = face.getAttribute('position');
    for (let k = 0; k < pos.count; k++) {
      const i = k % (SIDES + 1), a = 2 * Math.PI * i / SIDES;
      const r = lines[strip + Math.floor(k / (SIDES + 1))](i);
      pos.setXYZ(k, r * Math.cos(a), r * Math.sin(a), 0);
    }
    part(g, face.rotateX(-Math.PI / 2).rotateY(-Math.PI / 2), mat).castShadow = false;
  });
}

/** Both round tables have the chess table's rolled edge. The larger one has room
 * for a border of contrasting woods between the two brass strings. */
export function roundTop(g: Node, M: Mats, x: number, y: number, z: number, radius: number,
  top: LitMaterial, band: LitMaterial, inlaid = false): void {
  const t = new Node();
  t.position.set(x, y, z);
  g.add(t);
  const join = radius - (inlaid ? 0.078 : 0.05);
  const centre = shapes.circle(join, SIDES).rotateX(-Math.PI / 2).rotateY(-Math.PI / 2);
  part(t, centre, top).castShadow = false;
  const end = inlaid ? radius - 0.033 : join;
  if (inlaid) marquetry(t, M, top, join, end);
  const profile = [
    [0, -0.072], [radius - 0.01, -0.072], [radius - 0.003, -0.069], [radius, -0.063],
    [radius, -0.009], [radius - 0.002, -0.004], [radius - 0.006, -0.001], [radius - 0.01, 0], [end, 0],
  ] as const;
  const edge = turned(profile, SIDES);
  const uv = edge.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) {
    const [r, dy] = profile[i % profile.length];
    uv.setXY(i, (radius - r + dy) * 2, uv.getX(i) * (inlaid ? 6 : 4));
  }
  part(t, edge, band).castShadow = false;
  // Neck and foot of the central post, inside the original foot's footprint.
  for (const [base, width] of [[-0.214, 0.088], [-0.7, 0.107]]) {
    part(t, turned([[width, 0], [width + 0.025, 0.018], [width + 0.025, 0.034],
      [width, 0.06], [width, 0.078], [width + 0.044, 0.112], [width + 0.044, 0.128],
      [width - 0.01, 0.14], [0.065, 0.142]], 20),
      band, [0, base, 0]);
    part(t, turned([[width + 0.002, 0.061], [width + 0.002, 0.076]], 20), M.brass, [0, base, 0]);
  }
}

/** A framed panel and pegged aprons over the long table's original legs and stretchers. */
export function supperTable(g: Node, M: Mats, x: number, y: number, z: number, top: LitMaterial, band: LitMaterial): void {
  const t = new Node();
  t.position.set(x, y, z);
  g.add(t);
  // Butt joints, including at each corner. The thin string is set into the panel.
  box(t, 0.78, 0.012, 2.08, 0, -0.012, 0, top).castShadow = false;
  for (const sign of [-1, 1]) {
    box(t, 0.006, 0.012, 2.08, sign * 0.393, -0.012, 0, M.brass).castShadow = false;
    box(t, 0.792, 0.012, 0.006, 0, -0.012, sign * 1.043, M.brass).castShadow = false;
    box(t, 0.054, 0.012, 2.092, sign * 0.423, -0.012, 0, band).castShadow = false;
    box(t, 0.9, 0.012, 0.054, 0, -0.012, sign * 1.073, band).castShadow = false;
    box(t, 0.045, 0.082, 1.93, sign * 0.35, -0.154, 0, M.panel);
    box(t, 0.63, 0.082, 0.045, 0, -0.154, sign, M.panel);
    box(t, 0.054, 0.014, 1.93, sign * 0.35, -0.158, 0, band);
    box(t, 0.63, 0.014, 0.054, 0, -0.158, sign, band);
    for (const side of [-1, 1]) {
      const dx = side * 0.35;
      box(t, 0.102, 0.075, 0.102, dx, -0.759, sign, band);
      box(t, 0.09, 0.095, 0.09, dx, -0.167, sign, band);
      for (const dy of [-0.152, -0.103]) box(t, 0.095, 0.009, 0.095, dx, dy, sign, M.brass);
      for (const dy of [-0.12, -0.53]) {
        part(t, shapes.cylinder(0.01, 0.013, 0.014, 8), M.brass,
          [dx, dy, sign * (dy === -0.12 ? 1.045 : 1.035)], [sign * Math.PI / 2, 0, 0]);
      }
    }
  }
}

/** Carved shelf brackets, with the lip below the keeper's wiping hand. */
export function shelfTrim(g: Node, M: Mats, x: number, y: number): void {
  const brace = new Outline();
  brace.moveTo(0, 0); brace.lineTo(0.27, 0); brace.lineTo(0.27, -0.035);
  brace.quadraticCurveTo(0.085, -0.047, 0.054, -0.195); brace.lineTo(0, -0.195);
  box(g, 2.62, 0.022, 0.024, x, y - 0.026, 0.31, M.panel);
  box(g, 2.6, 0.007, 0.01, x, y - 0.039, 0.304, M.brass);
  for (const sx of [-1, 1]) {
    const dx = x + sx * 1.2;
    part(g, shapes.extrude(brace, { depth: 0.06, bevelEnabled: false, curveSegments: 5 }),
      M.panel, [dx + 0.03, y - 0.05, 0], [0, -Math.PI / 2, 0]);
    box(g, 0.036, 0.056, 0.026, dx, y - 0.057, 0.316, M.iron);
    part(g, shapes.sphere(0.01, 8, 5), M.brass, [dx, y - 0.029, 0.329]);
  }
}

/** Dressed stone jambs and a shallow, wedge-jointed lintel in front of the original
 * chimney breast. Leave the fire, poker lane and shelf's bearing surface untouched. */
export function fireside(g: Node, M: Mats, x: number, z: number): void {
  const h = new Node();
  h.position.set(x, 0, z);
  g.add(h);
  const stone = new LitMaterial({ ...pbrMaterialMaps(granite(7), 2, 0.8), color: 0xaaa292, roughnessMap: null, roughness: 0.96 });
  function block(bottom: number, top: number, y: number, high: number, back: number, front: number, offset: number, lean = 0): void {
    const face = new Outline();
    face.moveTo(-bottom / 2, 0); face.lineTo(bottom / 2, 0);
    face.lineTo(lean + top / 2, high); face.lineTo(lean - top / 2, high);
    const bevel = 0.009;
    part(h, shapes.extrude(face, { depth: front - back, bevelEnabled: true,
      bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1 }), stone, [offset, y, back]);
  }
  for (const s of [-1, 1]) {
    const dx = s * 0.8;
    block(0.44, 0.405, 0.07, 0.124, 0.741, 0.881, dx);
    for (let i = 0; i < 3; i++) block(0.376, 0.376, 0.219 + 0.225 * i, 0.201, 0.741, 0.815 + (i % 2) * 0.012, dx);
    block(0.384, 0.444, 0.894, 0.094, 0.741, 0.865, dx);
  }
  for (let i = -3; i <= 3; i++) {
    const key = i === 0;
    block(0.245, 0.256, key ? 0.969 : 1.014, key ? 0.363 : 0.318, 0.628, key ? 0.881 : 0.817, i * 0.27, i * 0.011);
  }
  // An ember set into the keystone, repeated on a smaller scale along the mantel.
  part(h, shapes.box(0.133, 0.133, 0.014), M.iron, [0, 1.16, 0.895], [0, 0, Math.PI / 4]);
  part(h, shapes.box(0.099, 0.099, 0.016), M.brass, [0, 1.16, 0.906], [0, 0, Math.PI / 4]);
  part(h, shapes.sphere(0.038, 10, 6), M.panel, [0, 1.16, 0.912]).scale.z = 0.48;
  box(h, 2.32, 0.025, 0.033, 0, 1.409, 0.982, M.oak);
  box(h, 2.28, 0.009, 0.018, 0, 1.368, 0.977, M.brass);
  for (let i = -4; i <= 4; i++) {
    part(h, shapes.box(0.029, 0.029, 0.012), M.brass, [i * 0.266, 1.392, 0.975], [0, 0, Math.PI / 4]);
  }
}

/** Unattended cups stay distinct from the hero's drink. A rolled rim, a dark hollow
 * and two hoops instead of a solid plug, all merged into the room's static meshes. */
export function houseCup(g: Node, M: Mats, x: number, y: number, z: number, metal: boolean): void {
  const hoop = metal ? M.brass : M.pewter;
  part(g, turned([[0.048, 0], [0.044, 0.126], [0.043, 0.13], [0.039, 0.13], [0.038, 0.125],
    [0.04, 0.025], [0, 0.025]], 16), metal ? M.pewter : M.oak, [x, y, z]).castShadow = false;
  for (const [r, dy] of [[0.048, 0.01], [0.045, 0.11]]) {
    part(g, turned([[r - 0.002, 0], [r + 0.002, 0.002], [r + 0.002, 0.011], [r - 0.002, 0.013]], 16),
      hoop, [x, y + dy, z]).castShadow = false;
  }
  part(g, shapes.torus(0.036, 0.008, 6, 12, Math.PI), hoop,
    [x + 0.043, y + 0.066, z], [0, 0, -Math.PI / 2]).castShadow = false;
}
