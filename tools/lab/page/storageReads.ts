// What a frame reads of the page's storage: the calls to `localStorage.getItem`, counted as the page makes them (the
// storage's prototype wrapped once, as the first count is asked for), with the keys read. A frame of play reads none:
// each read is a copy of a stored string, and a save read was a parse and a check of the whole hero too. The curio
// spots' labels read every other hero's save several times a frame after #1076, 150 ms of every village frame with a
// player's real saves (#1203); with the lab's small saves it read 1 ms, under any timing's notice, so this counts
// calls, not time. `perf` fails a phase that reads storage in more than `READING_FRAMES_MOST` of its frames.

/** the reads so far, and by key, since the storage was first wrapped */
let reads = 0;
const byKey = new Map<string, number>();

/** The storage's reads wrapped to be counted, once. */
let wrapped = false;
function wrapStorage(): void {
  if (wrapped || typeof Storage === 'undefined') return;
  wrapped = true;
  const getItem = Storage.prototype.getItem;
  Storage.prototype.getItem = function counted(this: Storage, key: string): string | null {
    reads++;
    byKey.set(key, (byKey.get(key) ?? 0) + 1);
    return getItem.call(this, key);
  };
}

/** A running count of the storage's reads, and by key. */
export interface StorageCount {
  reads: number;
  byKey: Map<string, number>;
}

/** The reads so far (the storage wrapped first, if it isn't yet). */
export function storageReadsSoFar(): StorageCount {
  wrapStorage();
  return { reads, byKey: new Map(byKey) };
}

/** The reads between two counts, and by key. */
export function storageReadsBetween(before: StorageCount, after: StorageCount): StorageCount {
  const keys = new Map<string, number>();
  for (const [key, count] of after.byKey) {
    const more = count - (before.byKey.get(key) ?? 0);
    if (more > 0) keys.set(key, more);
  }
  return { reads: after.reads - before.reads, byKey: keys };
}

/** the most frames of a phase that may read storage: a step's own read once (a choice kept as it's made) */
export const READING_FRAMES_MOST = 2;

/** The key a phase's frames read most, and how many times in all, as words: `key ×n, ...`. */
export function keysRead(frames: StorageCount[], most = 4): string {
  const total = new Map<string, number>();
  for (const frame of frames) {
    for (const [key, count] of frame.byKey) total.set(key, (total.get(key) ?? 0) + count);
  }
  const sorted = [...total].sort((a, b) => b[1] - a[1]).slice(0, most);
  return sorted.map(([key, count]) => `${key} ×${count}`).join(', ');
}

/** The problem with a phase's reads, or null: storage read in more than `READING_FRAMES_MOST` of its frames. */
export function readingProblem(phase: string, frames: StorageCount[]): string | null {
  const reading = frames.filter((frame) => frame.reads > 0).length;
  if (reading <= READING_FRAMES_MOST) return null;
  const all = frames.reduce((sum, frame) => sum + frame.reads, 0);
  return `${phase}: storage read in ${reading} of ${frames.length} frames (${all} reads: ${keysRead(frames)}); `
    + 'nothing per frame reads storage (src/loot/savesKept.ts)';
}
