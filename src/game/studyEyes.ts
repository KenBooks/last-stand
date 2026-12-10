// The view through the eyes while a hero is at a book in the library (#964; the study itself is game/study.ts): it follows
// his work, his hands and the book in them, by springs that settle without overshoot, never shaking (`lab insights
// --shake`, --eyes).
import { Quat, Vec3 } from '../engine/api/index.ts';
import { G } from '../state';
import { eyesOf } from '../entities/models/readPose';
import { study } from '../world/studyBooks';
import type { Reader } from './studyBooks';
import type { Player } from '../entities/player';

/** through the eyes at a book, how the view follows his work (from Kenneth, k8: "In first person, camera starts to
 *  shake very aggressively, should be smooth... Cam should follow hands roughly"): it looks at the hands at work and
 *  the book in them, and at his head's own look while none is, its aim eased over `aim` s; it comes onto that aim and
 *  onto his eyes' place by springs that settle without overshoot (`look`, `place`: about the time each takes to come
 *  most of the way), so his head's bob, a hand's quick move and a page's turn move the view slowly and never shake it.
 *  It was kept at once on the hands' edge of the view and on his head's look, his head's heading read off a look
 *  tipped near straight down (a hair's sway of it swung the view round), and through his eyes the view shook 4 times
 *  a second, its turn changing by up to 24 thousand deg/s² (`lab insights --shake`). Its pitch is held within
 *  `lowest` and `highest` (rad): looking near straight down, a turn round is a roll of the picture, and the work under
 *  his eyes is still in view at `lowest`, the view 66 degrees high. Its heading follows the work only as far as the
 *  work lies out from under his eyes (`under` to `out`: the level share of the way to it), as straight under them
 *  its heading is none, and swung the view round as a hand passed under (rolled 110 to 180 deg/s). */
const EYES_FOLLOW = { aim: 0.15, look: 0.3, place: 0.2, lowest: -1.3, highest: 1.1, under: 0.15, out: 0.45 };
/** the work held in view: a hand followed at least `from` and the book are kept within `within` of the view's half
 *  height from its middle, the aim lowered or raised to them (Kenneth: "Cam should follow hands roughly") */
const EYES_KEEP = { from: 0.5, within: 0.7 };
const _keepAt = new Vec3();
/** a hand's reach from which the view begins to follow it, and from which it follows it wholly: as it starts to move,
 *  before it's at work (0.3, where `lab insights --eyes` holds it to the view), so the view has turned to it by then */
const AT_WORK = { from: 0.05, wholly: 0.35 };
/** how far ahead of his eyes' joints the view stands (m), clear of his face */
const EYES_AHEAD = 0.04;
const _eyeAt = new Vec3(), _eyeQ = new Quat(), _aimAt = new Vec3(), _work = new Vec3();
/** the view through the eyes as it follows (none: not since he came to a book): its aim, its look and its place, each
 *  with its speed, and the game's time it was last moved at */
let eyesView: {
  aimYaw: number; aimPitch: number; yaw: number; pitch: number; yawSpeed: number; pitchSpeed: number;
  at: Vec3; atSpeed: Vec3; t: number;
} | null = null;

/** `a` less `b` as the nearer way round (rad) */
const roundTo = (a: number, b: number): number => Math.atan2(Math.sin(a - b), Math.cos(a - b));

/** One step of a spring onto `target` that settles without overshoot in about `settle` s (Game Programming Gems 4's
 *  smooth damp, stable at any step): the value and its speed after `dt`. */
function settleOn(value: number, speed: number, target: number, settle: number, dt: number): [number, number] {
  const omega = 2 / settle, x = omega * dt;
  const decay = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  const off = value - target, pull = (speed + omega * off) * dt;
  return [target + (off + pull) * decay, (speed - omega * pull) * decay];
}

/** the way `look` goes as a heading and a pitch (rad) */
const headingOf = (look: Vec3): number => Math.atan2(look.x, look.z);
const pitchOf = (look: Vec3): number => Math.asin(Math.max(-1, Math.min(1, look.y)));

/** How far the view follows a hand of `reach` (0 none, 1 wholly), eased between `AT_WORK`'s two. */
function followsHand(reach: number): number {
  const k = Math.max(0, Math.min(1, (reach - AT_WORK.from) / (AT_WORK.wholly - AT_WORK.from)));
  return k * k * (3 - 2 * k);
}

/** His eyes and their look while he's at a book (`holdEyesBy`; `reader` his reader, none while he isn't at one): the view through the eyes is his head's place,
 *  looking at his work as `EYES_FOLLOW` says (from Kenneth's play: his hands showed as he gripped the book, then went,
 *  the view his own and the hands placed under it while the book stayed in the world). */
