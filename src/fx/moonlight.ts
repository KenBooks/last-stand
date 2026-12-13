// Moonleap's two strips of light. The bow follows the posed limbs and string, on the arms'
// layer through the eyes. The trail stays in the world where the ranger actually flew.
import { Attribute, CanvasTexture, DynamicDrawUsage, Geometry, Mesh, SRGBColorSpace, Vec3 } from '../engine/api/index.ts';
import { additive } from '../core/materials';
import { armsLayerOf } from '../entities/viewModel';
import type { Bow } from '../entities/models/bow';
import type { Player } from '../entities/player';
import { G } from '../state';

// A silver thread in a cyan edge and deep blue halo, fading along the length of the tail.
let silk: CanvasTexture | undefined;
function moonMap(): CanvasTexture {
  if (silk) return silk;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!, cross = g.createLinearGradient(0, 0, 0, c.height);
  for (const [d, color] of [[0, '#c2faff'], [0.055, '#4aeaff'], [0.14, '#009aff'],
    [0.31, '#005affaa'], [0.65, '#003eda39'], [1, '#0016aa00']] as const) {
    cross.addColorStop(0.5 - d / 2, color);
    cross.addColorStop(0.5 + d / 2, color);
  }
  g.fillStyle = cross;
  g.fillRect(0, 0, c.width, c.height);
  const fade = g.createLinearGradient(0, 0, c.width, 0);
  fade.addColorStop(0, '#fff'); fade.addColorStop(0.28, '#ffffffdb'); fade.addColorStop(1, '#fff0');
  g.globalCompositeOperation = 'destination-in';
  g.fillStyle = fade;
  g.fillRect(0, 0, c.width, c.height);
  silk = new CanvasTexture(c);
  silk.colorSpace = SRGBColorSpace;
  return silk;
}

const points = (n: number): Vec3[] => Array.from({ length: n }, () => new Vec3());
const side = new Vec3(), view = new Vec3(), centre = new Vec3();

/** Parallel strips sharing one draw. Each pair of vertices spans the full halo. */
function light(name: string, count: number, strips: number, tail: boolean) {
  const geo = new Geometry(), mat = additive(0xffffff, tail ? 1.7 : 2.7);
  mat.map = moonMap();
  const pos = new Attribute(new Float32Array(count * strips * 6), 3).setUsage(DynamicDrawUsage);
  const uv = new Attribute(new Float32Array(count * strips * 4), 2);
  const indices: number[] = [];
  for (let j = 0; j < strips; j++) for (let i = 0; i < count; i++) {
    const k = (j * count + i) * 2;
    const u = tail ? i / (count - 1) : j === 0 ? 0.02 : 0.42;
    uv.setXY(k, u, 0); uv.setXY(k + 1, u, 1);
    if (i) indices.push(k - 2, k - 1, k, k - 1, k + 1, k);
  }
  geo.setIndex(indices);
  geo.setAttribute('position', pos);
  geo.setAttribute('uv', uv);
  const mesh = new Mesh(geo, mat);
  mesh.name = name;
  mesh.frustumCulled = false;
  mesh.visible = false;
  function lay(path: Vec3[], strip: number, width: number, lift: number): void {
    for (let i = 0; i < count; i++) {
      const p = path[i], t = i / (count - 1);
      view.subVectors(G.camera.position, p).normalize();
      centre.copy(p).addScaledVector(view, lift);
      const radius = tail ? width * (1 - t) * (0.52 + Math.sin(t * Math.PI)) : width;
      side.subVectors(path[Math.min(count - 1, i + 1)], path[Math.max(0, i - 1)]).cross(view).setLength(radius);
      const k = (strip * count + i) * 2;
      pos.setXYZ(k, centre.x + side.x, centre.y + side.y, centre.z + side.z);
      pos.setXYZ(k + 1, centre.x - side.x, centre.y - side.y, centre.z - side.z);
    }
    if (strip === strips - 1) pos.needsUpdate = true;
  }
  return { mesh, mat, lay, dispose() { G.scene.remove(mesh); geo.dispose(); mat.dispose(); } };
}

export function moonlightSample(): Mesh {
  const { mesh } = light('moonleap-light', 2, 1, false);
  mesh.visible = true;
  return mesh;
}

