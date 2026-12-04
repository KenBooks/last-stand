// `lab village`'s fires after a column (from play: "hall torches briefly disappear after going behind a column, they
// show up 1-2sec after", "big torches too", "braziers"): in the hall at night over his shoulder, he stands with a
// column between him and the camera till it's thinned, then steps out into the aisle; every frame after, each fire's
// flame that shows once all has settled must show. He walks there and back, as a player does (put there, the
// camera's cut left nothing of the column's fade to read). A flame is read by its bright pixels inside its box on
// the screen, and only a box wholly in the frame and with no column or the hero before it: one cut by the frame's
// edge read the bright wall it lit, and hidden it read as lit; a column passing before a torch as the camera swings
// round after him is no fault. Judged against each flame's fewest settled over `READ_FRAMES`, and gone only when
// dark for `GONE_FRAMES` running (the fault lasts a second or two; a single frame read at a flicker's lull, its
// flame plain in the picture, is none). A pipeline first asked for there is a fault too: a player's frames leave its
// draws out while it compiles, which the lab's `atOnce` never does. `canary` hides the brightest flame for a
// stretch of those frames.
import { Box3, Mesh, Ray, Vec3 } from './sceneApi.ts';
import type { Lab, Pictured } from './lab';
import { G } from '../../../src/state';
import { holdHour } from '../../../src/game/clock';
import { faceCamera, viewMode } from '../../../src/core/renderer';
import { HALL, TERRACE } from '../../../src/data/village';
import { groundHeight } from '../../../src/world/ground';
import { ROOM_COLUMNS } from '../../../src/world/village';
import { drawFrame, topLight, type Canvas } from './light';
import { viewBy } from './villageHallCull';
import type { LightsChecked } from './villageLights';
import { PIPELINES_ASKED } from '../../../src/engine/pipelinesAside';

/** the frames he's given to walk behind the column, and then the column to thin, and all to settle before */
const WALK_FRAMES = 120;
const THINNED = 120;
const SETTLED = 300;
/** the frames read after he steps out (2.5 s), and from which frame a fire must show (the first few: the camera's
 *  own glide to his new stand) */
const READ_FRAMES = 150;
const FROM_FRAME = 4;
/** how far in front of the column he stands, the column read (its z), and where in the aisle he steps out to; both
 *  looking down the hall */
const BEFORE_COLUMN = 1;
const COLUMN_Z = HALL.columnZ[1];
const AISLE_Z = HALL.columnZ[0] - 1.5;
const LOOKING_IN = Math.PI;
/** a pixel of a flame (its brightest channel, of white), the least of them a box must keep settled to count as a
 *  fire shown, and the least share of its fewest settled it must keep in every frame read */
const FLAME_PIXEL = 0.45;
const SHOWN_PIXELS = 12;
const LEAST_KEPT = 0.35;
/** the frames running a flame must stay dark to count as gone, and the furthest he may end off the aisle's stand (m) */
const GONE_FRAMES = 6;
const ARRIVED = 0.3;
/** the hero's box round where he stands, as it hides a flame: its half side and its height (m) */
const HIS_HALF = 0.45;
const HIS_HEIGHT = 1.9;
/** how far short of a flame's middle a thing must stand to hide it (m): its box reaches out round it */
const HIDES_SHORT = 0.3;
/** the frames of the read the canary hides its flame for (once he is back in the aisle) */
const CANARY_FRAMES = [80, 120];

/** A fire's flame and its box's corners in the world (the flame burns somewhere in the box: its middle may be the
 *  air over a low flame). */
export interface Flame { mesh: Mesh; corners: Vec3[] }

/** The eight corners of a flame's box, in the world. */
function cornersOf(mesh: Mesh): Vec3[] {
  mesh.geometry.computeBoundingBox();
  const { min, max } = mesh.geometry.boundingBox!;
  mesh.updateWorldMatrix(true, false);
  const corners: Vec3[] = [];
  for (const x of [min.x, max.x]) {
    for (const y of [min.y, max.y]) {
      for (const z of [min.z, max.z]) corners.push(new Vec3(x, y, z).applyMatrix4(mesh.matrixWorld));
    }
  }
  return corners;
}

