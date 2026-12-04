// `lab village`'s what blends behind a column's ghost (from play: "column disappears briefly, when behind other
// columns... fire disappears too"): in the hall at night over his shoulder he waits in the aisle, where no column hides
// him, till the columns stand whole, then stands down a room column's row from it, the camera behind him by the
// column, so it's the column that hides him and fades to its ghost. What's drawn blended after it and stands behind it
// must show through it from the fade's first frames on: a bright marker of the lab's own, put on the camera's line
// through the column past it, and every flame whose line from the camera passes through the column alone. Each is
// read by the pixels round it changed with it shown and taken out, through the columns and with them taken out, at one
// moment of the game. A column's depth written where it's thinned hides them all, which no picture of a column alone
// shows: the room's columns are merged by material, so a far column hidden so is drawn in the same mesh as the ghost
// and can't be taken out alone, and the marker and the flames stand for it. `canary` has the columns write their
// depth throughout.
import { Box3, type Material, Mesh, NormalBlending, Ray, shapes, UnlitMaterial, Vec3 } from './sceneApi.ts';
import type { Lab, Pictured } from './lab';
import { G } from '../../../src/state';
import { holdHour } from '../../../src/game/clock';
import { faceCamera, viewMode } from '../../../src/core/renderer';
import { inHallColumn } from '../../../src/core/seeThrough';
import { TERRACE } from '../../../src/data/village';
import { groundHeight } from '../../../src/world/ground';
import { ROOM_COLUMNS } from '../../../src/world/village';
import { drawFrame, type Canvas } from './light';
import { drawnWhole } from './gpuTurns';
import { viewBy } from './villageHallCull';
import type { LightsChecked } from './villageLights';
import { flames, middleOf, onCanvas, type Flame, type PixelBox } from './villageFiresAfterColumn';

/** the frames he waits in the aisle for the columns to stand whole again (the game eases them back in about 1.5 s) */
const CLEARED = 120;
/** the frames after he steps beside a column that it's read at: through its fade to its ghost (eased to 0.4 in about
 *  a second; from play, what's behind vanishes "briefly") and once it has settled */
const READ_AT = [3, 9, 15, 21, 27, 33, 180];
/** how far down the row from a room column's middle he stands, the camera behind him by it (m) */
const DOWN_ROW = 1.2;
/** the heights over the terrace the marker's line crosses the column at, tried from the lowest: the first on the
 *  screen that his body leaves clear (m) */
const MARKER_LOWEST = 0.4;
const MARKER_HIGHEST = 4;
const MARKER_STEP = 0.3;
/** how far in from the screen's edges the marker must stand (of its half width and height) */
const ON_SCREEN = 0.85;
/** how far past the column's middle along the camera's line the marker stands (m), and its size (m) */
const MARKER_PAST = 2.4;
const MARKER_SIZE = 0.3;
/** how far round a thing's middle on the screen it's read (px), and how much a pixel must change to count (of white,
 *  its channels' mean) */
const READ_ROUND = 6;
const CHANGED = 0.02;
/** the least share of what a thing behind the column changes with the columns taken out that must change through
 *  its ghost, and the least it must change alone to be read (px) */
const LEAST_SHOWN = 0.25;
const LEAST_ALONE = 6;
/** the hero's box round where he stands, as it hides what's past him: its half side and its height (m) */
const HIS_HALF = 0.45;
const HIS_HEIGHT = 1.9;

/** One room column he stands down the row from, and the way he looks (on down the row, into the hall). */
interface Stand { column: Box3; x: number; z: number; facing: number; name: string }

/** Down each room column's row from it, into the hall, looking on along the row. */
function stands(): Stand[] {
  return ROOM_COLUMNS.map((column) => {
    const middle = column.getCenter(new Vec3());
    const name = `${DOWN_ROW} m in from the column at ${middle.x.toFixed(1)}, ${middle.z.toFixed(1)}`;
    return { column, x: middle.x, z: middle.z - DOWN_ROW, facing: Math.PI, name };
  });
}

/** Him stood at (x, z) looking `facing`, the camera turned behind him. */
function standAt(x: number, z: number, facing: number): void {
  G.player.walkTo = null;
  G.player.place(new Vec3(x, groundHeight(x, z), z), facing);
  faceCamera(facing);
}

/** His box where he stands now, from his feet (or the terrace, which he stands on) up. */
function hisBox(): Box3 {
  const at = G.player.pos;
  const top = Math.max(at.y, TERRACE.high) + HIS_HEIGHT;
  return new Box3(new Vec3(at.x - HIS_HALF, at.y, at.z - HIS_HALF), new Vec3(at.x + HIS_HALF, top, at.z + HIS_HALF));
}

/** Whether the camera's line to `point` passes through `column` before it, and through no other room column nor him. */
function behindOnly(point: Vec3, column: Box3): boolean {
  const camera = G.camera.getWorldPosition(new Vec3());
  const far = camera.distanceTo(point);
  const ray = new Ray(camera, point.clone().sub(camera).normalize());
  const hit = new Vec3();
  const meets = (box: Box3): boolean => ray.intersectBox(box, hit) !== null && camera.distanceTo(hit) < far;
  if (!meets(column)) return false;
  return !meets(hisBox()) && ROOM_COLUMNS.every((other) => other === column || !meets(other));
}

