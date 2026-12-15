// A miniature of the skill suspended above the receiving palm. Each feather or
// filament is a folded ribbon, bright along the ridge and tapering at both ends.
import { Color, floats, Geometry, Mesh, Node, Vec3 } from '../engine/api';
import * as shapes from '../engine/api/shapes/index.ts';
import { canvasOf, ctx2d, textureFromCanvas } from '../core/textures';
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

/** A white four-point glint feathered into the colour of the gift. */
function glintPicture(color: number) {
  const canvas = canvasOf(128), ctx = ctx2d(canvas);
  const wash = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  const tint = '#' + color.toString(16).padStart(6, '0');
  wash.addColorStop(0, '#fff9dc');
  wash.addColorStop(0.13, tint);
  wash.addColorStop(0.38, tint + '55');
  wash.addColorStop(1, tint + '00');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, 128, 128);
  ctx.translate(64, 64);
  ctx.fillStyle = '#fff7dc';
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(-10, 0);
    ctx.quadraticCurveTo(-2, -5, 0, i % 2 ? -41 : -62);
    ctx.quadraticCurveTo(2, -5, 10, 0);
    ctx.fill();
    ctx.rotate(Math.PI / 2);
  }
  return textureFromCanvas(canvas);
}

/** A glint on the closing fist, then a few sparks rising past the shoulders.
 * Each has its own phase so the last lights go out one at a time. */
function afterglow(color: number) {
  const group = new Node();
  const map = glintPicture(color), light = coldGlow(map, 0xffffff);
  light.opacity = 1;
  light.color.multiplyScalar(3.5);
  const plane = shapes.plane(1, 1);
  const sparks = Array.from({ length: 21 }, (_, i) => {
    const mesh = new Mesh(plane, light);
    mesh.userData.noBake = mesh.userData.noMerge = true;
    mesh.visible = false;
    group.add(mesh);
    return mesh;
  });
  return {
    group,
    update(t: number, hand: Vec3, eye: Vec3, still: boolean) {
      group.visible = !still && t >= 5.69 && t < 10.08;
      if (!group.visible) return;
      sparks.forEach((spark, i) => {
        const opening = i < 9;
        const start = opening ? 5.69 + i * 0.065 : 6.55 + (i - 9) * 0.205;
        const u = (t - start) / (i === 0 ? 0.59 : opening ? 1.03 : 1.24);
        spark.visible = u > 0 && u < 1;
        if (!spark.visible) return;
        const a = i * 2.4 + u * 0.78;
        const r = opening ? 0.14 + u * 0.54 : 0.55 + 0.23 * Math.sin(i * 1.7);
        if (!i) {
          spark.position.copy(hand).sub(group.position);
          spark.position.z += 0.09;
        } else {
          const y = opening ? 1.2 + 0.14 * Math.cos(i * 4) : 0.62 + 0.53 * Math.sin(i * 1.5);
          spark.position.set(r * Math.cos(a), y + u * (opening ? 0.55 : 1.36), 0.24 + 0.6 * r * Math.sin(a));
        }
        const scale = i === 0 ? 0.31 : (opening ? 0.105 : 0.145) * (1 + 0.28 * Math.sin(i * 7));
        spark.scale.setScalar(scale * Math.sin(Math.PI * u) ** 1.4);
        spark.lookAt(eye);
      });
    },
    dispose() { plane.dispose(); light.dispose(); map.dispose(); },
  };
}

export function skillGift(skill: string, color: number) {
  const sparks = afterglow(color);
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
    root, sparks,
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
      sparks.dispose();
      for (const mesh of [root, mark, star]) mesh.geometry.dispose();
      haze.map?.dispose();
      for (const mat of [haze, fire, light]) mat.dispose();
    },
  };
}