/** Every fire's flame shown in the world. */
export function flames(): Flame[] {
  const found: Flame[] = [];
  G.scene.traverseVisible((node) => {
    if (!node.userData.fireFlames) return;
    const mesh = node as Mesh;
    found.push({ mesh, corners: cornersOf(mesh) });
  });
  return found;
}

/** The middle of a flame's box. */
export function middleOf(flame: Flame): Vec3 {
  const sum = new Vec3();
  for (const corner of flame.corners) sum.add(corner);
  return sum.multiplyScalar(1 / flame.corners.length);
}

/** Whether nothing solid stands between the camera and `flame`'s middle: a column of the hall's room (thinned or not)
 *  or the hero. As the camera follows him round the hall a column or his body passes before a flame: no fault. */
function inPlainSight(flame: Flame): boolean {
  const camera = G.camera.getWorldPosition(new Vec3());
  const middle = middleOf(flame);
  const far = camera.distanceTo(middle) - HIDES_SHORT;
  const ray = new Ray(camera, middle.clone().sub(camera).normalize());
  const at = G.player.pos;
  const him = new Box3(
    new Vec3(at.x - HIS_HALF, at.y, at.z - HIS_HALF), new Vec3(at.x + HIS_HALF, at.y + HIS_HEIGHT, at.z + HIS_HALF),
  );
  const hit = new Vec3();
  return [...ROOM_COLUMNS, him].every((box) => !ray.intersectBox(box, hit) || camera.distanceTo(hit) > far);
}

/** A box of the canvas's pixels, bottom-up as it reads. */
export interface PixelBox { left: number; right: number; bottom: number; top: number }

/** Where `corners` fall on `canvas`, or null unless all of them are in front of the camera and in the frame. */
export function onCanvas(canvas: Canvas, corners: Vec3[]): PixelBox | null {
  const box = { left: Infinity, right: -Infinity, bottom: Infinity, top: -Infinity };
  for (const corner of corners) {
    const place = corner.clone().project(G.camera);
    if (place.z > 1 || Math.abs(place.x) > 1 || Math.abs(place.y) > 1) return null;
    const x = ((place.x + 1) / 2) * (canvas.width - 1);
    const y = ((place.y + 1) / 2) * (canvas.height - 1);
    box.left = Math.min(box.left, Math.floor(x));
    box.right = Math.max(box.right, Math.ceil(x));
    box.bottom = Math.min(box.bottom, Math.floor(y));
    box.top = Math.max(box.top, Math.ceil(y));
  }
  return box;
}

/** How many of a flame's pixels in `canvas` are bright as a flame, or null where its box isn't wholly in the frame. */
function flamePixels(canvas: Canvas, flame: Flame): number | null {
  const box = onCanvas(canvas, flame.corners);
  if (!box) return null;
  let count = 0;
  for (let py = box.bottom; py <= box.top; py++) {
    for (let px = box.left; px <= box.right; px++) {
      if (topLight(canvas, (py * canvas.width + px) * 4) > FLAME_PIXEL) count++;
    }
  }
  return count;
}

/** The hero stood at (x, z) looking down the hall, the camera turned behind him. */
function stand(x: number, z: number): void {
  G.player.walkTo = null;
  G.player.place(new Vec3(x, groundHeight(x, z), z), LOOKING_IN);
  faceCamera(LOOKING_IN);
}

/** A stretch of frames a flame stayed dark through: the flame, its first frame and how many. */
interface DarkRun { flame: number; from: number; frames: number }

/** The flames read from the aisle once all has settled: each one's fewest bright pixels over `READ_FRAMES` (a flame
 *  flickers: read at one frame, a lull read as gone in a third of the frames after, column or none), and which count
 *  as shown. */
interface Settled { pixels: (number | null)[]; shown: number[] }

/** The flames as the aisle shows them settled, frame by frame. */
async function readSettled(lab: Lab, all: Flame[]): Promise<Settled> {
  const pixels: (number | null)[] = all.map(() => Infinity);
  for (let frame = 1; frame <= READ_FRAMES; frame++) {
    await lab.step(1);
    const canvas = drawFrame(lab);
    all.forEach((flame, k) => {
      const now = flamePixels(canvas, flame);
      pixels[k] = now === null || pixels[k] === null ? null : Math.min(pixels[k]!, now);
    });
  }
  const shown = all.map((_, k) => k).filter((k) => (pixels[k] ?? 0) >= SHOWN_PIXELS);
  return { pixels, shown };
}

