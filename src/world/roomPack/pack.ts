// A room's build packed in the worker that made it, for the page (#1506): its every value as a structured clone
// carries it, each instance of a class by its codec (`codecs.ts`) in an envelope met once however often it's held
// (shared materials stay shared, and a node's user data may name a node over it), the buffers of its arrays and its
// pictures carried across rather than copied. A value that can't cross (a closure, a class with no codec) is named
// by where it's held, and the build refused: a builder leaves what runs on the page to the page.
import { CODECS, type Codec, type Packed, type Packer } from './codecs';
import type { MapRecipe } from '../../core/textures';
import { keptName } from '../../core/keptPictures';

/** the key of an envelope's codec's tag: what tells an envelope from a plain object */
export const TAG = '\u0001tag';

/** An instance of a class as it crosses: its codec's tag and its record. */
export interface Envelope { [TAG]: string; record: Record<string, Packed> }

/** How a picture the page has its own of is named: a procedural map by its recipe (`mapRecipeOf` in textures.ts),
 *  or a picture kept by its name (core/keptPictures.ts). */
export type PictureKey = MapRecipe | { kept: string };

/** What tells a canvas the page has its own of (a procedural map's), or null for one carried as a bitmap. */
export type PictureNamer = (canvas: object) => PictureKey | null;

/** the key of a canvas's crossing: which of the painted pictures it is (-1: the page's own, named by `picture`) */
export const CANVAS = '\u0001canvas';

/** A canvas as it crosses, and the name it's kept by where it crosses painted (the page keeps it by that name). */
export interface CanvasCrossing { [CANVAS]: number; picture: PictureKey | null; kept: string | null }

/** A canvas painted in the worker, as it crosses: its pixels, which the page makes a bitmap of
 *  (`picturesOf` in unpack.ts). A bitmap made in the worker is held on the GPU by the worker's own context and
 *  reads blank once the worker has ended, which it has before the page unpacks it: every sign and page the tavern's,
 *  Odo's and the library's builds painted showed blank. */
export interface Painted { width: number; height: number; pixels: ArrayBuffer }

/** Canvas `canvas`'s pixels, to cross (blank where nothing drew on it, as the library's plate, which the page
 *  writes). */
function paintedOf(canvas: OffscreenCanvas): Painted {
  const { width, height } = canvas;
  const pixels = canvas.getContext('2d')!.getImageData(0, 0, width, height).data.buffer as ArrayBuffer;
  return { width, height, pixels };
}

/** What crosses: the build's value packed, and the pixels of the canvases it painted. */
export interface PackedValue { packed: Packed; painted: Painted[] }

/** A packed build: its value, and what's carried across with it. */
export interface PackedBuild {
  value: PackedValue;
  /** the buffers moved to the page, never copied */
  transfer: Transferable[];
}

/** whether `value` is an object of no class (a plain object or one with no prototype) */
const plain = (value: object): boolean => {
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
};

/** whether `value` is a canvas a picture is drawn on */
const isCanvas = (value: object): value is OffscreenCanvas =>
  typeof OffscreenCanvas !== 'undefined' && value instanceof OffscreenCanvas;

/**
 * `value` packed to cross to the page: each instance by its codec, its canvases as bitmaps (`createImageBitmap`, a
 * copy: a canvas the worker keeps for its next build stays as painted) unless `named` says the page has it. Throws
 * naming every value that can't cross, by its path.
 */
export async function pack(value: unknown, named: PictureNamer): Promise<PackedBuild> {
  const seen = new Map<object, Packed>();
  /** the canvases carried as bitmaps, in the order their records name them */
  const painted: OffscreenCanvas[] = [];
  const buffers = new Set<ArrayBufferLike>();
  const refused: string[] = [];
  const path: string[] = [];
  const packer: Packer = { pack: (held, key) => step(held, key) };

  function step(held: unknown, key: string): Packed {
    path.push(key);
    try {
      return packOne(held);
    } finally {
      path.pop();
    }
  }

  function packOne(held: unknown): Packed {
    if (held === null || typeof held !== 'object') {
      if (typeof held === 'function') refused.push(`${path.join('.')}: a function`);
      return held;
    }
    const known = seen.get(held);
    if (known !== undefined) return known;
    if (ArrayBuffer.isView(held)) {
      buffers.add(held.buffer);
      return held;
    }
    if (held instanceof ArrayBuffer) {
      buffers.add(held);
      return held;
    }
    if (isCanvas(held)) return packCanvas(held);
    if (Array.isArray(held)) {
      const out: Packed[] = [];
      seen.set(held, out);
      for (let i = 0; i < held.length; i++) out[i] = step(held[i], String(i));
      return out;
    }
    if (held instanceof Map) {
      const out = new Map<Packed, Packed>();
      seen.set(held, out);
      for (const [k, v] of held) out.set(step(k, 'key'), step(v, String(k)));
      return out;
    }
    if (held instanceof Set) {
      const out = new Set<Packed>();
      seen.set(held, out);
      for (const item of held) out.add(step(item, 'item'));
      return out;
    }
    if (plain(held)) {
      const out: Record<string, Packed> = {};
      seen.set(held, out);
      for (const [k, v] of Object.entries(held)) out[k] = step(v, k);
      return out;
    }
    return packInstance(held);
  }

  function packInstance(held: object): Packed {
    const codec = CODECS.find((each) => each.is(held)) as Codec | undefined;
    if (!codec) {
      refused.push(`${path.join('.')}: a ${held.constructor?.name ?? 'object'}, which has no codec`);
      return null;
    }
    const envelope = { [TAG]: codec.tag } as Envelope;
    seen.set(held, envelope);
    try {
      envelope.record = codec.record(held, packer);
    } catch (error) {
      refused.push(`${path.join('.')}: ${(error as Error).message}`);
    }
    return envelope;
  }

  function packCanvas(canvas: OffscreenCanvas): Packed {
    const key = named(canvas);
    const out: CanvasCrossing = { [CANVAS]: key ? -1 : painted.length, picture: key, kept: key ? null : keptName(canvas) };
    if (!key) painted.push(canvas);
    seen.set(canvas, out);
    return out;
  }

  const packed = step(value, 'build');
  if (refused.length) throw new Error(`what can't cross to the page: ${refused.slice(0, 40).join('; ')}`);
  // (each canvas painted in the worker carried across as its pixels: the page's own maps by their key)
  const pictures = painted.map(paintedOf);
  const build: PackedValue = { packed, painted: pictures };
  return { value: build, transfer: [...buffers as Set<ArrayBuffer>, ...pictures.map((picture) => picture.pixels)] };
}
