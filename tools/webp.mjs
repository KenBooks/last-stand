// The tools' WebP coder: libwebp itself (`@jsquash/webp`, compiled to WebAssembly), run as Pillow ran it before #975
// (`method=6`, every other setting libwebp's own default). Skia's coder in `@napi-rs/canvas` takes a quality alone,
// and its files came out 3 to 6% larger than Pillow's at the same quality: an icon or a photo made again would have
// grown the game's download by that much.
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import encode, { init } from '@jsquash/webp/encode.js';

/** libwebp's slowest and smallest search, Pillow's `method=6` */
const METHOD = 6;

/** the coder's WebAssembly, compiled once (Node can't fetch the package's own URL as a browser would) */
let ready = null;

/** The plain build of the coder (the SIMD one picks its own file by URL), compiled and handed to its module. */
async function coder() {
  if (!ready) {
    const require = createRequire(import.meta.url);
    const folder = dirname(require.resolve('@jsquash/webp/encode.js'));
    const wasm = await readFile(join(folder, 'codec', 'enc', 'webp_enc.wasm'));
    ready = WebAssembly.compile(wasm).then((module) => init(module));
  }
  return ready;
}

/**
 * RGBA pixels (`width` by `height`, 4 bytes a pixel) coded as a lossy WebP at `quality` (0 to 100), as Pillow coded
 * them: an opaque picture gives the simple format, its `VP8 ` chunk alone.
 * @param {Uint8ClampedArray | Uint8Array} rgba @param {number} width @param {number} height @param {number} quality
 * @returns {Promise<Buffer>}
 */
export async function encodeWebp(rgba, width, height, quality) {
  await coder();
  const data = rgba instanceof Uint8ClampedArray ? rgba : new Uint8ClampedArray(rgba.buffer, rgba.byteOffset,
    rgba.length);
  const coded = await encode({ data, width, height, colorSpace: 'srgb' }, { quality, method: METHOD });
  return Buffer.from(coded);
}
