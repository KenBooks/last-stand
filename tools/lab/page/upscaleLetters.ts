// `lab upscale`'s reading of the lettering alone (src/core/lettered.ts: a sign's painted face, a board, a page, a
// label). The engine draws what bears lettering again at the screen's own pixels over a scene laid from fewer
// (`rust.sharpDrawn`, Bulwark's gpu/sharp.rs), so over the lettering's own pixels a scaled frame must read as the
// frame drawn at every pixel does: its detail kept, and nearer that frame than the laid one is (a face drawn again
// in another light than the frame's would be a patch pasted on it, further off). The lettering's pixels are found
// from the scene (`letterPixels.ts`): where the frame changes as the lettered faces are hidden, inside where they
// stand on the screen. The canary leaves them as the laid frame has them, which must be caught.
import type { Material, Mesh, Node, PerspectiveCamera } from './sceneApi.ts';
import { Vec3 } from './sceneApi.ts';
import { G } from '../../../src/state';
import { isLettered } from '../../../src/core/lettered';
import { isShown } from './geometry';
import { letterMask, maskedRead, pixelsOf, type MaskedRead, type Pixels, type Rect } from './letterPixels';

/** the least of the frame the lettering must show at to be judged, in pixels: under it a read is a few letters'
 *  edges, and says nothing */
export const LETTER_PIXELS_LEAST = 400;
/** the least and the most of the whole frame's detail the lettering drawn again may keep: it is the same face drawn
 *  at the same pixels, but one sample a pixel where the frame has four, so its edges read a little harder */
const KEPT_LEAST = 0.85;
const KEPT_MOST = 1.2;
/** how much of what the laid frame's lettering lost of the whole frame's detail the lettering drawn again must win
 *  back (as a share of the latter's it failed large letters at 75%, which the laid frame keeps 95% of) */
const GAP_CLOSED = 0.5;
/** the share of the whole frame's detail from which the laid frame's lettering has nothing left to gain (the
 *  tavern's boards over the shoulder at 75% kept 98.3% as laid): drawn again it must keep no less */
const LAID_WHOLE = 0.98;
/** how far from the whole frame the lettering drawn again may lie, as a share of how far the laid frame's does: over
 *  it, it's a patch in another light than the frame's */
const APART_MOST = 0.9;

/** The lettering in view: its faces, and the pixels of the frame they show at. */
export interface Lettering {
  /** the lettered meshes shown */
  faces: Mesh[];
  /** a byte a pixel of the frame, 1 where lettering shows */
  mask: Uint8Array;
  /** how many pixels that is */
  pixels: number;
}

/** What the lettering reads at a share: left as the laid frame has it, and as the game draws it. */
export interface LettersRead {
  laid: MaskedRead;
  drawn: MaskedRead;
}

/** A mesh's materials. */
function materialsOf(mesh: Mesh): Material[] {
  return Array.isArray(mesh.material) ? mesh.material : [mesh.material];
}

/** Whether `mesh` bears lettering in the frame: shown, and a material of it marked (a room's blended copy too, which
 *  the engine draws again while nothing thins it: what it leaves as laid reads as laid, and fails). */
function bearsLettering(mesh: Mesh): boolean {
  if (!isShown(mesh)) return false;
  return materialsOf(mesh).some((material) => isLettered(material));
}

/** The numbers of what thins a material, as the game's see-through hangs them on it (src/core/seeThrough.ts). */
interface Thins {
  k: { value: { z: number } };
  whole: { value: number };
}

/** Whether `material` is drawn blended in this frame: of its own, or as a hole or a ghost thins its kind now (a
 *  room's copies, src/world/roomGhosts.ts). The engine draws again what's opaque alone, so such a face is left as
 *  the laid frame has it: said in the report's line, to explain a reading it lowers. */
function blendedNow(material: Material): boolean {
  if (!material.transparent) return false;
  const thins = (material as Material & { seeThrough?: Thins }).seeThrough;
  return !thins || thins.k.value.z > 0 || thins.whole.value > 0;
}

/** The lettered meshes shown in the scene now. */
export function letteredFaces(): Mesh[] {
  const faces: Mesh[] = [];
  G.scene.traverse((node: Node) => {
    const mesh = node as Mesh;
    if (mesh.isMesh && bearsLettering(mesh)) faces.push(mesh);
  });
  return faces;
}

/** The eight corners of a mesh's box, in the world. */
function cornersOf(mesh: Mesh): Vec3[] {
  const geometry = mesh.geometry;
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!;
  const corners: Vec3[] = [];
  for (const x of [min.x, max.x]) {
    for (const y of [min.y, max.y]) {
      for (const z of [min.z, max.z]) corners.push(new Vec3(x, y, z).applyMatrix4(mesh.matrixWorld));
    }
  }
  return corners;
}

/** Where a mesh's box stands on a frame `width` by `height`, a pixel wider all round; the whole frame where a corner
 *  of it is behind the camera (its projection there says nothing); null where it's off the frame. */
