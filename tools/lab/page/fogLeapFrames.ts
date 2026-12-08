// `lab village`'s fog walk pictured (`villageFog.ts`'s `fogHoldsSteady`): the walk played again from its stand, and
// the frame before the place that leapt most, the frame it leapt in and the frame after, as the player sees them
// from above, the place ringed. A leap is a number until it's seen: these are what a choice of the fog's look is
// made by (from the owner, of the grown village's far corners: "Make the sheets").
import { Vec3 } from './sceneApi.ts';
import type { Lab, Pictured, Tile } from './lab';
import { G } from '../../../src/state';
import * as renderer from '../../../src/core/renderer';
import { seenShareAt } from '../../../src/core/sight';
import { groundHeight } from '../../../src/world/ground';
import { canvasOf, readOpaque } from './pixels';

/** the ring round the place on the picture: its radius and line (css px) and its colour */
const RING = { radius: 26, line: 3, colour: '#ff2bd6' };

/** The walk as `fogHoldsSteady` walked it: its stand made again, and the input of each of its frames. */
export interface Walk {
  /** the hero stood where the walk began, settled */
  stand: () => Promise<void>;
  /** each frame's input as he walks */
  input: () => { keys: string[] };
}

/** The place that leapt most, and the frame of the walk it leapt in (0 the walk's first). */
export interface Leap {
  spot: [number, number];
  frame: number;
}

/** The frame drawn now by the game's camera, whole, read off the engine's canvas. */
function frameNow(lab: Lab): ImageData {
  const drawing = lab.drawing;
  lab.drawing = true;
  try {
    renderer.render();
  } finally {
    lab.drawing = drawing;
  }
  return readOpaque({ left: 0, top: 0, width: innerWidth, height: innerHeight });
}

/** Where `spot` stands on the screen, as shares of its width and height from its top left (0 to 1 inside it);
 *  `y` its ground's height where it's known. */
function screenShare([x, z]: [number, number], y = groundHeight(x, z)): { across: number; down: number } {
  const projected = scratchPlace.set(x, y, z).project(G.camera);
  return { across: (projected.x + 1) / 2, down: (1 - projected.y) / 2 };
}

/** the place projected, kept: every place round him is read each frame of the walk */
const scratchPlace = new Vec3();

/** Whether `spot`, its ground at `y`, stands on the screen now. */
export function onScreen(spot: [number, number], y: number): boolean {
  const { across, down } = screenShare(spot, y);
  return across >= 0 && across <= 1 && down >= 0 && down <= 1;
}

/** Where `spot` stands on the screen, said: inside it, or off it and how far past its edge. */
function placeSaid(spot: [number, number]): string {
  const { across, down } = screenShare(spot);
  const percent = (share: number): string => `${Math.round(share * 100)}%`;
  const inside = across >= 0 && across <= 1 && down >= 0 && down <= 1;
  return `${inside ? 'on the screen' : 'off the screen'} at ${percent(across)} across, ${percent(down)} down`;
}

/** `image` as a picture named `view`, a ring round where `spot` stands on the screen. */
function ringedTile(image: ImageData, view: string, spot: [number, number]): Tile {
  const canvas = canvasOf(image);
  const context = canvas.getContext('2d')!;
  const { across, down } = screenShare(spot);
  const scale = image.width / innerWidth;
  context.strokeStyle = RING.colour;
  context.lineWidth = RING.line * scale;
  context.beginPath();
  const centreX = across * image.width;
  const centreY = down * image.height;
  context.arc(centreX, centreY, RING.radius * scale, 0, Math.PI * 2);
  context.stroke();
  return { view, png: canvas.toDataURL('image/png'), width: canvas.width, height: canvas.height };
}

/** The walk played again up to `leap`'s frame: the frames before, of and after it pictured, each with the place's
 *  share of being seen as the replay read it (`shares` the first walk's, to say the replay is the same walk). */
export async function leapPictured(lab: Lab, walk: Walk, leap: Leap, shares: number[]): Promise<Pictured> {
  const [x, z] = leap.spot;
  await walk.stand();
  if (leap.frame > 0) await lab.step(leap.frame, walk.input);
  const tiles: Tile[] = [];
  const read: string[] = [];
  let place = '';
  const names = ['before', 'leap', 'after'];
  for (const [i, name] of names.entries()) {
    if (i > 0) await lab.step(1, walk.input);
    tiles.push(ringedTile(frameNow(lab), name, leap.spot));
    if (name === 'leap') place = placeSaid(leap.spot);
    read.push(`${name} ${seenShareAt(x, z).toFixed(2)}`);
  }
  const first = [-1, 0, 1].map((at) => shares[leap.frame + at]?.toFixed(2) ?? '-').join(' ');
  const notes = [
    `frame ${leap.frame} of the walk, the place (${x.toFixed(0)}, ${z.toFixed(0)}) ${place}`,
    `its share seen: ${read.join(', ')}`,
    `(the walk read ${first})`,
  ];
  return { label: "the fog's biggest leap in a frame", tiles, notes };
}
