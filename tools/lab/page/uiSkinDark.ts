// `lab ui`'s `villageMapHeld` state (`uiVillageMapHeld.ts`): each hand's skin drawn black where his eyes see it as
// he holds the map. A skin's normals are turned by its bones as its points are, and where its bones stretch a strip
// of it (between the thumb spread off the palm and the palm's edge, which the sculpt bridges at rest) the strip's
// faces turned onto the eye while its normals stood edge on to it: lit as if nothing faced them, a black hole at the
// thumb's root through his eyes on every hero (round 7's reviews), and the hands' look bent its maps from those
// normals. The engine now shades a bent skin by its own faces where its normals have left them (Bulwark's
// `skin_true`, `mapped_kept`). Read off the frame as drawn, a black patch is counted:
// - a hand's pixels are those its hiding changes in the frame drawn in plain colours (the engine's debug look 3):
//   no light there, so not its shadow on his forearm, whose tattoos read black;
// - of those, a pixel drawn near black where the plain frame isn't (the tattoos are black in their own colour);
// - inside the hand, `INSIDE` pixels in from its rim (its rim over the dark fence behind it read black);
// - in a patch, every pixel within `PATCH` of it black too: the 1 to 2 pixel crease where his palm turns away from
//   his eye is the contour's shade, as a hand drawn by any light has one, and read 400 to 1900 pixels, and the
//   3 to 5 pixel shadow of his thumb on his palm 240; the hole was solid triangles some 25 pixels across (796
//   pixels on the mage's right thumb at frame 80, on the engine before the fix: 0 with it).
// A reading of the geometry (its faces against its normals) said the pleats were still there after the fix, where
// the frame had none: the player sees the frame.
import type { Hand } from '../../../src/entities/models/hands';
import { Color } from '../../../src/engine/api/index.ts';
import type { Material, Mesh } from '../../../src/engine/api/index.ts';
import { TUNE } from '../../../src/engine/globals';
import type { Lab, Pictured, Tile } from './lab';
import { drawFrame, type Canvas } from './light';
import type { Side } from './uiVillageMapTurns';

/** a hand's skin on one read: its pixels as drawn, those of them drawn near black, and the box they lie in (the
 *  screen's shares from its top left), none where there are none */
export interface SkinDark {
  pixels: number;
  black: number;
  box: ShareBox | null;
}

/** a box on the screen, shares of its width and height from its top left */
export interface ShareBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** the most of a hand's pixels that may be drawn near black in patches: the hole was 796 on the mage's right
 *  thumb, and specks in the shade of a palm as the sheet comes up read 69 to 95 (the mage) and 74 to 81 (the
 *  ranger), run to run */
export const BLACK_MOST = 200;
/** how bright a pixel's brightest channel may be and still count as black (of white) */
const BLACK_UNDER = 0.05;
/** how bright a pixel's brightest channel must be in plain colours for its black to be the light's (of white) */
const PLAIN_LEAST = 0.08;
/** the engine's debug look that draws each surface in a plain colour, its own, unlit (`TUNE.debug`) */
const PLAIN_LOOK = 3;
/** how far a pixel's channels must move in plain colours, summed, as its hand is hidden for it to be the hand's
 *  (of white) */
const HAND_CHANGES = 0.06;
/** how far in from the hand's rim a black pixel must lie to count (pixels: each within it the hand's) */
const INSIDE = 4;
/** how far round a black pixel every pixel must be black too for it to count (pixels: a patch 5 across) */
const PATCH = 2;
/** the colour a counted pixel is pictured in */
const MARK = [255, 0, 255];
/** a box of one pixel: a frame drawn for the engine to settle what was shown or hidden, its pixels unread */
const UNREAD = { left: 0, bottom: 0, width: 1, height: 1 };

/** its canary: one hand's skin given a black colour for the lit frame alone, every pixel of it lit black */
export const SKIN_DARK_CANARY = {
  name: 'its skin drawn black',
  what: 'one hand\'s skin coloured black in the lit frame alone',
};

/** The frame drawn now, read after a frame drawn first: the engine shows a node's `visible` a frame late. */
function settledFrame(lab: Lab): Canvas {
  drawFrame(lab, UNREAD);
  return drawFrame(lab);
}

/** The meshes of `hand` itself that are shown: its skin, glove and nails, open or shut (never the forearm its
 *  `vis` carries: read with the hand, the mage's tattoos round his wrist were its black). */
function shownMeshes(hand: Hand): Mesh[] {
  const own = [hand.skin, hand.bareSkin, hand.glove, hand.nails, hand.shut?.skin, hand.shut?.nails];
  return own.filter((mesh): mesh is NonNullable<typeof mesh> => !!mesh && mesh.visible);
}

/** `meshes`' materials coloured black, and how to put their colours back. */
function blackened(meshes: Mesh[]): () => void {
  const kept = meshes.map((mesh) => mesh.material as Material).map((material) => {
    const colour = (material as Material & { color?: Color }).color;
    if (!colour) return () => undefined;
    const was = colour.clone();
    colour.setRGB(0, 0, 0);
    return () => colour.copy(was);
  });
  return () => kept.forEach((putBack) => putBack());
}

