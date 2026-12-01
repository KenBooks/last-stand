// A page's heap written down as a V8 heap snapshot (`lab memory --snapshots`): taken through the DevTools protocol
// after a garbage collection, its chunks streamed into a file under `out/memory/`, read back by `fightHeap.mjs` (what
// a later snapshot holds that an earlier didn't, by kind, and who holds a sample of each).
import { createWriteStream, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { OUT } from './paths.mjs';

/** where the snapshots go */
const SNAPSHOTS = join(OUT, 'memory');

/** `name` as a file's name: letters, digits and dashes alone. */
const fileNameOf = (name) => name.replace(/[^a-z0-9-]+/gi, '-');

/**
 * The page's heap (through `devtools`, its DevTools session) written to `out/memory/<name>.heapsnapshot` after a
 * garbage collection; its path. A snapshot of a heap of 120 MB is some 200 MB of JSON.
 */
export async function writeHeapSnapshot(devtools, name) {
  mkdirSync(SNAPSHOTS, { recursive: true });
  const file = join(SNAPSHOTS, `${fileNameOf(name)}.heapsnapshot`);
  const stream = createWriteStream(file);
  const onChunk = ({ chunk }) => stream.write(chunk);
  devtools.on('HeapProfiler.addHeapSnapshotChunk', onChunk);
  try {
    await devtools.send('HeapProfiler.collectGarbage');
    await devtools.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false });
  } finally {
    devtools.off('HeapProfiler.addHeapSnapshotChunk', onChunk);
    await new Promise((done) => stream.end(done));
  }
  return file;
}
