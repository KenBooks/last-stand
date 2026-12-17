// A room's build made again on the page from what its worker packed (#1506, `pack.ts`), a slice of time a piece:
// first every value is walked once (deepest first, so what an instance holds is made before it), each node begun
// empty as it's met (a node's user data may name a node over it); then each container is set to hold what it held,
// made again, and each instance made by its codec, a piece ending once its slice of time has gone.
import { CODEC_BY_TAG, type Codec, type Packed } from './codecs';
import { keepPicture } from '../../core/keptPictures';
import { CANVAS, TAG, type CanvasCrossing, type Envelope, type PackedValue, type PictureKey } from './pack';
import { perfClock } from '../../core/perfClock';

/** how long a piece of the unpacking runs before it lets the frame go (ms by `perfClock`) */
export const UNPACK_SLICE_MS = 3;
/** how many values are made between two reads of the clock (read for each, the clock was a tenth of the unpacking;
 *  at 32, a run of meshes and a map painted among them held a piece to 7 to 9 ms, #1506) */
const READ_EVERY = 4;

/** The page's own picture for a canvas the worker named (a procedural map, by its recipe). */
export type PictureOf = (key: PictureKey) => object;

/** whether `value` is an envelope (`pack.ts`) */
const isEnvelope = (value: object): value is Envelope => TAG in value;
/** whether `value` is a canvas as it crossed */
const isCanvas = (value: object): value is CanvasCrossing => CANVAS in value;

/** The values a container holds, each with the way to set it again. */
function heldBy(container: object): [Packed, (made: unknown) => void][] {
  if (Array.isArray(container)) return container.map((item, i) => [item, (made) => { container[i] = made; }]);
  if (container instanceof Map) {
    return [...container].map(([key, value]) => [value, (made) => { container.set(key, made); }]);
  }
  if (container instanceof Set) return [];
  const fields = container as Record<string, Packed>;
  return Object.keys(fields).map((key) => [fields[key], (made) => { fields[key] = made; }]);
}

/** A build's value made again on the page, a piece a slice of time (`UNPACK_SLICE_MS`). */
/** the most of the page's time the pictures' copies take in one task (ms by `perfClock`) */
const PICTURES_SLICE_MS = 3;

/** A task's end let go, by a message: a timer's, nested, waits 4 ms at the least, and a picture a timer made the
 *  Homestead's Hall of Records wait 182 ms for its pictures as it opened (#1506). */
const nextTask = (): Promise<void> => new Promise((resolve) => {
  const channel = new MessageChannel();
  channel.port1.onmessage = () => resolve();
  channel.port2.postMessage(null);
});

/** The bitmaps of the canvases a worker painted (`Painted` in pack.ts), in their order, `PICTURES_SLICE_MS` of
 *  copies a task: the page copies each picture's pixels as it's asked, and asked all at once, the Homestead's were a
 *  task of 14 ms as its door was held (#1506). */
export async function picturesOf(crossed: PackedValue): Promise<ImageBitmap[]> {
  const bitmaps: ImageBitmap[] = [];
  let since = perfClock.now();
  for (const { width, height, pixels } of crossed.painted) {
    bitmaps.push(await createImageBitmap(new ImageData(new Uint8ClampedArray(pixels), width, height)));
    if (perfClock.now() - since < PICTURES_SLICE_MS) continue;
    await nextTask();
    since = perfClock.now();
  }
  return bitmaps;
}

export function* unpackSteps(crossed: PackedValue, bitmaps: ImageBitmap[],
  pictureOf: PictureOf): Generator<void, unknown, undefined> {
  const made = new Map<object, unknown>();
  const order: object[] = [];
  const visited = new Set<object>();
  let since = perfClock.now();
  let count = 0;
  const due = (): boolean => ++count % READ_EVERY === 0 && perfClock.now() - since >= UNPACK_SLICE_MS;

  /** what a crossed value is now: an instance made (or begun), a canvas's picture, or itself */
  const now = (value: Packed): unknown => {
    if (value === null || typeof value !== 'object') return value;
    return made.has(value) ? made.get(value) : value;
  };

  // (deepest first, by a stack of our own: a scene's depth would be a call's)
  const stack: { value: object; done: boolean }[] = [{ value: crossed.packed as object, done: false }];
  while (stack.length) {
    const top = stack[stack.length - 1];
    if (top.done) {
      stack.pop();
      order.push(top.value);
      continue;
    }
    top.done = true;
    const value = top.value;
    if (isCanvas(value)) {
      const index = value[CANVAS];
      made.set(value, index < 0 ? pictureOf(value.picture!) : value.kept ? keepPicture(value.kept, bitmaps[index]) : bitmaps[index]);
      stack.pop();
      continue;
    }
    if (isEnvelope(value)) {
      const codec = CODEC_BY_TAG.get(value[TAG]) as Codec | undefined;
      if (!codec) throw new Error(`no codec for "${value[TAG]}"`);
      if (codec.begin) made.set(value, codec.begin());
    }
    const holds = isEnvelope(value) ? [value.record] : heldBy(value).map(([held]) => held);
    if (value instanceof Set) holds.push(...value);
    for (const held of holds) {
      const plain = held === null || typeof held !== 'object';
      if (plain || ArrayBuffer.isView(held) || held instanceof ArrayBuffer) continue;
      if (visited.has(held)) continue;
      visited.add(held);
      stack.push({ value: held, done: false });
    }
    if (due()) {
      yield;
      since = perfClock.now();
    }
  }

  for (const value of order) {
    if (isEnvelope(value)) {
      const codec = CODEC_BY_TAG.get(value[TAG])!;
      if (codec.begin) codec.fill!(made.get(value) as object, value.record);
      else made.set(value, codec.make!(value.record));
    } else if (value instanceof Set) {
      const items = [...value];
      value.clear();
      for (const item of items) value.add(now(item));
    } else if (!isCanvas(value)) {
      for (const [held, set] of heldBy(value)) {
        if (held !== null && typeof held === 'object' && made.has(held)) set(made.get(held));
      }
    }
    if (due()) {
      yield;
      since = perfClock.now();
    }
  }
  return now(crossed.packed);
}
