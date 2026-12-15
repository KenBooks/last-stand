// The Sunken Key as a thing of its own, for a scene away from the stair's wake (the library's key scene,
// game/keyScene.ts): the same key as the stair's (sunkenKey.ts: gilt steel and a compass rose inset with gems) with its
// halo, in a node of its own that the scene puts in the world and moves. Its look is the stair's `lookWake`: yawed
// about the upright, rolled about its shaft, its halo faced to the eye.
import { Mesh, Node, Vec3, type Quat, type UnlitMaterial } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { CHAMBER } from '../../data/sunkenTrials';
import { KEY_GLOW, KEY_SIZE, keyMetal, keyParts } from './sunkenKey';
import { coldGlow, haloPicture } from './stairWake';

/** A key's node and what it glows with. */
export interface KeyProp { node: Node; runes: UnlitMaterial; halo: Mesh; haloMaterial: UnlitMaterial }

/** The key built, hidden. */
export function buildKeyProp(): KeyProp {
  const runes = coldGlow(undefined, CHAMBER.vein), haloMaterial = coldGlow(haloPicture());
  const node = new Node();
  node.name = 'key scene key';
  node.rotation.order = 'YXZ';
  for (const part of keyParts(keyMetal(), runes)) {
    part.position.x = -KEY_SIZE.long * 0.5;
    part.castShadow = false;
    part.userData.noBake = part.userData.noMerge = true;
    part.updateMatrix();
    node.add(part);
  }
  const halo = new Mesh(shapes.plane(0.4, 0.4), haloMaterial);
  halo.userData.noBake = halo.userData.noMerge = true;
  node.add(halo);
  node.visible = false;
  return { node, runes, halo, haloMaterial };
}

const _eye = new Vec3();
/** The key placed at `at`, yawed and rolled, glowing by `glow` (0 to 1), its halo toward `eye`. */
export function placeKey(k: KeyProp, at: Vec3, yaw: number, roll: number, glow: number, eye: Vec3 | null,
  palm: Quat | undefined, contact: number): void {
  k.node.position.copy(at);
  k.node.rotation.set(roll, yaw, 0, 'YXZ');
  if (palm) k.node.quaternion.slerp(palm, contact);
  k.runes.opacity = KEY_GLOW.base + KEY_GLOW.runes * glow;
  k.haloMaterial.opacity = KEY_GLOW.halo * glow;
  k.node.updateMatrix();
  if (eye) k.halo.lookAt(_eye.copy(eye));
  k.halo.updateMatrix();
}
