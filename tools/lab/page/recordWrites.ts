// The engine's records written in a frame (src/engine/draws.ts): how many meshes' records were written, how many
// still wait unseen (`later`), whether the frame's key moved (`frameKeyOf`: every mesh's records written again), and
// the meshes, maps and materials handed to the engine anew (its own counts, `Core.stats`).
// `lab walkup` says them for its slowest frames, where the records alone once took 26 to 57 ms of a frame by the
// Homestead's door, one run in three, and a profile caught none of it.
import { Draws } from '../../../src/engine/draws';
import { Geometries } from '../../../src/engine/geometry';
import { RUST } from '../../../src/engine/index';
import { AHEAD } from '../../../src/engine/pipelinesAside';
import type { Node } from '../../../src/engine/api';
import { timeCalls, type Timing } from './timing';

/** the parts of `Draws.frame` timed apart (ms a frame): its owner's prototype, the method, and its name in words */
const FRAME_PARTS: { owner: object; method: string; said: string }[] = [
  { owner: Draws.prototype, method: 'writeLater', said: 'the unseen written' },
  { owner: Draws.prototype, method: 'materialStamp', said: 'materials stamped' },
  { owner: Draws.prototype, method: 'recordInto', said: 'the frame\'s own records' },
  { owner: Geometries.prototype, method: 'setId', said: 'instance sets' },
];

/** what the walk's frames read of `Draws`' own state (private there, read here alone) */
interface DrawsInside {
  frameKey: string;
  later: Set<unknown>;
}

/** what the walk's frames read of the bridge's counts (`Core.stats`, reset as each frame begins) */
interface BridgeInside {
  core: { stats: { newMeshes: number; newTextures: number; newMaterials: number } };
}

/** One frame's records: the meshes written, those left waiting unseen after it, and whether its key moved. */
export interface RecordsWritten {
  written: number;
  waiting: number;
  keyMoved: boolean;
  /** the meshes, maps and materials the engine was handed anew that frame */
  meshes: number;
  maps: number;
  materials: number;
  /** the time of each of `FRAME_PARTS` that frame (ms), by its name in words */
  parts: [string, number][];
  /** the mesh written or handed over ahead that took longest that frame, by its path, and its time (ms) */
  slowest: { path: string; ms: number };
}

/** A node's path, its own name and its parents' up to the third, the nearest last: a mesh named in a frame's line. */
function pathOf(node: Node | undefined): string {
  const names: string[] = [];
  for (let at = node; at && names.length < 4; at = at.parent ?? undefined) names.unshift(at.name || at.type);
  return names.join(' / ');
}

/** Counts each frame's record writes; `lap` after each frame, `stop` as the walk ends. */
export interface RecordCount {
  lap(): RecordsWritten;
  stop(): void;
}

/** The bridge's draws, read as the walk reads them; none where the engine hasn't booted. */
function drawsNow(): DrawsInside | null {
  const draws = RUST.bridge?.draws;
  return draws ? (draws as unknown as DrawsInside) : null;
}

/** Each frame's record writes counted from now (`Draws.write`, wrapped on its prototype till `stop`). */
export function countRecordWrites(): RecordCount {
  const owner = Draws.prototype as unknown as Record<string, (...args: unknown[]) => unknown>;
  const original = owner.write;
  const now = window.__labClock.realNow;
  let written = 0;
  let slowest = { path: '', ms: 0 };
  /** `ms` taken by `node`'s write or hand-over, kept if it's the frame's slowest so far */
  const noteTime = (node: Node | undefined, ms: number): void => {
    if (ms > slowest.ms) slowest = { path: pathOf(node), ms };
  };
  owner.write = function (this: unknown, ...args: unknown[]): unknown {
    written++;
    const from = now();
    try {
      return original.apply(this, args);
    } finally {
      noteTime((args[0] as { mesh?: Node }).mesh, now() - from);
    }
  };
  const prepare = AHEAD.prepare;
  if (prepare) {
    AHEAD.prepare = (objects: readonly Node[]): void => {
      const from = now();
      try {
        prepare(objects);
      } finally {
        noteTime(objects[0], now() - from);
      }
    };
  }
  let keyWas = drawsNow()?.frameKey ?? '';
  const timings: [string, Timing][] = FRAME_PARTS.map((part) => {
    const owner = part.owner as Record<string, unknown>;
    return [part.said, timeCalls(owner, part.method)];
  });
  return {
    lap(): RecordsWritten {
      const draws = drawsNow();
      const key = draws?.frameKey ?? '';
      const stats = (RUST.bridge as unknown as BridgeInside | null)?.core.stats;
      const frame = {
        written,
        waiting: draws?.later.size ?? 0,
        keyMoved: key !== keyWas,
        meshes: stats?.newMeshes ?? 0,
        maps: stats?.newTextures ?? 0,
        materials: stats?.newMaterials ?? 0,
        parts: timings.map(([said, timing]): [string, number] => [said, timing.lap()]),
        slowest,
      };
      slowest = { path: '', ms: 0 };
      keyWas = key;
      written = 0;
      return frame;
    },
    stop(): void {
      owner.write = original;
      if (prepare) AHEAD.prepare = prepare;
      for (const [, timing] of timings) timing.stop();
    },
  };
}

/** a mesh's write or hand-over said by name from this long (ms) */
const SLOWEST_SAID_MS = 1;

/** A frame's records in words, for a slow frame's line. */
export function recordsSaid(records: RecordsWritten): string {
  const key = records.keyMoved ? ', the frame\'s key moved' : '';
  const made = `${records.meshes} meshes, ${records.maps} maps and ${records.materials} materials new`;
  const parts = records.parts.map(([said, ms]) => `${said} ${ms.toFixed(1)}`).join(', ');
  const slowest = records.slowest.ms >= SLOWEST_SAID_MS
    ? `; the slowest mesh ${records.slowest.path}, ${records.slowest.ms.toFixed(1)} ms`
    : '';
  return `${records.written} meshes' records written, ${records.waiting} waiting unseen, ${made}${key}; ${parts}`
    + slowest;
}