/** `box` grown to hold the pixel at `x`, `y` of a canvas `width` by `height` read from its bottom row up. */
function grown(box: ShareBox | null, x: number, y: number, width: number, height: number): ShareBox {
  const across = x / width;
  const down = 1 - y / height;
  if (!box) return { left: across, top: down, right: across, bottom: down };
  box.left = Math.min(box.left, across);
  box.right = Math.max(box.right, across);
  box.top = Math.min(box.top, down);
  box.bottom = Math.max(box.bottom, down);
  return box;
}

/** The frame drawn now in plain colours, each surface its own colour unlit. */
function plainFrame(lab: Lab): Canvas {
  const look = TUNE.debug;
  TUNE.debug = PLAIN_LOOK;
  try {
    return settledFrame(lab);
  } finally {
    TUNE.debug = look;
  }
}

/** Of `shown`'s pixels, how many `plainHidden` differs in from `plain` (the hand's), how many of those lie in a
 *  black patch inside it, and where. */
function countDark(shown: Canvas, plain: Canvas, plainHidden: Canvas): DarkPixels {
  const read: SkinDark = { pixels: 0, black: 0, box: null };
  const hand = handPixels(plain, plainHidden);
  const dark = darkInside(shown, plain, hand);
  const black = new Uint8Array(hand.length);
  const { width, height } = shown;
  for (let pixel = 0; pixel < hand.length; pixel++) {
    if (hand[pixel]) read.pixels++;
    if (!dark[pixel]) continue;
    const x = pixel % width;
    const y = Math.floor(pixel / width);
    if (!allWithin(dark, x, y, PATCH, shown)) continue;
    black[pixel] = 1;
    read.black++;
    read.box = grown(read.box, x, y, width, height);
  }
  return { read, hand, black };
}

/** Which of `hand`'s pixels are drawn near black in `shown` where `plain` isn't, `INSIDE` in from its rim. */
function darkInside(shown: Canvas, plain: Canvas, hand: Uint8Array): Uint8Array {
  const dark = new Uint8Array(hand.length);
  const { pixels: lit, width } = shown;
  for (let pixel = 0; pixel < hand.length; pixel++) {
    if (!hand[pixel]) continue;
    const at = pixel * 4;
    if (Math.max(lit[at], lit[at + 1], lit[at + 2]) >= BLACK_UNDER) continue;
    if (Math.max(plain.pixels[at], plain.pixels[at + 1], plain.pixels[at + 2]) < PLAIN_LEAST) continue;
    if (allWithin(hand, pixel % width, Math.floor(pixel / width), INSIDE, shown)) dark[pixel] = 1;
  }
  return dark;
}

/** a hand's read with the pixels it took for the hand's and those it counted black, 1 a pixel (the canvas's rows
 *  from the bottom up) */
interface DarkPixels {
  read: SkinDark;
  hand: Uint8Array;
  black: Uint8Array;
}

/** Which of `shown`'s pixels are the hand's: those `hidden` (the hand hidden, both in plain colours) differs in, 1
 *  a pixel. */
function handPixels(shown: Canvas, hidden: Canvas): Uint8Array {
  const { pixels: lit } = shown;
  const { pixels: without } = hidden;
  const hand = new Uint8Array(lit.length / 4);
  for (let at = 0; at < lit.length; at += 4) {
    const moved = Math.abs(lit[at] - without[at]) + Math.abs(lit[at + 1] - without[at + 1])
      + Math.abs(lit[at + 2] - without[at + 2]);
    if (moved >= HAND_CHANGES) hand[at / 4] = 1;
  }
  return hand;
}

/** Whether every pixel within `reach` of `x`, `y` is set in `mask`, a pixel of `canvas` each (none off it). */
function allWithin(mask: Uint8Array, x: number, y: number, reach: number, canvas: Canvas): boolean {
  const { width, height } = canvas;
  if (x < reach || y < reach || x >= width - reach || y >= height - reach) return false;
  for (let down = -reach; down <= reach; down++) {
    for (let across = -reach; across <= reach; across++) {
      if (!mask[(y + down) * width + x + across]) return false;
    }
  }
  return true;
}

/** Each hand's read of a skin read's frames. */
export function readsOf(frames: DarkFrames): Record<Side, SkinDark> {
  const read = {} as Record<Side, SkinDark>;
  for (const side of Object.keys(frames.pixels) as Side[]) read[side] = frames.pixels[side].read;
  return read;
}

/** How many pixels a skin read's frames counted black, both hands. */
export function blackOf(frames: DarkFrames): number {
  return Object.values(frames.pixels).reduce((sum, hand) => sum + hand.read.black, 0);
}

/** Each hand's skin as the frame shows it now, each hand hidden in turn against it, with its pixels and the frames
 *  they were read off; with `canary`, that hand's skin coloured black as it's read. */
