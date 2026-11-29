// A Poly Haven texture's colour and displacement maps, fetched once into the tool's `out/` (all its textures are
// CC0: https://polyhaven.com/license).
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const API = 'https://api.polyhaven.com';
// Poly Haven asks each client to say who it is
const USER_AGENT = 'last-stand-photos-tool';
const TIMEOUT_MS = 60_000;

/**
 * A texture's name, authors, size in the world (m) and its two maps on disk.
 * @typedef {{ name: string, authors: string, metres: number, colour: string, height: string }} Texture
 */

/** An error the command line reports as it is, without a stack. */
export class Refusal extends Error {}

/** The body at `url`. */
async function fetchBytes(url) {
  const response = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Refusal(`${url}: ${response.status} ${response.statusText}`);
  }
  return Buffer.from(await response.arrayBuffer());
}

/** The JSON at `url`. */
async function fetchJson(url) {
  const body = await fetchBytes(url);
  return JSON.parse(body.toString('utf8'));
}

/** `url` saved at `path`, unless it was before. */
async function fetchTo(url, path) {
  if (!existsSync(path)) {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, await fetchBytes(url));
  }
  return path;
}

/**
 * The URL of a texture's map of `kind` at `resolution` as `fileType`, or an error naming what there is.
 * @param {Record<string, any>} files the texture's `/files` listing
 */
export function mapUrl(files, kind, resolution, fileType) {
  const url = files[kind]?.[resolution]?.[fileType]?.url;
  if (url) {
    return url;
  }
  const have = Object.keys(files[kind] ?? {}).sort().join(', ');
  throw new Refusal(`no ${kind} map at ${resolution} as ${fileType} (there are: ${have || 'none'})`);
}

/**
 * Texture `textureId` (its name in polyhaven.com/a/<id>), its maps at `resolution` (1k, 2k...) in `out/<id>/`.
 * @returns {Promise<Texture>}
 */
export async function texture(textureId, resolution, out) {
  const info = await fetchJson(`${API}/info/${textureId}`);
  if (info.type !== 1) {
    throw new Refusal(`${textureId} is not a Poly Haven texture`);
  }
  const files = await fetchJson(`${API}/files/${textureId}`);
  const folder = join(out, textureId);
  const colourUrl = mapUrl(files, 'Diffuse', resolution, 'jpg');
  const heightUrl = mapUrl(files, 'Displacement', resolution, 'png');
  const colour = await fetchTo(colourUrl, join(folder, `colour-${resolution}.jpg`));
  const height = await fetchTo(heightUrl, join(folder, `height-${resolution}.png`));
  const authors = Object.keys(info.authors ?? {}).join(', ');
  const metres = info.dimensions[0] / 1000;
  return { name: info.name, authors, metres, colour, height };
}
