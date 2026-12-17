// What stands still cast as one shadow (`bakeStaticShadows`, out of props.ts): a biome's, the village's and the rooms'
// still casters merged into one caster a side their faces cast. It names nothing of the page, so a room built in a
// worker bakes its own there (#1506, roomPack/).
import { Attribute, Geometry, type InstancedMesh, Mesh, type Node } from '../engine/api/index.ts';
import { bySide, casterMaterial, piecesOf, type Piece } from './breakableShadows';
import { inShadowsOnly } from './culling';

/**
 * A biome's shadow casters never move, but each one cost a draw call in the shadow pass
 * every frame. Merge them (positions only) into one caster for each way their faces cast (a material's side: in one
 * front-sided caster a double-sided mesh cast from its back faces alone), drawn by the shadow map alone
 * (`inShadowsOnly`), and stop the originals casting. Instanced props are already one call, and a mesh that can
 * still go (`userData.noBake`: a breakable prop) is cast by its biome's breakables' casters (`breakableShadows.ts`).
 */
export function bakeStaticShadows(group: Node): void {
  group.updateMatrixWorld(true);
  const pieces: Piece[] = [];
  group.traverse((o) => {
    const m = o as Mesh;
    if (!m.isMesh || !m.castShadow || (m as InstancedMesh).isInstancedMesh || m.userData.noBake) return;
    pieces.push(...piecesOf(m));
    m.castShadow = false;
  });
  for (const { side, shadowSide, pieces: ofSide } of bySide(pieces)) {
    const positions = new Float32Array(ofSide.reduce((sum, piece) => sum + piece.positions.length, 0));
    let at = 0;
    for (const piece of ofSide) {
      positions.set(piece.positions, at);
      at += piece.positions.length;
    }
    const geometry = new Geometry().setAttribute('position', new Attribute(positions, 3));
    const caster = new Mesh(geometry, casterMaterial(side, shadowSide));
    caster.castShadow = true;
    inShadowsOnly(caster);
    caster.name = `${group.name} static shadow caster`;
    group.add(caster);
  }
}
