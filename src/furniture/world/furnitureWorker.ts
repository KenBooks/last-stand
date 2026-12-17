// The page's side of the furniture's worker (furniture/world/furnitureBuild.worker.ts): the Homestead's placed designs asked
// for as the hero holds its door (furniture/game/furnitureAhead.ts), each made again on the page from its pack as its piece is
// first placed (`takeBuilt`, from furniture/world/joinery/joinery.ts's `unpack`: a few ms, where its build was 40 to 80), and the
// moving ones (the birds, the fountains) posed by the worker for their ages, a frame behind. Where the worker can't
// build one (it failed to load, a design threw there) the page builds it as before.
import type { Design } from '../data/joinery';
import { Node } from '../../engine/api/index.ts';
import type { FurnitureAsk, FurnitureTold } from './furnitureBuild.worker';
import type { PackedPiece } from './furniturePack';
import { receivePictures, unpackPiece } from './furnitureUnpack';
import type { Animate } from './joinery/joinery';

/** whether pieces are built by the worker (off: the page builds each as its piece is placed, a harness's canary) */
export const FURNITURE_WORKER = { on: true };

/** each piece the worker sent, as it came (ms its build took there, or its read back): a harness's read */
export const WORKER_BUILT: { id: Design; ms: number; kept: boolean; spent: Record<string, number> }[] = [];

/** a piece arrived: its pack, its moving parts by index, and whether its pictures are made yet */
interface Arrived { packed: PackedPiece; moving: number[]; pictured: boolean }

let worker: Worker | null = null;
/** the worker failed to load: every piece is the page's to build */
let broken = false;
const asked = new Set<Design>();
const arrived = new Map<Design, Arrived>();
const failed = new Set<Design>();
/** each piece made again on the page (`takeBuilt`): decided, though no longer in `arrived` (waited on as still coming,
 *  a second wait on it, the Homestead's door after a lab's first, never ended) */
const taken = new Set<Design>();
/** a moving piece taken: its design, its latest pose, the age it was last asked at and whether it was shown since */
interface Posed { id: Design; pose: Float32Array | null; age: number; shown: boolean }
/** each moving piece taken, by the piece and not its design: a harness takes a design again (`askAgain`), and keyed
 *  by it, the first piece taken, standing in the Homestead, was never asked for a pose again and stood still */
const posed = new Set<Posed>();
/** the pieces the pose under way was asked for, in the order the worker answers them */
let askedPoses: Posed[] = [];
/** a pose asked and not yet answered: one at a time, the latest ages each */
let posing = false;
let poseWanted = false;
/** what waits for a piece to be decided (arrived and pictured, or failed) */
let waiters: (() => void)[] = [];

const decided = (id: Design): boolean => broken || failed.has(id) || taken.has(id) || !!arrived.get(id)?.pictured;

function tell(): void {
  const waiting = waiters;
  waiters = [];
  for (const wake of waiting) wake();
}

function told(event: MessageEvent<FurnitureTold>): void {
  const message = event.data;
  if ('built' in message) {
    const piece: Arrived = { packed: message.packed, moving: message.moving, pictured: false };
    arrived.set(message.built, piece);
    WORKER_BUILT.push({ id: message.built, ms: message.ms, kept: message.kept, spent: message.spent });
    void receivePictures(message.packed.pictures).then(() => {
      piece.pictured = true;
      tell();
    }, (error: unknown) => {
      console.warn(`furniture: ${message.built}'s pictures`, error);
      failed.add(message.built);
      tell();
    });
  } else if ('poses' in message) {
    message.poses.forEach(([, pose], k) => {
      const piece = askedPoses[k];
      if (piece && pose.length) piece.pose = pose;
    });
    posing = false;
    if (poseWanted) askPoses();
  } else {
    console.warn(`furniture's worker: ${message.failed ?? 'a pose'} failed`, message.error);
    if (message.failed) failed.add(message.failed);
    // (a pose that failed is answered all the same: left asked, no pose was asked again and every bird stood still)
    else posing = false;
    tell();
  }
}

