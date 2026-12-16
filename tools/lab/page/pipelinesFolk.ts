// `lab pipelines`' houses' folk: once they're seated (game/rooms.ts `folkComing`, under the house's bar in play, all
// at the lab's boot), every room handed to the engine again must ask for no pipeline: each was handed over and waited
// for as its folk were seated. The library's scholar turns a page whose back is drawn back-faced (a pipeline of its
// own), hidden but while he turns it: nothing handed it over, and the engine's walk of the scene met it in play, a
// program compiled on one tutorial walk in two (`lab tutorial`). A cold boot (`--cold`) seats none, as play seats
// each house's as it's first walked into: they're seated here first (`seatEveryFolk`, as the lab's warm boot does),
// frames run meanwhile with the browser let go after each. `--canary` hangs a hidden mesh of a look of its own in the
// library after its folk are seated, which must be named.
import * as aside from '../../../src/engine/pipelinesAside';
import type { PipelineAsked } from '../../../src/engine/pipelinesAside';
import { everyFolkSeated, seatEveryFolk } from '../../../src/game/rooms';
import { ROOM_IDS, type RoomId } from '../../../src/data/houses';
import { G } from '../../../src/state';
import type { Node } from './sceneApi.ts';
import { AdditiveBlending, BackSide, Mesh, shapes, UnlitMaterial } from './sceneApi.ts';
import type { Lab } from './lab';
import { builtRoom } from './roomFrame';

/** what a check of the folk found: its lines and its problems */
export interface FolkFound { lines: string[]; problems: string[] }

/** the canary's mesh, by name: the census names it by its path */
const PLANTED = 'lab folk canary';

/** the longest the folk a cold boot left unseated may take to be seated here, of the browser's own time (ms) */
const SEATING_MOST_MS = 60_000;

/**
 * Every house's folk seated, where the boot seated none (a cold one): frames run as the game runs them, the browser
 * let go after each (the seating waits on painted frames, the GPU's queue and the compiles in the browser's time,
 * which `lab.step` never yields to). Returns a line saying so, or null where the boot had seated them; throws past
 * `SEATING_MOST_MS`.
 */
async function seatedHere(lab: Lab): Promise<string | null> {
  if (everyFolkSeated()) return null;
  const start = window.__labClock.realNow();
  let seated = false;
  void seatEveryFolk().then(() => { seated = true; });
  while (!seated) {
    if (window.__labClock.realNow() - start > SEATING_MOST_MS) {
      throw new Error(`lab: pipelines: the houses' folk weren't seated in ${SEATING_MOST_MS / 1000} s`);
    }
    await lab.step(1);
    await window.__labClock.realFrame();
  }
  return 'folk: the boot seated none (cold), seated here first';
}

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

/** Every room handed to the engine again, the folk seated (here first, after a cold boot): what it asked for, each by
 *  the mesh that asked. */
export async function folkHandedOver(lab: Lab, canary: boolean): Promise<FolkFound> {
  const prepare = aside.AHEAD.prepare;
  if (!prepare) return { lines: ['folk: the engine takes nothing ahead'], problems: [] };
  const seatedLine = await seatedHere(lab);
  if (!everyFolkSeated()) return { lines: [], problems: ['folk: not every house\'s folk are seated'] };
  const library = builtRoom('library').group;
  const planted = canary ? plantedMesh() : null;
  if (planted) library.add(planted);
  const from = census().length;
  try {
    // (the rooms built: main's side of an A/B builds the Guardian's Deep only as its trial begins)
    const rooms = G.arena.rooms as Partial<Record<RoomId, { group: Node }>>;
    prepare(ROOM_IDS.flatMap((id) => rooms[id]?.group ?? []));
  } finally {
    planted?.removeFromParent();
  }
  const asked = census().slice(from);
  const named = asked.map((pipeline) => `  ${pipeline.what}, asked by ${pipeline.mesh ?? 'no mesh named'}`);
  const lines = [...(seatedLine ? [seatedLine] : []),
    `folk seated, the rooms handed over again asked for: ${asked.length}`, ...named];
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
