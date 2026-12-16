// What the page's WebGPU devices hold, read off the ledger the lab's page script keeps from the boot on
// (`gpuHeld` in node/gpuScripts.mjs): every texture and buffer made and not let go, with its bytes on the GPU. A
// part of the game is weighed against the whole by what the ledger gained while it was built.

/** a texture or buffer as the ledger keeps it */
export interface HeldThing {
  kind: 'texture' | 'buffer';
  label: string;
  /** its size and format, or "buffer" */
  what: string;
  bytes: number;
  /** when it was made (the page's `performance.now`) */
  at: number;
  thing: WeakRef<object>;
}

/** what the GPU holds, in all and by kind (bytes) */
export interface HeldSum {
  textures: number;
  buffers: number;
  count: number;
}

const MB = 1024 * 1024;

/** The ledger's things still held, or none where the page has no ledger (a commit before it). */
export function heldNow(): HeldThing[] {
  const ledger = (window as unknown as { __labGpuHeld?: Map<number, HeldThing> }).__labGpuHeld;
  if (!ledger) return [];
  return [...ledger.values()].filter((held) => held.thing.deref() !== undefined);
}

/** Whether the page keeps a ledger. */
export function ledgerKept(): boolean {
  return Boolean((window as unknown as { __labGpuHeld?: unknown }).__labGpuHeld);
}

/** `things` summed by kind. */
export function sumOf(things: HeldThing[]): HeldSum {
  const sum = { textures: 0, buffers: 0, count: things.length };
  for (const held of things) {
    if (held.kind === 'texture') sum.textures += held.bytes;
    else sum.buffers += held.bytes;
  }
  return sum;
}

/** Bytes as MB to a tenth. */
export const megabytes = (bytes: number): string => (bytes / MB).toFixed(1);

/** A sum in a line: its textures, its buffers and its count. */
export function sumLine(name: string, sum: HeldSum): string {
  const all = sum.textures + sum.buffers;
  return `${name}: ${megabytes(all)} MB on the GPU (textures ${megabytes(sum.textures)}, `
    + `buffers ${megabytes(sum.buffers)}; ${sum.count} things)`;
}

/** The largest of `things` grouped by label and size, `most` of them, each in a line. */
export function largestLines(things: HeldThing[], most: number): string[] {
  const groups = new Map<string, { bytes: number; count: number }>();
  for (const held of things) {
    const key = `${held.label || 'unlabelled'} ${held.what}`;
    const group = groups.get(key) ?? { bytes: 0, count: 0 };
    group.bytes += held.bytes;
    group.count++;
    groups.set(key, group);
  }
  return [...groups.entries()]
    .sort((a, b) => b[1].bytes - a[1].bytes)
    .slice(0, most)
    .map(([key, group]) => `  ${key}${group.count > 1 ? ` x${group.count}` : ''}: ${megabytes(group.bytes)} MB`);
}
