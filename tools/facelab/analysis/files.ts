// Facelab's analysis: files read and written from the page, through the harness's own route (session.mjs serves
// `/__facelab/file` from the disk: the reference wherever it is kept, the output folder, the models). Paths are the
// harness's own, absolute, with forward or back slashes.

import { decodePicture, encodePng } from './draw';
import type { Picture } from './picture';

const ROUTE = '/__facelab/file';

/** the route's address for a path */
const address = (path: string, append = false): string =>
  `${ROUTE}?path=${encodeURIComponent(path)}${append ? '&append=1' : ''}`;

/** A path joined from parts (a folder and a name), with forward slashes. */
export function joinPath(...parts: string[]): string {
  const trimmed = (part: string, i: number) =>
    (i === 0 ? part.replace(/[\\/]+$/, '') : part.replace(/^[\\/]+|[\\/]+$/g, ''));
  return parts.map(trimmed).join('/');
}

/** A file's bytes, or null when there is none. */
export async function readBytes(path: string): Promise<Uint8Array | null> {
  const answer = await fetch(address(path));
  if (answer.status === 404) return null;
  if (!answer.ok) throw new Error(`facelab: couldn't read ${path} (${answer.status})`);
  return new Uint8Array(await answer.arrayBuffer());
}

/** A file's text, or null when there is none. */
export async function readText(path: string): Promise<string | null> {
  const bytes = await readBytes(path);
  return bytes ? new TextDecoder().decode(bytes) : null;
}

/** A JSON file's value, or null when there is none. */
export async function readJson<T>(path: string): Promise<T | null> {
  const text = await readText(path);
  return text === null ? null : (JSON.parse(text) as T);
}

/** A picture file (PNG or JPEG) as RGB bytes, or null when there is none. */
export async function readPicture(path: string): Promise<Picture | null> {
  const bytes = await readBytes(path);
  return bytes ? decodePicture(bytes) : null;
}

/** A picture file that must be there. */
export async function needPicture(path: string, what: string): Promise<Picture> {
  const picture = await readPicture(path);
  if (!picture) throw new Error(`${what}: no ${path}`);
  return picture;
}

/** Bytes written to a file (made or replaced). */
export async function writeBytes(path: string, bytes: Uint8Array | string, append = false): Promise<void> {
  const answer = await fetch(address(path, append), { method: 'POST', body: bytes as BodyInit });
  if (!answer.ok) throw new Error(`facelab: couldn't write ${path} (${answer.status})`);
}

/** A picture written as a PNG. */
export async function writePicture(path: string, picture: Picture): Promise<void> {
  await writeBytes(path, await encodePng(picture));
}

/** Text added to the end of a file (made if there is none). */
export async function appendText(path: string, text: string): Promise<void> {
  await writeBytes(path, text, true);
}
