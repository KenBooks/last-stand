// `lab pipelines`' houses' folk: once they're seated (game/rooms.ts `folkComing`, under the house's bar in play, all
// at the lab's boot), every room handed to the engine again must ask for no pipeline: each was handed over and waited
// for as its folk were seated. The library's scholar turns a page whose back is drawn back-faced (a pipeline of its
// own), hidden but while he turns it: nothing handed it over, and the engine's walk of the scene met it in play, a
// program compiled on one tutorial walk in two (`lab tutorial`). `--canary` hangs a hidden mesh of a look of its own
// in the library after its folk are seated, which must be named.
import * as aside from '../../../src/engine/pipelinesAside';
import type { PipelineAsked } from '../../../src/engine/pipelinesAside';
import { everyFolkSeated } from '../../../src/game/rooms';
import { ROOM_IDS } from '../../../src/data/houses';
import { G } from '../../../src/state';
import { AdditiveBlending, BackSide, Mesh, shapes, UnlitMaterial } from './sceneApi.ts';

/** what a check of the folk found: its lines and its problems */
export interface FolkFound { lines: string[]; problems: string[] }

/** the canary's mesh, by name: the census names it by its path */
const PLANTED = 'lab folk canary';

/** The census's entries, where the tree keeps one. */
const census = (): PipelineAsked[] => (aside as { PIPELINES_ASKED?: PipelineAsked[] }).PIPELINES_ASKED ?? [];

/** A hidden mesh in the library of a look no other thing has (blended, back-faced, writing no depth). */
function plantedMesh(): Mesh {
  const look: ConstructorParameters<typeof UnlitMaterial>[0] = {
    color: 0x00ffff,
    blending: AdditiveBlending,
    side: BackSide,
    depthWrite: false,
  };
  const material = new UnlitMaterial(look);
  material.transparent = true;
  const mesh = new Mesh(shapes.box(0.3, 0.3, 0.3), material);
  mesh.name = PLANTED;
  mesh.visible = false;
  return mesh;
}

/** Every room handed to the engine again, the folk seated: what it asked for, each by the mesh that asked. */
export function folkHandedOver(canary: boolean): FolkFound {
  const prepare = aside.AHEAD.prepare;
  if (!prepare) return { lines: ['folk: the engine takes nothing ahead'], problems: [] };
  if (!everyFolkSeated()) return { lines: [], problems: ['folk: not every house\'s folk are seated'] };
  const library = G.arena.rooms.library.group;
  const planted = canary ? plantedMesh() : null;
  if (planted) library.add(planted);
  const from = census().length;
  try {
    prepare(ROOM_IDS.map((id) => G.arena.rooms[id].group));
  } finally {
    planted?.removeFromParent();
  }
  const asked = census().slice(from);
  const named = asked.map((pipeline) => `  ${pipeline.what}, asked by ${pipeline.mesh ?? 'no mesh named'}`);
  const lines = [`folk seated, the rooms handed over again asked for: ${asked.length}`, ...named];
  const plantedNamed = asked.some((pipeline) => pipeline.mesh?.endsWith(PLANTED));
  if (canary) {
    const problem = plantedNamed
      ? 'the canary: the planted mesh asked for a pipeline after its folk were seated, as planted'
      : 'the canary missed: the planted mesh asked for nothing, or was not named';
    return { lines, problems: [problem] };
  }
  const problems = asked.length
    ? [`${asked.length} pipelines of the houses were asked for after their folk were seated: none handed them over`]
    : [];
  return { lines, problems };
}