function rectOf(mesh: Mesh, camera: PerspectiveCamera, width: number, height: number): Rect | null {
  const whole: Rect = { left: 0, top: 0, right: width, bottom: height };
  const rect: Rect = { left: width, top: height, right: 0, bottom: 0 };
  for (const corner of cornersOf(mesh)) {
    if (camera.worldToLocal(corner.clone()).z >= 0) return whole;
    const clip = corner.project(camera);
    const x = ((clip.x + 1) / 2) * width;
    const y = ((1 - clip.y) / 2) * height;
    rect.left = Math.min(rect.left, Math.floor(x) - 1);
    rect.top = Math.min(rect.top, Math.floor(y) - 1);
    rect.right = Math.max(rect.right, Math.ceil(x) + 1);
    rect.bottom = Math.max(rect.bottom, Math.ceil(y) + 1);
  }
  const off = rect.right <= 0 || rect.bottom <= 0 || rect.left >= width || rect.top >= height;
  return off ? null : rect;
}

/** The lettering in view of the frame `whole` (drawn at every pixel): `frameNow` draws the moment again and reads it,
 *  called with the lettered faces hidden, each put back as it was after. */
export function letteringIn(whole: Pixels, frameNow: () => Pixels): Lettering {
  const faces = letteredFaces();
  const camera = G.camera as PerspectiveCamera;
  const rects: Rect[] = [];
  for (const face of faces) {
    const rect = rectOf(face, camera, whole.width, whole.height);
    if (rect) rects.push(rect);
  }
  if (rects.length === 0) return { faces, mask: new Uint8Array(whole.width * whole.height), pixels: 0 };
  for (const face of faces) face.visible = false;
  let hidden: Pixels;
  try {
    hidden = frameNow();
  } finally {
    for (const face of faces) face.visible = true;
  }
  const mask = letterMask(whole, hidden, rects);
  return { faces, mask, pixels: pixelsOf(mask) };
}

/** What the lettering reads in a frame laid without it drawn again (`laid`) and in the game's (`drawn`), each beside
 *  the frame drawn at every pixel. */
export function lettersRead(lettering: Lettering, whole: Pixels, laid: Pixels, drawn: Pixels): LettersRead {
  return { laid: maskedRead(laid, whole, lettering.mask), drawn: maskedRead(drawn, whole, lettering.mask) };
}

/** The lettering's line of the report as the stand is read. */
export function letteringLine(lettering: Lettering, frame: Pixels): string {
  const share = ((lettering.pixels / (frame.width * frame.height)) * 100).toFixed(2);
  const faces = `${lettering.faces.length} lettered ${lettering.faces.length === 1 ? 'face' : 'faces'} shown`;
  const blended = lettering.faces.filter((face) => materialsOf(face).some(blendedNow)).length;
  const left = blended > 0 ? ` (${blended} blended now, left as laid)` : '';
  return `  lettering: ${faces}${left}, ${lettering.pixels} pixels of the frame (${share}%)`;
}

/** A share's lines of the report for the lettering. */
export function lettersLines(read: LettersRead, canary: boolean): string[] {
  const told = (one: MaskedRead): string => {
    const kept = `${(one.kept * 100).toFixed(1)}% of the whole frame's fine detail there`;
    const lighter = `${one.lighter >= 0 ? '+' : ''}${one.lighter.toFixed(2)} in its mean light`;
    return `${kept}, ${one.apart.toFixed(2)} of 255 from it, ${lighter}`;
  };
  const drawnAs = canary ? 'the canary, left as the laid frame has it' : 'drawn again at the screen\'s pixels';
  return [
    `    the lettering, as the laid frame has it: ${told(read.laid)}`,
    `    the lettering, ${drawnAs}: ${told(read.drawn)}`,
  ];
}

/** What keeps the lettering at a share from reading as the frame drawn at every pixel does. */
export function lettersProblems(at: string, read: LettersRead): string[] {
  const problems: string[] = [];
  const keeps = `${(read.drawn.kept * 100).toFixed(1)}% of the whole frame's detail`;
  const laidKeeps = `${(read.laid.kept * 100).toFixed(1)}%`;
  if (read.drawn.kept < KEPT_LEAST) {
    problems.push(`${at} the lettering keeps ${keeps}: not drawn at the screen's pixels`);
  }
  if (read.drawn.kept > KEPT_MOST) problems.push(`${at} the lettering keeps ${keeps}: edges the whole frame hasn't`);
  // (a laid frame that kept nearly all of it leaves nothing to gain: drawn again it must keep no less)
  const gap = read.laid.kept < LAID_WHOLE ? GAP_CLOSED * (1 - read.laid.kept) : 0;
  if (read.drawn.kept < read.laid.kept + gap) {
    problems.push(`${at} the lettering keeps ${keeps}, the laid frame's ${laidKeeps}: no sharper`);
  }
  if (read.drawn.apart > read.laid.apart * APART_MOST) {
    const laidApart = read.laid.apart.toFixed(2);
    const apart = `${read.drawn.apart.toFixed(2)} of 255 from the whole frame's, the laid frame's ${laidApart}`;
    problems.push(`${at} the lettering is ${apart}: no nearer it, a patch in another light`);
  }
  return problems;
}
