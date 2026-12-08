// tools/lab ui `villageMapHeld`: the village's map unfolded in the hero's own hands, through his eyes
// (src/entities/heldMap.ts), read off his rig and the real sheet every other frame from M to open. From the owner, of
// thumbs bowed off the paper and fingers through it: "does this look like normal hands to you? lol ... or more like
// a horror movie ?", and of open hands sliding over a sheet that opened itself: "why are we making up new hands?".
// What it holds, each a thing that was seen wrong on the way:
//  - no finger before the paper: each finger's two outer joints and its tip, seen from his eyes, lie behind whatever
//    leaf they're seen against (a leaf turned back lies deeper than a hand laid in the sheet's plane, and a hand
//    not turned with its leaf stands through the leaf beside it);
//  - no arm at full stretch while its hand is on the sheet: a hand the arm can't take to its hold falls short of
//    it, toward the shoulder, and stands before the paper;
//  - each thumb's tip on the paper's face from the moment his hands have it to the end: seen against a leaf, before
//    it, and no further before it than a thumb is thick (a sheet nothing holds opens itself).
// On a screen whose sheet is too narrow for two hands (a phone held upright) the map opens before his eyes instead,
// and what it holds there is that no hand came to it.
// Run it for each hero (`--class`): their hands and arms differ. Its canary leaves his hands unturned while the
// concertina is closed between them, their fingers through its leaves.
import { mapFitsHands, setVillageMap } from '../../../src/ui/villageMap';
import { leavesShown } from '../../../src/ui/villageMapLeaves';
import { viewMode } from '../../../src/core/renderer';
import { G } from '../../../src/state';
import { Vec3 } from '../../../src/engine/api/index.ts';
import type { Node } from '../../../src/engine/api/index.ts';
import type { Digit, Hand } from '../../../src/entities/models/hands';
import type { Lab, Pictured } from './lab';
import type { TouchFound } from './uiTouch';

/** the canary's problem, and what it plants */
export const VILLAGE_MAP_HELD_CANARY = {
  name: 'before the paper',
  what: 'his hands not turned with the leaves they hold',
};
/** frames for the map to unfold in his hands or fold away (`HELD_TIME` in `ui/villageMap.ts`, and some), between two
 *  reads, and the frame from which his hands are on the sheet (before it they go down for it) */
const HELD_FRAMES = 110;
const READ_EVERY = 2;
const HANDS_ON_FROM = 20;
/** the frames into the unfolding each picture is taken at, and the frame the state stands at for its own picture */
const PICTURED_AT = [24, 36, 48, 58, 64, 70, 110];
const STANDS_AT = 46;
/** most presses of V to reach the view through his eyes, and frames for the camera to glide there */
const VIEW_PRESSES = 3;
const GLIDE = 90;
/** how far before a leaf a finger's middle may be seen (m: the lab's own rounding) and the most of its reach an arm
 *  may be stretched to with its hand on the sheet */
const BEFORE_MOST = 0.001;
const STRETCH_MOST = 0.995;
/** the furthest before the paper a thumb's tip (its bone's end, inside the pad) may be and still lie on it (m) */
const THUMB_OFF = 0.03;
/** the name the sheet's node goes by in his model (`buildSheet` in `ui/villageMapLeaves.ts`) */
const SHEET_NODE = 'village map leaves';

/** A side of him. */
type Side = 'left' | 'right';
const SIDES: Side[] = ['left', 'right'];

/** What one read of his hands on the sheet found. */
interface HeldRead {
  frame: number;
  /** each hand's finger point furthest before the paper: how far (m, negative behind it), and which finger */
  before: Record<Side, { by: number; finger: number }>;
  /** each arm's stretch: its shoulder to its wrist over its bones' lengths */
  stretch: Record<Side, number>;
  /** each thumb's tip: how far before the paper (m), or null where it's seen against none of it */
  thumb: Record<Side, number | null>;
}