function workerNow(): Worker | null {
  if (worker || broken) return worker;
  try {
    worker = new Worker(new URL('./furnitureBuild.worker.ts', import.meta.url), { type: 'module', name: 'furniture' });
    worker.onmessage = told;
    worker.onerror = (error) => {
      console.warn('furniture\'s worker failed to load: the page builds the pieces', error.message);
      broken = true;
      tell();
    };
  } catch {
    broken = true;
  }
  return worker;
}

/** the builders' code asked to load */
let loading = false;

/** The worker started and its builders' code loaded, ahead of any piece asked for (once). */
export function loadBuilders(): void {
  if (loading || !FURNITURE_WORKER.on || !workerNow()) return;
  loading = true;
  const ask: FurnitureAsk = { load: true };
  worker!.postMessage(ask);
}

/** `ids` asked of the worker (each once), to be built there while the door's held. */
export function askBuilt(ids: readonly Design[]): void {
  if (!FURNITURE_WORKER.on) return;
  const fresh = ids.filter((id) => !asked.has(id));
  if (!fresh.length || !workerNow()) return;
  for (const id of fresh) asked.add(id);
  const ask: FurnitureAsk = { build: fresh };
  worker!.postMessage(ask);
}

/** `ids` forgotten as asked and taken, so the next `askBuilt` builds them again: a harness's, to hold the worker's
 *  build to the page's after another state took them (tools/lab/page/uiStates/furnitureFromWorker.ts). */
export function askAgain(ids: readonly Design[]): void {
  for (const id of ids) {
    asked.delete(id);
    taken.delete(id);
  }
}

/** Whether `id` was asked of the worker and is still coming. */
export const stillComing = (id: Design): boolean => FURNITURE_WORKER.on && asked.has(id) && !decided(id);

/** Resolves once each of `ids` asked has come (or failed: the page builds it then). */
export function whenCome(ids: readonly Design[]): Promise<void> {
  return new Promise((resolve) => {
    const check = (): void => {
      if (ids.every((id) => !stillComing(id))) resolve();
      else waiters.push(check);
    };
    check();
  });
}

function askPoses(): void {
  poseWanted = false;
  if (!worker || broken) return;
  // (those posed since the last ask alone: a piece put away or out of sight isn't asked for)
  const shown = [...posed].filter((piece) => piece.shown);
  for (const piece of shown) piece.shown = false;
  if (!shown.length) return;
  posing = true;
  askedPoses = shown;
  const ask: FurnitureAsk = { pose: shown.map((piece) => [piece.id, piece.age]) };
  worker.postMessage(ask);
}

/** Whether a pose asked of the worker is still unanswered: a harness steps on once it's in (uiFurnitureKit.ts). */
export const posingNow = (): boolean => posing;

/** A moving piece's animation on the page: its age sent, the latest pose the worker sent back laid on its parts. */
function posedBy(id: Design, parts: Node[], moving: number[]): Animate {
  const piece: Posed = { id, pose: null, age: 0, shown: false };
  posed.add(piece);
  return (age: number) => {
    piece.age = age;
    piece.shown = true;
    if (!posing) askPoses();
    else poseWanted = true;
    const pose = piece.pose;
    if (!pose) return;
    piece.pose = null;
    moving.forEach((at, k) => {
      const part = parts[at];
      const offset = k * 10;
      part.position.set(pose[offset], pose[offset + 1], pose[offset + 2]);
      part.quaternion.set(pose[offset + 3], pose[offset + 4], pose[offset + 5], pose[offset + 6]);
      part.scale.set(pose[offset + 7], pose[offset + 8], pose[offset + 9]);
    });
  };
}

/** `id`'s piece as the worker built it, made again on the page (once), or undefined where it hasn't (the page
 *  builds it then: furniture/world/joinery/joinery.ts). */
export function takeBuilt(id: Design): { contents: Node; animate?: Animate } | undefined {
  const piece = arrived.get(id);
  if (!FURNITURE_WORKER.on || !piece?.pictured || failed.has(id)) return undefined;
  arrived.delete(id);
  taken.add(id);
  const contents = new Node();
  const parts = unpackPiece(piece.packed, contents);
  return { contents, animate: piece.moving.length ? posedBy(id, parts, piece.moving) : undefined };
}
