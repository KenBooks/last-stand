// A miniature of the skill suspended above the receiving palm. Each feather or
// filament is a folded ribbon, bright along the ridge and tapering at both ends.
import { Color, floats, Geometry, Mesh, Vec3 } from '../engine/api';
import * as shapes from '../engine/api/shapes/index.ts';
import { coldGlow, haloPicture } from '../world/trials/stairWake';

function strands(skill: string, color: number): Geometry {
  const pos: number[] = [], rgb: number[] = [];
  const hot = new Color(0xfff2cd), rim = new Color(color);
  function stroke(steps: number, width: number, light: number, path: (t: number) => Vec3): void {
    const edge = (i: number, side: number): void => {
      const t = i / steps, p = path(t);
      const tangent = path(t + 0.001).sub(path(t - 0.001));
      const across = new Vec3(-tangent.y, tangent.x, 0).normalize();
      const w = width * Math.sin(Math.PI * t) ** 0.75;
      p.addScaledVector(across, w * side);
      if (!side) p.z += w * 0.68;
      pos.push(p.x, p.y, p.z);
      const tint = rim.clone().lerp(hot, side ? 0 : light);
      const energy = (side ? 0.22 : 2.1) * (0.45 + 0.55 * Math.sin(Math.PI * t));
      rgb.push(tint.r * energy, tint.g * energy, tint.b * energy);
    };
    for (let i = 0; i < steps; i++) for (const s of [-1, 1]) {
      edge(i, 0); edge(i + 1, 0); edge(i, s);
      edge(i, s); edge(i + 1, 0); edge(i + 1, s);
    }
  }
  if (skill === 'crimsonFlight') {
    // Swept pinions frame a narrow point. The secondaries curl in toward the palm.
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        stroke(12, 0.013 - i * 0.001, 0.23, t => new Vec3(
          s * (0.014 + t * (0.143 - i * 0.018)), 0.02 - i * 0.026 + t * (0.11 - i * 0.022) - 0.024 * Math.sin(t * Math.PI),
          0.025 * Math.sin(t * Math.PI) - 0.055 * t + 0.005 * i));
      }
      stroke(10, 0.009, 0.8, t => new Vec3(s * 0.046 * t, 0.146 - t * 0.105, 0.018));
    }
    stroke(12, 0.012, 1, t => new Vec3(0, -0.116 + t * 0.27, 0.021));
  } else if (skill === 'colossusForm') {
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
      stroke(12, 0.018, 0.45, t => new Vec3(s * (0.006 + (0.135 - i * 0.025) * t),
        0.14 - i * 0.077 - 0.083 * t + 0.02 * Math.sin(Math.PI * t), 0.04 * (1 - t)));
    }
    stroke(10, 0.021, 0.9, t => new Vec3(0, -0.15 + t * 0.29, 0.04));
  } else {
    for (let i = 0; i < 3; i++) stroke(30, 0.012, 0.3, t => {
      const a = i * Math.PI * 2 / 3 + 3.7 * t, r = 0.028 + t * 0.14;
      return new Vec3(r * Math.cos(a), r * Math.sin(a), 0.045 * Math.sin(2 * a));
    });
  }
  // Two incomplete streams of magic curling around the sigil in depth.
  for (const s of [-1, 1]) stroke(28, 0.004, 0.15, t => {
    const a = 3.9 * t - 0.6;
    return new Vec3(s * 0.192 * Math.cos(a), s * 0.125 * Math.sin(a) + s * 0.077 * Math.cos(a), s * 0.12 * Math.sin(a));
  });
  const geo = new Geometry();
  geo.setAttribute('position', floats(new Float32Array(pos), 3));
  geo.setAttribute('color', floats(new Float32Array(rgb), 3));
  return geo;
}

export function skillGift(skill: string, color: number) {
  const halo = haloPicture(), haze = coldGlow(halo, color);
  const root = new Mesh(shapes.plane(0.83, 0.83), haze);
  const fire = coldGlow(undefined, 0xffffff);
  fire.vertexColors = true;
  const mark = new Mesh(strands(skill, color), fire);
  const light = coldGlow(halo, 0xffe8c5);
  const star = new Mesh(shapes.plane(0.105, 0.105), light);
  star.position.z = 0.045;
  root.add(mark, star);
  root.userData.noBake = root.userData.noMerge = true;
  root.visible = false;
  return {
    root,
    update(t: number, show: number, still: boolean) {
      const phase = still ? 0 : t - 4.62;
      const catchLight = Math.exp(-((t - 4.65) ** 2) / 0.072);
      haze.opacity = (0.45 + 0.25 * catchLight) * show;
      light.opacity = (1.4 + 1.6 * catchLight) * show;
      star.scale.setScalar(1 + 0.13 * Math.sin(phase * 7) + catchLight * 0.65);
      fire.opacity = show;
      mark.rotation.set(0.22 * Math.sin(phase * 1.6), 0.58 * Math.sin(phase * 2.2),
        skill === 'hollowStar' ? phase * 1.6 : 0.2 * Math.sin(phase * 2.4));
      root.scale.setScalar(1.24 * show);
    },
    dispose() {
      for (const mesh of [root, mark, star]) mesh.geometry.dispose();
      haze.map?.dispose();
      for (const mat of [haze, fire, light]) mat.dispose();
    },
  };
}