const _ray = new Vec3();
const _across = new Vec3();
const _up = new Vec3();
const _normal = new Vec3();
const _hit = new Vec3();

/** The sheet's node in his model: his eyes are at its origin. None while it isn't in his hands. */
function sheetNode(): Node | null {
  let found: Node | null = null;
  G.player.model.root.traverse((node) => {
    if (node.name === SHEET_NODE && node.visible) found = node;
  });
  return found;
}

/** Where a point is seen against a panel: how far along the line of sight the panel is met (the point at 1), and
 *  how far off the panel's plane the point stands on the eye's side (m, negative behind it). */
interface Against {
  met: number;
  off: number;
}

/** Where the point `at` is seen against the panel `corners` from `eye`, or null where the line of sight to it
 *  passes the panel by. */
function againstPanel(eye: Vec3, at: Vec3, corners: Vec3[]): Against | null {
  const [low, lowRight, , upLeft] = corners;
  _ray.subVectors(at, eye);
  _across.subVectors(lowRight, low);
  _up.subVectors(upLeft, low);
  _normal.crossVectors(_across, _up).normalize();
  const facing = _normal.dot(_ray);
  if (Math.abs(facing) < 1e-9) return null;
  const toPlane = _normal.dot(_hit.subVectors(low, eye));
  const met = toPlane / facing;
  if (met <= 0) return null;
  _hit.copy(eye).addScaledVector(_ray, met).sub(low);
  const along = _hit.dot(_across) / _across.lengthSq();
  const high = _hit.dot(_up) / _up.lengthSq();
  if (along < 0 || along > 1 || high < 0 || high > 1) return null;
  return { met, off: Math.abs(toPlane) * (1 - 1 / met) };
}

/** How far before the paper `at` is seen from `eye`: off the plane of the leaf nearest the eye on the line of
 *  sight to it, the one it's seen against or hidden by (m, negative behind it); null against none. A leaf further
 *  off, behind that one, is out of sight there: the half folded up behind the sheet lies behind his fingers till it
 *  falls open. */
function beforePaper(eye: Vec3, at: Vec3, panels: Vec3[][]): number | null {
  let nearest: Against | null = null;
  for (const corners of panels) {
    const against = againstPanel(eye, at, corners);
    if (against && (!nearest || against.met < nearest.met)) nearest = against;
  }
  return nearest ? nearest.off : null;
}

/** A digit's tip in the world: the end of its last bone, which runs down its joint's -y. */
function tipOf(digit: Digit): Vec3 {
  const last = digit.j.length - 1;
  return digit.j[last].localToWorld(new Vec3(0, -digit.len[last], 0));
}

/** The points a finger is read at: its two outer joints and its tip. */
function fingerPoints(finger: Digit): Vec3[] {
  const joints = finger.j.slice(1).map((joint) => joint.getWorldPosition(new Vec3()));
  return [...joints, tipOf(finger)];
}

/** `hand`'s finger point furthest before the paper. */
function fingersBefore(eye: Vec3, hand: Hand, panels: Vec3[][]): { by: number; finger: number } {
  const worst = { by: -Infinity, finger: 0 };
  hand.f.forEach((finger, index) => {
    for (const point of fingerPoints(finger)) {
      const by = beforePaper(eye, point, panels);
      if (by !== null && by > worst.by) Object.assign(worst, { by, finger: index });
    }
  });
  return worst;
}

/** An arm's stretch: its shoulder to its wrist over its two bones' lengths. */
function stretchOf(shoulder: Node, elbow: Node, wrist: Node): number {
  const from = shoulder.getWorldPosition(new Vec3());
  const mid = elbow.getWorldPosition(new Vec3());
  const to = wrist.getWorldPosition(new Vec3());
  return from.distanceTo(to) / (from.distanceTo(mid) + mid.distanceTo(to));
}