export function eyesAtBook(p: Player, reader: Reader | null, at: Vec3, look: Vec3): boolean {
  const j = p.model.joints;
  if (!reader || !j) { eyesView = null; return false; }
  const eyes = eyesOf(j.head);
  at.set(0, 0, 0);
  if (eyes.length) { for (const e of eyes) at.add(e.getWorldPosition(_eyeAt)); at.divideScalar(eyes.length); }
  else j.head.getWorldPosition(at);
  look.set(0, 0, 1).applyQuaternion(j.head.getWorldQuaternion(_eyeQ)).normalize();
  at.addScaledVector(look, EYES_AHEAD);
  // (where his work is: each hand by how far out it is, the book in them by the more of the two)
  const left = followsHand(reader.act.reachL), right = followsHand(reader.act.reachR), work = Math.max(left, right);
  _work.set(0, 0, 0);
  let weight = 0;
  // (each point's pitch from his eyes kept too, so the aim can be lowered or raised to hold them all in view)
  let lowestAt = Infinity, highestAt = -Infinity;
  const weigh = (point: Vec3, w: number): void => {
    _work.addScaledVector(point, w);
    weight += w;
    if (w < EYES_KEEP.from) return;
    const towards = pitchOf(_keepAt.copy(point).sub(at).normalize());
    lowestAt = Math.min(lowestAt, towards);
    highestAt = Math.max(highestAt, towards);
  };
  if (left > 0) weigh(j.handL.getWorldPosition(_aimAt), left);
  if (right > 0) weigh(j.handR.getWorldPosition(_aimAt), right);
  const k = p.slot % 4;
  const book = study.open[k]?.visible ? study.open[k] : study.closed[k]?.visible ? study.closed[k] : null;
  if (book && work > 0) weigh(book.getWorldPosition(_aimAt), work);
  let aimYaw = headingOf(look), aimPitch = pitchOf(look);
  if (weight > 0) {
    _work.multiplyScalar(1 / weight).sub(at).normalize();
    const level = Math.hypot(_work.x, _work.z);
    const out = Math.max(0, Math.min(1, (level - EYES_FOLLOW.under) / (EYES_FOLLOW.out - EYES_FOLLOW.under)));
    aimYaw += roundTo(headingOf(_work), aimYaw) * work * out;
    aimPitch += (pitchOf(_work) - aimPitch) * work;
    // (a hand or the book further down or up than the view's edge less a margin brings the aim to it)
    const reach = EYES_KEEP.within * (G.camera.fov * Math.PI / 360);
    if (lowestAt < aimPitch - reach) aimPitch = lowestAt + reach;
    else if (highestAt > aimPitch + reach) aimPitch = highestAt - reach;
  }
  aimPitch = Math.max(EYES_FOLLOW.lowest, Math.min(EYES_FOLLOW.highest, aimPitch));
  if (!eyesView) {
    eyesView = {
      aimYaw, aimPitch, yaw: aimYaw, pitch: aimPitch, yawSpeed: 0, pitchSpeed: 0,
      at: at.clone(), atSpeed: new Vec3(), t: G.time,
    };
  }
  const v = eyesView, dt = Math.max(0, Math.min(0.1, G.time - v.t));
  v.t = G.time;
  // (the aim eased first, so a jump of it, his head's snap to the case, comes to the springs as a glide)
  const ease = 1 - Math.exp(-dt / EYES_FOLLOW.aim);
  v.aimYaw += roundTo(aimYaw, v.aimYaw) * ease;
  v.aimPitch += (aimPitch - v.aimPitch) * ease;
  [v.yaw, v.yawSpeed] = settleOn(v.yaw, v.yawSpeed, v.yaw + roundTo(v.aimYaw, v.yaw), EYES_FOLLOW.look, dt);
  [v.pitch, v.pitchSpeed] = settleOn(v.pitch, v.pitchSpeed, v.aimPitch, EYES_FOLLOW.look, dt);
  for (const axis of ['x', 'y', 'z'] as const) {
    [v.at[axis], v.atSpeed[axis]] = settleOn(v.at[axis], v.atSpeed[axis], at[axis], EYES_FOLLOW.place, dt);
  }
  at.copy(v.at);
  look.set(Math.sin(v.yaw) * Math.cos(v.pitch), Math.sin(v.pitch), Math.cos(v.yaw) * Math.cos(v.pitch));
  return true;
}
