// The off-hand Orb. Clear glass over a cut stone and a moving star field.
// All distances in the two interior meshes are in mm, measured from the
// centre. The shell is 66 mm in radius and never turns with the contents.
import { AdditiveBlending, DoubleSide, floats, Geometry, Mesh, Node, UnlitMaterial, Vec3 } from '../../engine/api/index.ts';
import { sphere } from '../../engine/api/shapes/index.ts';
import type { MaterialKit } from '../../types';
import { TAU } from '../../util';

function colored(points: number[], colors: number[], indices: number[]) {
  const g = new Geometry();
  g.setAttribute('position', floats(points, 3));
  g.setAttribute('color', floats(colors, 3));
  g.setIndex(indices);
  return g;
}

function jewel() {
  const xyz: number[] = [], rgb: number[] = [], triangles: number[] = [];
  const n = 6;
  for (const [r, y, twist, light] of [[0, -25, 0, 0.55], [14, -7, 0, 0.42],
    [16, 5, 0.27, 1], [10, 13, 0.47, 0.72], [0, 30, 0, 1.8]]) {
    for (let i = 0; i < (r ? n : 1); i++) {
      const a = i * TAU / n + twist;
      xyz.push(r * Math.sin(a), y, r * Math.cos(a));
      const k = light * (i % 2 ? 0.48 : 1);
      rgb.push(k * k * 0.3, k * k, k * 1.8);
    }
  }
  for (let i = 0; i < n; i++) {
    const a = 1 + i, b = 1 + (i + 1) % n;
    triangles.push(0, b, a, a + 2 * n, b + 2 * n, 1 + 3 * n);
    for (const j of [0, n]) triangles.push(a + j, b + j, a + j + n, b + j, b + j + n, a + j + n);
  }
  // Split the edges so adjacent facets catch different amounts of light.
  const stone = colored(xyz, rgb, triangles).toNonIndexed();
  stone.computeVertexNormals();
  const colors = stone.getAttribute('color');
  const values = [1.4, 0.38, 0.86, 0.52, 1.12];
  for (let i = 0; i < colors.count; i++) {
    const k = values[Math.floor(i / 3) % values.length];
    colors.setXYZ(i, colors.getX(i) * k, colors.getY(i) * k, colors.getZ(i) * k);
  }
  return stone;
}

// Two inclined orbits. A bright bead leads each tapered wake. All sparks
// and wakes share one additive draw, depth tested against the stone.
function sky() {
  const xyz: number[] = [], rgb: number[] = [], triangles: number[] = [];
  function spark(x: number, y: number, z: number, r: number) {
    const a = xyz.length / 3;
    xyz.push(x, y + r * 1.6, z, x, y - r * 1.6, z, x + r, y, z, x, y, z + r, x - r, y, z, x, y, z - r);
    rgb.push(0.48, 0.8, 1.3, 0.4, 0.6, 1.1);
    for (let j = 0; j < 4; j++) {
      const b = a + 2 + j, c = a + 2 + (j + 1) % 4;
      rgb.push(1.3, 1.9, 2);
      triangles.push(a, c, b, a + 1, b, c);
    }
  }
  for (const dir of [-1, 1]) {
    const offset = xyz.length / 3;
    const tilt = dir === 1 ? 0.56 : -0.81;
    const point = new Vec3();
    for (let i = 0; i <= 24; i++) {
      const t = i / 24, a = t * 4.7 + dir * 1.65;
      const radius = dir === 1 ? 48 : 36;
      point.set(radius * Math.cos(a), radius * Math.sin(a) * Math.sin(tilt), radius * Math.sin(a) * Math.cos(tilt));
      const w = 1.1 + 5 * Math.sin(t * Math.PI);
      for (const edge of [-1, 0, 1]) {
        xyz.push(point.x, point.y + edge * w * Math.cos(tilt), point.z - edge * w * Math.sin(tilt));
        const k = edge ? 0 : t * 0.95;
        if (dir === 1) rgb.push(k * 0.1, k, k * 1.6);
        else rgb.push(k * 0.68, k * 0.33, k * 1.65);
      }
      if (i) for (let j = 0; j < 2; j++) {
        const a = offset + (i - 1) * 3 + j;
        triangles.push(a, a + 1, a + 3, a + 3, a + 1, a + 4);
      }
    }
    spark(point.x, point.y, point.z, 3.6);
  }
  // Scatter the small stars at different depths, clear of the swept core.
  for (let i = 0; i < 21; i++) {
    const a = i * 2.4, y = (i - 10) / 11, r = 38 + (i * 13) % 21;
    const d = r * Math.sqrt(1 - y * y);
    spark(d * Math.sin(a), r * y, d * Math.cos(a), i % 5 ? 0.94 : 1.75);
  }
  const field = colored(xyz, rgb, triangles);
  field.computeVertexNormals();
  return field;
}

export function crystalOrb(kit: MaterialKit) {
  const root = new Node();
  const glass = kit.rim({ color: 0x081332, emissive: 0x11316d, emissiveIntensity: 0.48,
    roughness: 0.09, clearcoat: 0.9, clearcoatRoughness: 0.14, transparent: true,
    opacity: 0.38, depthWrite: false }, 0x88e8ff, 2.5);
  const shell = new Mesh(sphere(0.066, 20, 14), glass);
  shell.name = 'orb glass';
  shell.renderOrder = 1;
  const gem = new Mesh(jewel(), kit.phys({ color: 0x95faff, emissive: 0x1d63ef,
    emissiveIntensity: 0.45, vertexColors: true, flatShading: true, roughness: 0.24 }));
  gem.name = 'orb core';
  const stars = new Mesh(sky(), new UnlitMaterial({ vertexColors: true, side: DoubleSide,
    transparent: true, blending: AdditiveBlending, depthWrite: false }));
  kit.mats.push(stars.material);
  stars.name = 'orb sky';
  gem.scale.setScalar(0.001);
  stars.scale.setScalar(0.001);
  root.add(shell, gem, stars);
  return {
    root,
    turn(t: number) {
      if (!root.parent?.visible) return;
      const phase = t * TAU / 4;
      stars.rotation.set(0.16 * Math.sin(phase), phase, 0.12 * Math.cos(phase));
      gem.rotation.set(0.09, -phase, 0.16 * Math.cos(phase));
      gem.position.y = 0.003 + 0.003 * Math.sin(phase * 2);
    },
  };
}