/** His hands on the sheet this frame; null while the sheet isn't in them. */
function readHeld(frame: number): HeldRead | null {
  const sheet = sheetNode();
  const panels = leavesShown();
  const model = G.player.model;
  if (!sheet || !panels.length || !model.hands || !model.joints) return null;
  model.root.updateMatrixWorld(true);
  const eye = sheet.getWorldPosition(new Vec3());
  const joints = model.joints;
  const hands = { left: model.hands.L, right: model.hands.R };
  const arms = {
    left: [joints.shoulderL, joints.elbowL, joints.handL],
    right: [joints.shoulderR, joints.elbowR, joints.handR],
  };
  const read = { frame, before: {}, stretch: {}, thumb: {} } as HeldRead;
  for (const side of SIDES) {
    const [shoulder, elbow, wrist] = arms[side];
    read.before[side] = fingersBefore(eye, hands[side], panels);
    read.stretch[side] = stretchOf(shoulder, elbow, wrist);
    read.thumb[side] = beforePaper(eye, tipOf(hands[side].thumb), panels);
  }
  return read;
}

/** The view through his eyes taken as the player takes it (V), glided into: whether it was reached. */
async function throughHisEyes(lab: Lab): Promise<boolean> {
  for (let press = 0; press < VIEW_PRESSES && viewMode() !== 'first'; press++) {
    await lab.step(1, () => ({ keys: ['v'] }));
    await lab.step(2);
  }
  await lab.step(GLIDE);
  return viewMode() === 'first';
}

/** The map put away and taken out again, read every `READ_EVERY` frames till it's open. */
async function heldRead(lab: Lab): Promise<HeldRead[]> {
  setVillageMap(false);
  await lab.step(HELD_FRAMES);
  setVillageMap(true);
  const reads: HeldRead[] = [];
  for (let frame = READ_EVERY; frame <= HELD_FRAMES; frame += READ_EVERY) {
    await lab.step(READ_EVERY);
    const read = readHeld(frame);
    if (read) reads.push(read);
  }
  return reads;
}

const mm = (metres: number): string => `${(metres * 1000).toFixed(0)} mm`;
/** How far before the paper, or behind it, in words. */
const placed = (by: number): string => (by > 0 ? `${mm(by)} before` : `${mm(-by)} behind`);
/** Whether a thumb's tip, `by` before the paper, lies on its face. */
const onFace = (by: number | null): boolean => by !== null && by >= 0 && by <= THUMB_OFF;
const FINGERS = ['first', 'middle', 'ring', 'little'];

/** What's wrong with one hand over the unfolding. */
function handProblems(side: Side, reads: HeldRead[]): string[] {
  const problems: string[] = [];
  const on = reads.filter((read) => read.frame >= HANDS_ON_FROM);
  const before = on.filter((read) => read.before[side].by > BEFORE_MOST);
  if (before.length) {
    const worst = before.reduce((a, b) => (a.before[side].by > b.before[side].by ? a : b));
    const { by, finger } = worst.before[side];
    problems.push(`${VILLAGE_MAP_HELD_CANARY.name}: his ${side} hand's ${FINGERS[finger]} finger is seen ${mm(by)} `
      + `before the paper at frame ${worst.frame} (${before.length} of ${on.length} reads)`);
  }
  const stretched = on.filter((read) => read.stretch[side] > STRETCH_MOST);
  if (stretched.length) {
    problems.push(`his ${side} arm is at full stretch at frame ${stretched[0].frame} (${stretched.length} reads): `
      + 'its hand falls short of its hold');
  }
  const loose = on.filter((read) => !onFace(read.thumb[side]));
  if (loose.length) {
    const first = loose[0];
    const thumb = first.thumb[side];
    const where = thumb === null ? 'off the sheet' : `${placed(thumb)} the paper`;
    const reads = `${loose.length} of ${on.length} reads`;
    problems.push(`his ${side} thumb's tip is ${where} at frame ${first.frame} (${reads}): `
      + 'the hand has let go of its corner');
  }
  return problems;
}

