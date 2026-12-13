// A small oil lamp. The fire and its soft outer glow are nested surfaces
// drawn together, with the lower rings fixed to the wick. No point light.
import { AdditiveBlending, DynamicDrawUsage, floats, Geometry, Mesh, Node, UnlitMaterial } from '../../engine/api/index.ts';
import type { MaterialKit } from '../../types';
import { TAU } from '../../util';
import { lathe } from './shapes';

function wickFlame() {
  const xyz: number[] = [], rgb: number[] = [], indices: number[] = [];
  const sides = 8;
  // Height above the wick and radius in mm, followed by linear RGB.
  function layer(rows: number[][]) {
    for (let j = 0; j < rows.length; j++) {
      const [y, r, red, green, blue] = rows[j];
      const base = xyz.length / 3;
      for (let i = 0; i < sides; i++) {
        const a = TAU * i / sides;
        xyz.push(r * Math.sin(a), y, r * Math.cos(a));
        rgb.push(red, green, blue);
        if (j) {
          const b = base + i, c = base + (i + 1) % sides;
          indices.push(b - sides, c - sides, b, c - sides, c, b);
        }
      }
    }
  }
  layer([[0, 2, 0.08, 0.15, 0.65], [5, 5, 1.1, 0.7, 0.4], [13, 7, 3, 2, 0.72],
    [23, 5, 3, 1.4, 0.22], [34, 2, 2, 0.62, 0.05], [42, 0.1, 0.5, 0.08, 0]]);
  layer([[0, 3, 0, 0, 0.32], [6, 9, 0.35, 0.1, 0.22], [16, 13, 1.2, 0.34, 0.018],
    [25, 11, 1, 0.25, 0.008], [33, 8, 0.88, 0.15, 0.004], [42, 5, 0.75, 0.085, 0],
    [52, 3, 0.49, 0.04, 0], [62, 0.1, 0.05, 0.003, 0]]);
  // Two falloff bands around the hot centre share the same draw.
  layer([[-4, 4, 0, 0, 0], [4, 15, 0.07, 0.013, 0], [19, 22, 0.115, 0.026, 0.002],
    [34, 18, 0.06, 0.009, 0], [50, 9, 0.02, 0.002, 0], [57, 1, 0, 0, 0]]);
  layer([[-6, 6, 0, 0, 0], [1, 23, 0.03, 0.008, 0], [18, 34, 0.058, 0.013, 0.002],
    [37, 29, 0.041, 0.007, 0], [54, 17, 0.012, 0.002, 0], [63, 3, 0, 0, 0]]);

  const geo = new Geometry();
  const positions = floats(xyz.length, 3).setUsage(DynamicDrawUsage);
  geo.setAttribute('position', positions);
  geo.setAttribute('color', floats(rgb, 3));
  geo.setIndex(indices);
  function flicker(t: number) {
    // Travelling waves reach the tip last. Each section bends as one ring.
    const phase = t * TAU / 4;
    const lift = 1 + 0.08 * Math.sin(phase * 9) + 0.055 * Math.sin(phase * 17);
    for (let j = 0; j < xyz.length; j += sides * 3) {
      const y = xyz[j + 1], h = Math.max(y, 0) / 63;
      const wave = Math.sin(phase * 6 - h * 5) + 0.45 * Math.sin(phase * 13 - h * 7);
      const x = h * 8 * wave, z = h * 5 * Math.sin(phase * 7 - h * 4);
      const width = 1 + h * (0.14 * wave + 1 - lift);
      for (let k = j; k < j + sides * 3; k += 3)
        positions.setXYZ(k / 3, (x + width * xyz[k]) / 1000, y * lift / 1000, (z + width * xyz[k + 2]) / 1000);
    }
    positions.needsUpdate = true;
  }
  flicker(0);
  geo.computeVertexNormals();
  return { geo, flicker };
}

export function lanternLight(kit: MaterialKit) {
  const root = new Node();
  const glass = kit.rim({ color: 0x365474, emissive: 0xff891e, emissiveIntensity: 0.36,
    roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.08, transparent: true,
    opacity: 0.22, depthWrite: false }, 0x9ddfff, 1.6);
  const panes = new Mesh(lathe([[0.056, -0.179], [0.048, -0.077]], 6), glass);
  panes.name = 'lantern glass';
  panes.renderOrder = 1;
  const { geo, flicker } = wickFlame();
  const fire = new Mesh(geo, new UnlitMaterial({ vertexColors: true, transparent: true,
    blending: AdditiveBlending, depthWrite: false }));
  kit.mats.push(fire.material);
  fire.name = 'lantern flame';
  fire.position.y = -0.158;
  root.add(panes, fire);
  return {
    root,
    animate(t: number) {
      if (!root.parent?.visible) return;
      flicker(t);
      glass.emissiveIntensity = 0.36 + 0.14 * Math.sin(t * TAU * 9 / 4);
    },
  };
}
