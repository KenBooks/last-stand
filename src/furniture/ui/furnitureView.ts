// Still and revolving portraits share an elevation and a fixed pivot. The desks
// and drawers are built against the east wall, with their fronts facing west.
import { furnishing, type FurnitureId } from '../data/furniture';
import { isDesign } from '../data/joinery';
import { Mesh, Node, Vec3, type LitMaterial } from '../../engine/api/index.ts';
import { disposeGeometries } from '../../entities/models/rig';
import { furnitureNode } from '../world/furniture';
import { showroomPiece } from '../world/joinery/joinery';
import { shownBox, staged } from '../../ui/guide/portraitDraw';

export const furnitureKey = (id: FurnitureId) => isDesign(id) ? id : `home-${id}` as const;

export function furnitureModel(id: FurnitureId) {
  if (isDesign(id)) return showroomPiece(id);
  // The room keeps its live geometry when a portrait is disposed.
  const copy = furnitureNode(id).clone();
  copy.visible = true;
  copy.position.set(0, 0, 0);
  copy.rotation.set(0, ['reading', 'writing', 'drawers'].includes(id) ? Math.PI / 2 : 0, 0);
  copy.traverse(node => {
    if (node instanceof Mesh) node.geometry = node.geometry.clone();
  });
  const root = new Node();
  root.add(copy);
  return root;
}

/** A furniture picture's model let go: its geometry and the materials made for it alone (`showroomPiece`). Its
 *  geometry alone was let go, and every design picked in Odo's Furniture tab left its materials behind. */
export function disposeFurnitureModel(root: Node): void {
  disposeGeometries(root);
  for (const material of (root.userData.ownMaterials ?? []) as LitMaterial[]) material.dispose();
  root.userData.ownMaterials = [];
}

export function furnitureView(id: FurnitureId, root: Node) {
  const { scene, camera } = staged({ root, animate() {} }, 0);
  const box = shownBox(root), middle = box.getCenter(new Vec3()), size = box.getSize(new Vec3());
  // Use a narrower lens than the guide's characters to keep the uprights parallel.
  camera.fov = 12;
  const r = Math.hypot(size.x, size.z) / 2, h = size.y / 2;
  const half = camera.fov * Math.PI / 360;
  const pitch = furnishing(id).rug ? Math.PI / 2 - .01 : h < r * .58 ? .43 : .19;
  function pose(yaw: number, angle: number) {
    root.rotation.y = yaw;
    root.position.copy(middle).sub(middle.clone().applyQuaternion(root.quaternion));
    // Keep a cylinder enclosing every yaw within both pairs of frustum planes.
    const fit = Math.max(r + h * Math.sin(half) * Math.sin(angle),
      h * Math.cos(angle - half) + r * Math.sin(angle + half)) / Math.sin(half);
    camera.position.set(0, Math.sin(angle), Math.cos(angle)).multiplyScalar(fit * 1.045).add(middle);
    camera.lookAt(middle);
  }
  pose(0, pitch);
  return { scene, camera, pose, pitch };
}
