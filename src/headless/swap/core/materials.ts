// The material kit, for the fight with nothing drawn: every kit's every material the one plain material, its looks
// and shade as the kit gives them (what the fight's code reads of a material), and each kit's own uniforms (`u`, which
// a foe's code writes as it dies, freezes or is struck). Built whole, each foe made ten materials of its own, each with
// its shader's hook and uniforms: some 150 of a Thornling's 300 KB, in every room. The rest is the kit's own.
import * as THREE from 'three';
import type * as Real from '../../../core/materials';

export {
  additive, AURA_GLSL, gearGlow, HAIR_SHIFT_GLSL, ITEM_GLOW, itemGlowUniforms, kitCopy, NEAR_GLOW, nearGlow, ownAura,
  sameLooks, setGearGlow, setGearGlowByLevel, SHINE, tickItemGlow, type KitLooks,
} from '../../../core/materials';

type Kit = ReturnType<typeof Real.createKit>;

/** The one material every kit hands out: never drawn, so never compiled, its looks the first kit's. */
let shared: THREE.MeshStandardMaterial | null = null;

function sharedFor(u: Kit['u']): THREE.MeshStandardMaterial {
  if (shared) return shared;
  shared = new THREE.MeshStandardMaterial();
  const shade = { value: new THREE.Vector4() };
  shared.userData.shade = shade;
  const looks: Real.KitLooks = {
    u, near: { value: 0 }, rim: { value: new THREE.Color(0) }, shade,
    aura: { value: new THREE.Color(0) }, hair: { value: new THREE.Vector3() }, hairTinted: false,
  };
  Object.defineProperty(shared, 'kitLooks', { value: looks, configurable: true });
  return shared;
}

export const createKit: typeof Real.createKit = (edgeColor = 0x66ffcc) => {
  const u: Kit['u'] = {
    uDissolve: { value: 0 },
    uFrozen: { value: 0 },
    uChar: { value: 0 },
    uHit: { value: 0 },
    uEdge: { value: new THREE.Color(edgeColor).multiplyScalar(3) },
    uShine: { value: 0 },
  };
  const material = sharedFor(u);
  const mats: THREE.Material[] = [material];
  return {
    u,
    mats,
    std: () => material,
    phys: () => material as unknown as THREE.MeshPhysicalMaterial,
    rim: () => material,
    face: () => material,
    glow: () => material,
    dispose: () => undefined,
  };
};