/** Whether `point` is in front of the camera and well inside the screen. */
function onScreen(point: Vec3): boolean {
  const place = point.clone().project(G.camera);
  return place.z < 1 && Math.abs(place.x) < ON_SCREEN && Math.abs(place.y) < ON_SCREEN;
}

/** Where the marker stands: on the camera's line through the column past it, at the lowest height on the screen his
 *  body leaves clear, or null if none. */
function markerPlace(column: Box3): Vec3 | null {
  const camera = G.camera.getWorldPosition(new Vec3());
  const middle = column.getCenter(new Vec3());
  for (let height = MARKER_LOWEST; height <= MARKER_HIGHEST; height += MARKER_STEP) {
    const through = new Vec3(middle.x, TERRACE.high + height, middle.z);
    const way = through.clone().sub(camera).normalize();
    const place = through.addScaledVector(way, MARKER_PAST);
    if (onScreen(place) && behindOnly(place, column)) return place;
  }
  return null;
}

/** The pixels round `point` on the screen, or null where it's off it. */
function boxRound(canvas: Canvas, point: Vec3): PixelBox | null {
  const place = point.clone().project(G.camera);
  if (place.z > 1 || Math.abs(place.x) > 1 || Math.abs(place.y) > 1) return null;
  const x = Math.round(((place.x + 1) / 2) * (canvas.width - 1));
  const y = Math.round(((place.y + 1) / 2) * (canvas.height - 1));
  return {
    left: Math.max(0, x - READ_ROUND), right: Math.min(canvas.width - 1, x + READ_ROUND),
    bottom: Math.max(0, y - READ_ROUND), top: Math.min(canvas.height - 1, y + READ_ROUND),
  };
}

/** How many of `box`'s pixels differ between two frames. */
function changedPixels(shown: Canvas, without: Canvas, box: PixelBox): number {
  let changed = 0;
  for (let py = box.bottom; py <= box.top; py++) {
    for (let px = box.left; px <= box.right; px++) {
      const at = (py * shown.width + px) * 4;
      let apart = 0;
      for (let part = 0; part < 3; part++) apart += Math.abs(shown.pixels[at + part] - without.pixels[at + part]);
      if (apart / 3 > CHANGED) changed++;
    }
  }
  return changed;
}

/** The room columns' meshes shown now (merged by material across the room). */
function columnMeshes(): Mesh[] {
  const found: Mesh[] = [];
  G.scene.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh || !mesh.visible || Array.isArray(mesh.material)) return;
    if (inHallColumn(mesh.material)) found.push(mesh);
  });
  return found;
}

/** The columns as the canary leaves them: writing their depth however thinned, as the first fix of the play report
 *  made them (the brazier behind one went with it). Returns what puts them back. */
function plantDepth(columns: Mesh[]): () => void {
  const kept = columns.map((mesh) => (mesh.material as Material).depthWrite);
  for (const mesh of columns) (mesh.material as Material).depthWrite = true;
  return () => columns.forEach((mesh, index) => {
    (mesh.material as Material).depthWrite = kept[index];
  });
}

/** How many pixels in `box` a thing changes, shown and taken out by `show`, drawn as the frame is. */
function changedBy(lab: Lab, show: (shown: boolean) => void, box: (canvas: Canvas) => PixelBox | null): number | null {
  show(true);
  const shown = drawFrame(lab);
  show(false);
  const without = drawFrame(lab);
  show(true);
  const read = box(shown);
  return read ? changedPixels(shown, without, read) : null;
}

/** What a thing behind the column changes on the screen: through the columns, and with them taken out (pixels). */
interface Seen { through: number; alone: number }

/** What a thing changes through the columns against what it changes with them taken out, or null off the screen. */
function throughAndAlone(
  lab: Lab, show: (shown: boolean) => void, box: (canvas: Canvas) => PixelBox | null, canary: boolean,
): Seen | null {
  const columns = columnMeshes();
  const putBack = canary ? plantDepth(columns) : () => {};
  const through = changedBy(lab, show, box);
  putBack();
  for (const mesh of columns) mesh.visible = false;
  const alone = changedBy(lab, show, box);
  for (const mesh of columns) mesh.visible = true;
  if (through === null || alone === null) return null;
  return { through, alone };
}

/** What one read at a stand found: the marker and each flame behind the column. */
interface Read { where: string; seen: { what: string; seen: Seen }[] }