/** what the check says where the sheet is too narrow for his hands */
const NARROW = '  the sheet too narrow on this screen for his two hands: it opens before his eyes';

/** Whether a check's lines say the sheet was too narrow for his hands (its canary has no hold to spoil there). */
export function heldTooNarrow(lines: string[]): boolean {
  return lines.includes(NARROW);
}

/** What the reads say on a screen whose sheet is too narrow for his hands: none should have come to it. */
function narrowFound(reads: HeldRead[]): TouchFound {
  if (!reads.length) return { lines: [NARROW], problems: [] };
  return { lines: [NARROW], problems: ['villageMapHeld: his hands came to a sheet too narrow to hold'] };
}

/** What an unfolding's reads say, and what of it is wrong. */
function heldFound(reads: HeldRead[]): TouchFound {
  if (!mapFitsHands()) return narrowFound(reads);
  if (!reads.length) return { lines: [], problems: ['villageMapHeld: the map never came into his hands'] };
  const problems = SIDES.flatMap((side) => handProblems(side, reads)).map((problem) => `villageMapHeld: ${problem}`);
  const on = reads.filter((read) => read.frame >= HANDS_ON_FROM);
  const lines = SIDES.map((side) => {
    const nearest = Math.max(...on.map((read) => read.before[side].by));
    const stretch = Math.max(...on.map((read) => read.stretch[side]));
    const thumb = reads[reads.length - 1].thumb[side];
    const onPaper = thumb === null ? 'off the sheet' : `${placed(thumb)} the paper`;
    return `  his ${side} hand: its fingers at the nearest ${placed(nearest)} the paper, its arm stretched `
      + `${(stretch * 100).toFixed(1)}% at the most, its thumb's tip ${onPaper} once open`;
  });
  return { lines, problems };
}

/** Through his eyes, the map unfolding in his hands, motion let run, stood half drawn apart. */
export async function openVillageMapHeld(lab: Lab): Promise<void> {
  await lab.reduceMotion(false);
  if (!await throughHisEyes(lab)) throw new Error('lab: villageMapHeld: the view through his eyes wasn\'t reached');
  setVillageMap(false);
  await lab.step(HELD_FRAMES);
  setVillageMap(true);
  await lab.step(STANDS_AT);
}

/** The unfolding in his hands read; with the canary, again with his hands left unturned. */
export async function villageMapHeldCheck(canary: boolean, lab: Lab): Promise<TouchFound> {
  const found = heldFound(await heldRead(lab));
  if (!canary) return found;
  if (!window.__tune || !window.__tuned) throw new Error('lab: villageMapHeld: this game can\'t be tuned');
  const kept = window.__tuned('mapHold.turned');
  window.__tune('mapHold.turned', [0]);
  const planted = heldFound(await heldRead(lab));
  window.__tune('mapHold.turned', kept);
  return { lines: found.lines, problems: [...found.problems, ...planted.problems] };
}

/** The unfolding in his hands pictured at its moments, the whole screen. */
export async function villageMapHeldPictures(lab: Lab): Promise<Pictured[]> {
  setVillageMap(false);
  await lab.step(HELD_FRAMES);
  setVillageMap(true);
  const pictured: Pictured[] = [];
  let frame = 0;
  for (const at of PICTURED_AT) {
    await lab.step(at - frame);
    frame = at;
    pictured.push(await lab.screen(`in his hands, frame ${at}`));
  }
  return pictured;
}

/** The map put away, the view from above again, and motion reduced again. */
export async function closeVillageMapHeld(lab: Lab): Promise<void> {
  setVillageMap(false);
  await lab.step(HELD_FRAMES);
  for (let press = 0; press < VIEW_PRESSES && viewMode() !== 'top'; press++) {
    await lab.step(1, () => ({ keys: ['v'] }));
    await lab.step(2);
  }
  await lab.step(GLIDE);
  await lab.reduceMotion(true);
}
