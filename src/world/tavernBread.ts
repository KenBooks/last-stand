// A split-crust cob. The ridges and the cut faces share vertices with the browned
// skin. A little flour catches on the high edges of the cuts.
import { Color, floats, LitMaterial, type Node, Vec3 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { mulberry } from '../util';
import { part } from './decorKit';

export function bread(tray: Node): void {
  const rng = mulberry(177);
  const loaf = shapes.sphere(1, 64, 36);
  const pos = loaf.getAttribute('position');
  const tint = floats(pos.count * 3, 3);
  const brown = new Color(0x632409), toast = new Color(0xc5641b), crumb = new Color(0xffcc76);
  const flour = new Color(0xffedc0);
  const shade = new Color();
  // The polar axis runs along the loaf. Keep the rings broad past its shoulders.
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i), v = pos.getZ(i), w = pos.getY(i);
    const bulge = 1 + 0.22 * w * w;
    const x = u * bulge, z = -w;
    const grain = Math.sin(23 * u + 12 * w) * Math.cos(36 * w - 13 * v);
    const p = 0.02 * grain + 0.017 * Math.sin(7 * u - 9 * w);
    const crown = Math.max(0, Math.min(1, v * 2));
    const line = z - 0.23 * x + 0.08 * x * x + p * 0.45;
    const across = Math.min(Math.abs(Math.abs(line) - 0.53), Math.abs(Math.abs(line) - 0.18));
    const groove = Math.max(0, 1 - across * 8 - x * x * 1.7) * crown;
    const ridge = Math.exp(-(((across - 0.115) * 21) ** 2)) * crown * (1 - x * x);
    const y = Math.max(0, 0.35 + v * 0.63 + p - 0.155 * groove + 0.044 * ridge);
    pos.setXYZ(i, x * 0.068 * (1 + p), y * 0.092, z * 0.116);
    shade.copy(brown).lerp(toast, Math.min(1, 0.17 + 0.47 * crown + grain * 0.17 + rng() * 0.19));
    shade.lerp(crumb, Math.min(1, groove * 2.7)).lerp(flour, ridge * (0.22 + 0.41 * rng()));
    tint.setXYZ(i, shade.r, shade.g, shade.b);
  }
  loaf.setAttribute('color', tint);
  loaf.computeVertexNormals();
  const crust = new LitMaterial({ vertexColors: true, roughness: 0.96 });
  part(tray, loaf, crust, [-0.057, 0.011, 0]);
  // Oat flakes follow the normal of the risen crust. Keep them out of the splits.
  const oats = new LitMaterial({ color: 0xf2c17b, roughness: 0.93 });
  const normals = loaf.getAttribute('normal');
  for (let i = 0; i < pos.count; i++) {
    if (pos.getY(i) < 0.054 || tint.getZ(i) > 0.1 || rng() > 0.067) continue;
    const flake = part(tray, shapes.sphere(1, 6, 4), oats,
      [pos.getX(i) - 0.057, pos.getY(i) + 0.011, pos.getZ(i)]);
    const normal = new Vec3(normals.getX(i), normals.getY(i), normals.getZ(i)).normalize();
    flake.quaternion.setFromUnitVectors(new Vec3(0, 1, 0), normal);
    flake.rotateY(rng() * Math.PI);
    flake.scale.set(0.0014, 0.00067, 0.0032);
    flake.castShadow = false;
  }
}
