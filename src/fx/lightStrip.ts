import { Attribute, CanvasTexture, DynamicDrawUsage, Geometry, Mesh, Vec3 } from '../engine/api/index.ts';
import { additive } from '../core/materials';
import { G } from '../state';

const side = new Vec3(), view = new Vec3(), centre = new Vec3();

/** Parallel strips sharing one draw. Each pair of vertices spans the full halo. */
export function lightStrip(name: string, count: number, strips: number, tail: boolean, map: CanvasTexture) {
  const geo = new Geometry(), mat = additive(0xffffff, tail ? 1.7 : 2.7);
  mat.map = map;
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
