// The Colossus splits the floor. The same molten seams run through the
// upturned slabs as through his armour. One instanced draw per eruption.
import { Euler, InstancedMesh, LitMaterial, Mat4, Quat, Vec2, Vec3 } from '../engine/api/index.ts';
import { lathe } from '../engine/api/shapes/index.ts';
import { nearGlow } from '../core/materials';
import { colossusSteel } from '../entities/models/colossusShell';
import { yardAimBlocked } from '../game/yardBounds';
import { G } from '../state';
import { reducedMotion } from '../ui/kit/motion';
import { groundHeight } from '../world/ground';
import { addEffect, glowRing } from './effects';
import { burst } from './particles';

const slab = () => {
  const g = lathe([new Vec2(0, 0), new Vec2(0.42, 0), new Vec2(0.32, 0.61),
    new Vec2(0.21, 0.89), new Vec2(0, 1)], 6).toNonIndexed();
  const { position, uv } = g.attributes;
  for (let i = 0; i < position.count; i++) {
    const h = position.getY(i);
    position.setZ(i, position.getZ(i) * 0.65 + h * h * 0.16);
    position.setY(i, h + position.getX(i) * h * 0.58);
    uv.setXY(i, uv.getX(i), 0.26 + h * 0.23);
  }
  g.computeVertexNormals();
  return g;
};
let rock: ReturnType<typeof slab> | undefined;
export function eruptionMesh(count = 1) {
  const mat = nearGlow(new LitMaterial({ color: 0x362534, emissive: 0xffffff,
    emissiveMap: colossusSteel(), emissiveIntensity: 4, roughness: 0.64 }));
  const mesh = new InstancedMesh(rock ??= slab(), mat, count);
  mesh.frustumCulled = false;
  mesh.userData.shared = true;
  return mesh;
}

export function eruption(at: { x: number; y: number; z: number }, radius: number): void {
  const calm = reducedMotion();
  glowRing(at, { color: 0xff6921, intensity: calm ? 0.7 : 1.65, from: 0.45, to: radius, life: 0.52 });
  burst(at, { count: calm ? 10 : 56, color: 0xffc44b, colorEnd: 0xf73606, speed: radius * 2.5,
    up: 6, gravity: 10, size: 0.17, life: 0.82 });
  if (calm) return;
  const pieces: { pos: Vec3; rot: Quat; delay: number; height: number }[] = [];
  // Clusters of three along each fault, splitting outwards in succession.
  for (let i = 0; i < 12; i++) {
    const angle = i * Math.PI / 6 + Math.random() * 0.19;
    for (let j = 0; j < 3; j++) {
      const a = angle + Math.random() * 0.14;
      const r = radius * (0.34 + j * 0.215 + Math.random() * 0.08);
      const x = at.x + Math.sin(a) * r, z = at.z + Math.cos(a) * r;
      if (yardAimBlocked(x, z)) continue;
      const pos = new Vec3(x, groundHeight(x, z) - 0.09, z);
      const rot = new Quat().setFromEuler(new Euler(0.22 + Math.random() * 0.36, a, 0, 'YXZ'));
      pieces.push({ pos, rot, delay: 0.09 * j, height: 0.42 + Math.random() * 0.54 + j * 0.1 });
    }
  }
  if (!pieces.length) return;
  const mesh = eruptionMesh(pieces.length);
  const size = new Vec3(), matrix = new Mat4();
  let time = 0;
  const wave = addEffect({
    update(dt: number) {
      time += dt;
      for (let i = 0; i < pieces.length; i++) {
        const { pos, rot, delay, height } = pieces[i];
        const t = Math.max(0, time - delay);
        const rise = 1 - Math.max(0, 1 - t / 0.13) ** 3;
        const sink = Math.min(1, Math.max(0, (t - 0.3) / 0.44));
        const k = Math.max(0.001, rise * (1 - sink * sink));
        size.set(k * 0.82, k * height, k);
        mesh.setMatrixAt(i, matrix.compose(pos, rot, size));
      }
      mesh.instanceMatrix.needsUpdate = true;
      return time < 0.93;
    },
    dispose() { G.scene.remove(mesh); mesh.material.dispose(); mesh.dispose(); },
  });
  wave.update(0);
  G.scene.add(mesh);
}