export function skinDark(lab: Lab, hands: Record<Side, Hand>, canary?: Side): DarkFrames {
  const putBack = canary ? blackened(shownMeshes(hands[canary])) : () => undefined;
  const shown = settledFrame(lab);
  putBack();
  const plain = plainFrame(lab);
  const pixels = {} as Record<Side, DarkPixels>;
  for (const side of Object.keys(hands) as Side[]) {
    const meshes = shownMeshes(hands[side]);
    for (const mesh of meshes) mesh.visible = false;
    pixels[side] = countDark(shown, plain, plainFrame(lab));
    for (const mesh of meshes) mesh.visible = true;
  }
  drawFrame(lab, UNREAD);
  return { shown, plain, pixels };
}

/** the frame as shown and in plain colours, and each hand's read off them */
export interface DarkFrames {
  shown: Canvas;
  plain: Canvas;
  pixels: Record<Side, DarkPixels>;
}

/** A skin read pictured: the frame as shown with what isn't a hand's dimmed and what it counted black in magenta,
 *  and the frame in plain colours, the light the read leaves out. */
export function darkPictured(frames: DarkFrames, label: string): Pictured {
  const { shown, plain, pixels } = frames;
  const sides = Object.keys(pixels) as Side[];
  const notes = sides.map((side) => `his ${side} hand: ${pixels[side].read.black} of `
    + `${pixels[side].read.pixels} pixels counted black${whereIn(pixels[side].read.box)}`);
  const marked = markedImage(shown, sides.map((side) => pixels[side]));
  const tiles = [tileOf('counted', marked), tileOf('plain', imageOf(plain))];
  return { label, tiles, notes };
}

/** `canvas`'s pixels as an image, its rows turned top down. */
function imageOf(canvas: Canvas): ImageData {
  const image = new ImageData(canvas.width, canvas.height);
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      const from = (y * canvas.width + x) * 4;
      const to = ((canvas.height - 1 - y) * canvas.width + x) * 4;
      for (let channel = 0; channel < 3; channel++) image.data[to + channel] = canvas.pixels[from + channel] * 255;
      image.data[to + 3] = 255;
    }
  }
  return image;
}

/** `shown` as an image, what no hand took dimmed to a quarter and what any counted black in magenta. */
function markedImage(shown: Canvas, hands: DarkPixels[]): ImageData {
  const image = imageOf(shown);
  const { width, height } = shown;
  for (let pixel = 0; pixel < width * height; pixel++) {
    const to = ((height - 1 - Math.floor(pixel / width)) * width + pixel % width) * 4;
    if (hands.some((hand) => hand.black[pixel])) image.data.set(MARK, to);
    else if (!hands.some((hand) => hand.hand[pixel])) dim(image.data, to);
  }
  return image;
}

/** The pixel at `at` of `data` dimmed to a quarter. */
function dim(data: Uint8ClampedArray, at: number): void {
  for (let channel = 0; channel < 3; channel++) data[at + channel] = data[at + channel] / 4;
}

/** `image` as a tile of a moment pictured. */
function tileOf(view: string, image: ImageData): Tile {
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  canvas.getContext('2d')!.putImageData(image, 0, 0);
  return { view, png: canvas.toDataURL('image/png'), width: image.width, height: image.height };
}

/** Where a box lies on the screen, in words: its shares across and down. */
function whereIn(box: ShareBox | null): string {
  if (!box) return '';
  const share = (value: number): string => value.toFixed(2);
  return ` (across ${share(box.left)} to ${share(box.right)}, down ${share(box.top)} to ${share(box.bottom)})`;
}

/** A hand's line: its darkest read and its read once open. */
export function darkLine(side: Side, reads: { frame: number; dark: SkinDark }[]): string {
  const said = (read: { frame: number; dark: SkinDark }): string =>
    `${read.dark.black} of ${read.dark.pixels} pixels at frame ${read.frame}${whereIn(read.dark.box)}`;
  const intro = `  his ${side} hand's skin drawn black (${BLACK_MOST} pixels at the most): `;
  if (!reads.length) return `${intro}not read`;
  const worst = reads.reduce((a, b) => (b.dark.black > a.dark.black ? b : a));
  return `${intro}${said(worst)} at the most, ${said(reads[reads.length - 1])} open`;
}

/** What's wrong with a hand's reads: its skin drawn black past `BLACK_MOST`, or no skin of it found. */
export function darkProblems(side: Side, reads: { frame: number; dark: SkinDark }[]): string[] {
  if (!reads.length) return [`his ${side} hand's skin was never read off the frame`];
  const unseen = reads.filter((read) => read.dark.pixels === 0);
  if (unseen.length) return [`his ${side} hand changed no pixel as it was hidden at frame ${unseen[0].frame}`];
  const black = reads.filter((read) => read.dark.black > BLACK_MOST);
  if (!black.length) return [];
  const worst = black.reduce((a, b) => (b.dark.black > a.dark.black ? b : a));
  return [`${SKIN_DARK_CANARY.name}: his ${side} hand's skin is drawn black in ${worst.dark.black} of its `
    + `${worst.dark.pixels} pixels at frame ${worst.frame}${whereIn(worst.dark.box)} (${black.length} of `
    + `${reads.length} reads, `
    + `${BLACK_MOST} at the most)`];
}
