// Hollis's Circlet (issue #929): the hunt's reward, kept on its own stand on the house of
// records' trophy cabinet middle shelf. A broad gold band, chased, its raised emerald
// catching the room's candlelight; its glow is emissive alone, no light of its own.
import * as THREE from 'three';
import type { TrophyDef } from '../../data/houses';
import type { Mats } from '../rooms';
import type { TrophyModel } from '../trophyKit';

export function buildCirclet(): THREE.Group {
  const g = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({ color: 0xc9973f, metalness: 0.85, roughness: 0.38, emissive: 0x6a4a14, emissiveIntensity: 0.08 });
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.032, 12, 40), gold);
  band.rotation.x = Math.PI / 2;
  g.add(band);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.012, 8, 40), gold);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.028;
  g.add(rim);
  const bezel = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.05, 4), gold);
  bezel.rotation.y = Math.PI / 4;
  bezel.position.y = 0.045;
  g.add(bezel);
  const gem = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.032),
    new THREE.MeshStandardMaterial({ color: 0x1fae5f, metalness: 0.1, roughness: 0.2, emissive: 0x0d5c30, emissiveIntensity: 0.9 }),
  );
  gem.position.y = 0.075;
  g.add(gem);
  for (let i = 0; i < 6; i++) {
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.045, 4), gold);
    const a = (i / 6) * Math.PI * 2;
    leaf.position.set(Math.cos(a) * 0.11, 0.03, Math.sin(a) * 0.11);
    leaf.rotation.z = -Math.cos(a) * 0.5;
    leaf.rotation.x = Math.sin(a) * 0.5;
    g.add(leaf);
  }
  g.traverse((m) => { m.castShadow = true; m.userData.noBake = true; });
  return g;
}

/** the circlet as a trophy model (world/houses/records.ts globs every file here for `model`) */
export const model: TrophyModel = (g: THREE.Group, _def: TrophyDef, _M: Mats) => {
  g.add(buildCirclet());
};

/** the circlet as placed (one: the house of records' cabinet middle shelf), refreshed from the game */
let placed: THREE.Group | null = null;

/** set the circlet on its stand in `frame` (world/houses/records.ts, beside its trophy cabinet) */
export function placeCirclet(frame: THREE.Group, x: number, y: number, z: number): void {
  placed?.parent?.remove(placed);
  placed = buildCirclet();
  placed.name = 'hollis-circlet';
  placed.position.set(x, y, z);
  frame.add(placed);
  placed.visible = false;
}

/** show it only while `shows` (the hunt done and banked: the game passes its own) */
export function refreshCirclet(shows: boolean): void {
  if (placed) placed.visible = shows;
}