/** The frames after he steps out of the column into the aisle, each one's flames left dark; the canary's hidden. */
async function readStepOut(lab: Lab, all: Flame[], settled: Settled, canary: boolean): Promise<DarkRun[]> {
  const brightest = settled.shown.reduce((most, k) => (settled.pixels[k]! > settled.pixels[most]! ? k : most));
  const planted = all[brightest].mesh;
  const runs: DarkRun[] = [];
  const running = new Map<number, DarkRun>();
  try {
    for (let frame = 1; frame <= READ_FRAMES; frame++) {
      planted.visible = !(canary && frame >= CANARY_FRAMES[0] && frame < CANARY_FRAMES[1]);
      await lab.step(1);
      const canvas = drawFrame(lab);
      if (frame < FROM_FRAME) continue;
      // (a flame out of the frame, or partly, as the camera swings round after him, is no fault)
      const dark = settled.shown.filter((k) => {
        const now = flamePixels(canvas, all[k]);
        return now !== null && inPlainSight(all[k]) && now / settled.pixels[k]! < LEAST_KEPT;
      });
      for (const k of settled.shown) {
        const run = running.get(k);
        if (!dark.includes(k)) running.delete(k);
        else if (run) run.frames++;
        else {
          const begun = { flame: k, from: frame, frames: 1 };
          running.set(k, begun);
          runs.push(begun);
        }
      }
    }
  } finally {
    planted.visible = true;
  }
  return runs.filter((run) => run.frames >= GONE_FRAMES);
}

/** Behind a column till it's thinned, then out in the aisle: no fire's flame gone in any frame after. */
export async function firesAfterColumn(lab: Lab, canary: boolean): Promise<LightsChecked> {
  const kept = viewMode();
  holdHour(0);
  try {
    await viewBy(lab, 'third');
    // (the reading settled first, to know which fires show from the aisle at all)
    stand(TERRACE.x, AISLE_Z);
    await lab.step(SETTLED);
    const all = flames();
    if (!all.length) throw new Error('lab: village: no fire\'s flame in the hall');
    const settled = await readSettled(lab, all);
    const shot: Pictured = await lab.screen('from the aisle, settled', []);
    if (!settled.shown.length) {
      const most = Math.max(0, ...settled.pixels.map((count) => count ?? 0));
      const none = `fires after a column: no fire shows from the aisle (the most bright pixels a flame kept: ${most})`;
      return { lines: [none], problems: [none], caught: canary ? false : null, moments: [shot] };
    }
    // (behind a column, the camera past it, till it's thinned; then out into the aisle)
    const askedFrom = PIPELINES_ASKED.length;
    G.player.walkTo = new Vec3(TERRACE.x + HALL.columnX, 0, COLUMN_Z - BEFORE_COLUMN);
    await lab.step(WALK_FRAMES);
    G.player.walkTo = null;
    await lab.step(THINNED);
    const behind: Pictured = await lab.screen('behind a column, thinned', []);
    G.player.walkTo = new Vec3(TERRACE.x, 0, AISLE_Z);
    const gone = await readStepOut(lab, all, settled, canary);
    const away = Math.hypot(G.player.pos.x - TERRACE.x, G.player.pos.z - AISLE_Z);
    if (away > ARRIVED) throw new Error(`lab: village: he ended ${away.toFixed(2)} m off the aisle's stand`);
    const asked = PIPELINES_ASKED.slice(askedFrom).map((one) => one.what);
    const said = gone.map((run) => `flame ${run.flame} from frame ${run.from} for ${run.frames}`).join(', ');
    const line = `fires after a column thinned: ${settled.shown.length} of ${all.length} flames shown whole from the `
      + `aisle; gone for ${GONE_FRAMES} frames or more after he walked out: ${said || 'none'}; pipelines first `
      + `asked for there: ${asked.length ? asked.join(', ') : 'none'}`;
    const failed = gone.length > 0 || asked.length > 0;
    if (canary) return { lines: [line], problems: [], caught: gone.length > 0, moments: [] };
    return { lines: [line], problems: failed ? [line] : [], caught: null, moments: [shot, behind] };
  } finally {
    G.player.walkTo = null;
    holdHour(null);
    faceCamera(0);
    await viewBy(lab, kept);
  }
}
