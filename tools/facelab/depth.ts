// Face harness: the face's depth picture (ours-depth.png), white near, over a range just round the head: where the
// jaw stands in front of the neck the depth jumps, which is the jaw's outline as a photo shows it (analysis/compare).
// Rasterised here on the CPU, triangle by triangle into a depth buffer, as three's MeshDepthMaterial wrote it into a
// render target of bytes (`1 - gl_FragCoord.z`, the window depth 0 to 1, at pixel centres, no samples between; the
// same depth whether a projection's clip space runs -1 or 0 to 1, as either maps to it): the engine has no depth
// material, and grades every pixel it draws, a flat colour too, so a depth drawn by it would come back through its
// tone curve and grain. Run in the page by facelab.mjs (studio.ts).
import { Mesh, PerspectiveCamera, Vec3 } from '../../src/engine/api/index.ts';

/** A triangle's three corners on the picture: x and y in pixels from its top left, z the depth's 0 to 1 there. */
type Corners = [number, number, number][];

/** Where `local` (a vertex of `mesh`) lands on a picture of `width` by `height` through `camera`, its depth from 0
 *  (the near plane) to 1 (the far plane); null where it's behind the camera. */
function onPicture(local: Vec3, mesh: Mesh, camera: PerspectiveCamera, width: number, height: number):
  [number, number, number] | null {
  const inView = local.applyMatrix4(mesh.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
  if (inView.z >= 0) return null;
  const clip = inView.applyMatrix4(camera.projectionMatrix);
  const x = (clip.x + 1) / 2 * width;
  const y = (1 - clip.y) / 2 * height;
  // (the engine's projections are WebGPU's, its clip depth already 0 to 1: three's WebGL one ran -1 to 1)
  return [x, y, clip.z];
}

/** Twice the signed area of the triangle (a, b, c) on the picture. */
const edge = (a: number[], b: number[], cx: number, cy: number) =>
  (b[0] - a[0]) * (cy - a[1]) - (b[1] - a[1]) * (cx - a[0]);

/** `corners` drawn into `depths` (a picture's depth a pixel, 1 where nothing is, rows from the top), the nearest
 *  kept: each pixel whose centre the triangle covers, its depth the corners' blended by where it lies (a depth over
 *  the picture is flat across a triangle), nothing outside the near and far planes. */
function drawTriangle(corners: Corners, depths: Float32Array, width: number, height: number): void {
  const [a, b, c] = corners;
  const area = edge(a, b, c[0], c[1]);
  if (area === 0) return;
  const left = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0])));
  const right = Math.min(width - 1, Math.ceil(Math.max(a[0], b[0], c[0])));
  const top = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1])));
  const bottom = Math.min(height - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
  for (let y = top; y <= bottom; y++) {
    const cy = y + 0.5;
    for (let x = left; x <= right; x++) {
      const cx = x + 0.5;
      // (each corner's share of the pixel's centre, all three of one sign inside: either winding, as DoubleSide)
      const shareA = edge(b, c, cx, cy) / area;
      const shareB = edge(c, a, cx, cy) / area;
      const shareC = 1 - shareA - shareB;
      if (shareA < 0 || shareB < 0 || shareC < 0) continue;
      const depth = shareA * a[2] + shareB * b[2] + shareC * c[2];
      if (depth < 0 || depth > 1) continue;
      const at = y * width + x;
      if (depth < depths[at]) depths[at] = depth;
    }
  }
}

/** Each triangle of `mesh` as its corners on the picture, those with a corner behind the camera left out. */
function trianglesOf(mesh: Mesh, camera: PerspectiveCamera, width: number, height: number): Corners[] {
  const geometry = mesh.geometry;
  const position = geometry.attributes.position;
  const index = geometry.index;
  const count = index ? index.count : position.count;
  const vertex = new Vec3();
  const placed: ([number, number, number] | null)[] = [];
  for (let k = 0; k < position.count; k++) {
    vertex.set(position.getX(k), position.getY(k), position.getZ(k));
    placed.push(onPicture(vertex, mesh, camera, width, height));
  }
  const triangles: Corners[] = [];
  for (let k = 0; k + 2 < count; k += 3) {
    const ids = index ? [index.getX(k), index.getX(k + 1), index.getX(k + 2)] : [k, k + 1, k + 2];
    const corners = ids.map((id) => placed[id]);
    if (corners.every((corner) => corner)) triangles.push(corners as Corners);
  }
  return triangles;
}

/**
 * `meshes` (rigid ones: their geometry placed by their world matrix) through `camera` as a picture of `width` by
 * `height`: each pixel `1 - depth` as a grey byte, as MeshDepthMaterial drew it into a render target (white near
 * the near plane, black at the far one and where nothing is), opaque, rows from the top.
 */
export function depthPicture(meshes: Mesh[], camera: PerspectiveCamera, width: number, height: number): ImageData {
  camera.updateMatrixWorld();
  const depths = new Float32Array(width * height).fill(1);
  for (const mesh of meshes) {
    for (const triangle of trianglesOf(mesh, camera, width, height)) drawTriangle(triangle, depths, width, height);
  }
  const image = new ImageData(width, height);
  for (let at = 0; at < depths.length; at++) {
    const grey = Math.round((1 - depths[at]) * 255);
    image.data[at * 4] = grey;
    image.data[at * 4 + 1] = grey;
    image.data[at * 4 + 2] = grey;
    image.data[at * 4 + 3] = 255;
  }
  return image;
}