/** The marker and the flames behind `stand`'s column, each read through its ghost and with the columns taken out. */
async function readBehind(lab: Lab, stand: Stand, marker: Mesh, canary: boolean): Promise<Read> {
  const read: Read = { where: stand.name, seen: [] };
  const place = markerPlace(stand.column);
  if (place) {
    marker.position.copy(place);
    marker.updateMatrixWorld();
    marker.visible = true;
    await drawnWhole(() => drawFrame(lab));
    const show = (shown: boolean): void => {
      marker.visible = shown;
    };
    const seen = throughAndAlone(lab, show, (canvas) => boxRound(canvas, place), canary);
    marker.visible = false;
    if (seen) read.seen.push({ what: 'the marker past the column', seen });
  }
  const behind = flames().filter((flame: Flame) => behindOnly(middleOf(flame), stand.column));
  for (const flame of behind) {
    const show = (shown: boolean): void => {
      flame.mesh.visible = shown;
    };
    const seen = throughAndAlone(lab, show, (canvas) => onCanvas(canvas, flame.corners), canary);
    const middle = middleOf(flame);
    const what = `the flame at ${middle.x.toFixed(1)}, ${middle.y.toFixed(1)}, ${middle.z.toFixed(1)}`;
    if (seen) read.seen.push({ what, seen });
  }
  return read;
}

/** The marker: a small bright box drawn blended, as what's drawn after the columns is. */
function makeMarker(): Mesh {
  const material = new UnlitMaterial({
    color: 0xff00ff, transparent: true, opacity: 1, blending: NormalBlending, depthWrite: false,
  });
  const marker = new Mesh(shapes.box(MARKER_SIZE, MARKER_SIZE, MARKER_SIZE), material);
  marker.visible = false;
  return marker;
}

/** A thing behind the column shown too little, and the line that says so. */
interface Fault { what: string; line: string }

/** A read's faults: what behind the column shows too little through its ghost, of what it shows with the columns
 *  taken out. */
function faultsOf(read: Read, frame: number): Fault[] {
  const faults: Fault[] = [];
  for (const { what, seen } of read.seen) {
    if (seen.alone < LEAST_ALONE || seen.through >= seen.alone * LEAST_SHOWN) continue;
    const line = `${read.where}, frame ${frame}: ${what} ${seen.through} of its ${seen.alone} pixels shown`;
    faults.push({ what, line });
  }
  return faults;
}

/** The moment pictured with the marker shown, and again with the room columns taken out: what should show. */
async function pictureBothWays(lab: Lab, fault: string, marker: Mesh): Promise<Pictured[]> {
  marker.visible = true;
  const shown = await lab.screen(fault, []);
  const columns = columnMeshes();
  for (const mesh of columns) mesh.visible = false;
  const without = await lab.screen('the same moment, the room columns taken out', []);
  for (const mesh of columns) mesh.visible = true;
  marker.visible = false;
  return [shown, without];
}

/** What one stand found: the things read behind its column, and the faults (each thing once, its frames after). */
interface StandRead { read: number; faults: Fault[] }

/** From the aisle, the columns whole, to `stand`, reading what's behind its column as it fades to its ghost. */
async function readStand(lab: Lab, stand: Stand, marker: Mesh, canary: boolean): Promise<StandRead> {
  standAt(TERRACE.x, stand.z, stand.facing);
  await lab.step(CLEARED);
  standAt(stand.x, stand.z, stand.facing);
  const found: StandRead = { read: 0, faults: [] };
  let frame = 0;
  for (const at of READ_AT) {
    await lab.step(at - frame);
    frame = at;
    const behind = await readBehind(lab, stand, marker, canary);
    found.read += behind.seen.filter(({ seen }) => seen.alone >= LEAST_ALONE).length;
    for (const fault of faultsOf(behind, frame)) {
      const before = found.faults.findIndex((earlier) => earlier.what === fault.what);
      if (before < 0) found.faults.push(fault);
      else found.faults[before].line += `, ${frame}`;
    }
  }
  return found;
}

/** Down each room column's row, what blends behind its ghost shows through it from its fade's first frames. */
export async function ghostShowsBehind(lab: Lab, canary: boolean): Promise<LightsChecked> {
  const kept = viewMode();
  const marker = makeMarker();
  G.scene.add(marker);
  holdHour(0);
  const faults: string[] = [];
  const moments: Pictured[] = [];
  let read = 0;
  const all = stands();
  try {
    await viewBy(lab, 'third');
    for (const stand of all) {
      const found = await readStand(lab, stand, marker, canary);
      read += found.read;
      faults.push(...found.faults.map((fault) => fault.line));
      const first = found.faults[0]?.line;
      if (first && !moments.length && !canary) moments.push(...await pictureBothWays(lab, first, marker));
    }
  } finally {
    G.scene.remove(marker);
    marker.geometry.dispose();
    (marker.material as UnlitMaterial).dispose();
    G.player.walkTo = null;
    holdHour(null);
    faceCamera(0);
    await viewBy(lab, kept);
  }
  if (!read) throw new Error('lab: village: nothing stood behind a column\'s ghost at any stand');
  const line = `what blends behind a column's ghost, at ${all.length} stands as it fades (frames ${READ_AT.join(', ')}): `
    + `${read} reads of things behind it (markers and flames), ${faults.length} not shown through it`
    + (faults.length ? ` (${faults.slice(0, 4).join('; ')})` : '');
  if (canary) return { lines: [line], problems: [], caught: faults.length > 0, moments: [] };
  return { lines: [line], problems: faults.length ? [line] : [], caught: null, moments };
}