function bowLight(bow: Bow) {
  const top = bow.limbLine(true), bottom = bow.limbLine(false);
  const grip = [new Vec3(0, -0.14, 0.022), new Vec3(), new Vec3(0.012, 0.15, 0.018)];
  const curve = [...bottom.slice().reverse(), ...points(grip.length), ...top];
  const string = points(curve.length), middle = (curve.length - 1) / 2;
  const glow = light('moonleap-bow', curve.length, 2, false);
  G.scene.add(glow.mesh);
  return {
    update(player: Player, intensity: number) {
      glow.mesh.visible = bow.group.visible && intensity > 0;
      if (!glow.mesh.visible) return;
      glow.mesh.layers.set(armsLayerOf(player.model));
      glow.mat.opacity = intensity * (player.eyes ? 0.52 : 1);
      bow.limbLine(true, 2, top); bow.limbLine(false, 2, bottom);
      const world = bow.group.matrixWorld;
      // The grip is fixed in the bow's space. Keep the originals there for the next frame.
      for (let i = 0; i < curve.length; i++) {
        const t = (i - middle) / middle;
        string[i].lerpVectors(bow.nock, t < 0 ? bow.tipL : bow.tipU, Math.abs(t)).applyMatrix4(world);
        if (i < bottom.length || i >= bottom.length + grip.length) curve[i].applyMatrix4(world);
      }
      for (let i = 0; i < grip.length; i++) curve[bottom.length + i].copy(grip[i]).applyMatrix4(world);
      glow.lay(curve, 0, player.eyes ? 0.06 : 0.15, 0.019);
      glow.lay(string, 1, player.eyes ? 0.006 : 0.032, 0.003);
    },
    dispose: glow.dispose,
  };
}

/** Keep just under a second of travel. Sample by time, so the wake has the same length on
 * a phone and a desktop. The two tapering threads peel apart as the silver centre fades. */
export function moonlight(player: Player, dir: Vec3, calm: boolean) {
  const bow = player.model.root.getObjectByName('bow')?.userData.bow as Bow | undefined;
  const halo = bow && bowLight(bow);
  const count = 36, span = calm ? 0.48 : 0.96, step = span / (count - 1);
  const history = points(count), path = points(count);
  const trail = light('moonleap-trail', count, 3, true);
  const here = new Vec3(), previous = new Vec3();
  let last = -1, sampled = 0, started = 0;
  G.scene.add(trail.mesh);
  return {
    update(elapsed: number, duration: number) {
      const power = Math.min(1, elapsed / 0.13, Math.max(0, (duration - elapsed) / 0.15));
      halo?.update(player, power);
      trail.mesh.visible = !player.eyes && power > 0;
      if (!trail.mesh.visible) { last = -1; return; }
      player.model.root.getWorldPosition(here);
      here.y += 0.46;
      if (last < 0 || here.distanceToSquared(previous) > 9) {
        for (const p of history) p.copy(here);
        started = sampled = elapsed;
      }
      while (sampled + step <= elapsed) {
        sampled += step;
        const sample = history.pop()!;
        sample.lerpVectors(previous, here, (sampled - last) / (elapsed - last));
        history.unshift(sample);
      }
      previous.copy(here);
      last = elapsed;
      const phase = (elapsed - sampled) / step, age = (elapsed - started) / span;
      trail.mat.opacity = power * (calm ? 0.5 : 0.84);
      for (let j = 0; j < 3; j++) {
        for (let i = 0; i < count; i++) {
          // Keep the ends together at takeoff until there is real travel to follow.
          const t = Math.min(i / (count - 1), age), p = path[i];
          if (i) p.lerpVectors(history[i], history[i - 1], phase);
          else p.copy(here);
          const turn = (calm ? 0 : elapsed * 3) - t * 4.8 + j * Math.PI;
          const spread = (j ? 0.33 : 0.07) * Math.sin(Math.PI * t);
          const offset = Math.cos(turn) * spread;
          p.x += dir.z * offset; p.z -= dir.x * offset;
          p.y += Math.sin(turn) * spread - 0.2 * t;
        }
        trail.lay(path, j, j ? 0.12 : 0.44, 0);
      }
    },
    dispose() { halo?.dispose(); trail.dispose(); },
  };
}
