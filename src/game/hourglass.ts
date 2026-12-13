// The living-room side of the War Table. Walk to the same post from any approach,
// then solve the hero's hands onto that post in all three views.
import { Quat, Vec3, type Node } from '../engine/api/index.ts';
import { G } from '../state';
import { sameScene } from '../data/houses';
import { stageCamera, viewMode } from '../core/renderer';
import { angleDamp } from '../util';
import { clampWrist } from '../entities/models/anatomy';
import { solveArm } from '../entities/models/armIK';
import { fistReach, fistTurn, hold, loosen, SLANT } from '../entities/models/hands';
import { eyesOf } from '../entities/models/readPose';
import { villageUse } from './villageUses';
import type { Player } from '../entities/player';
import type { runningGlass } from '../world/decor/hourglass';

declare module '../data/village' {
  interface VillageUses { hourglass: true }
}

type Glass = ReturnType<typeof runningGlass>;
interface Turn {
  hero: Player;
  glass: Glass;
  stand: Vec3;
  waiting: number;
  t: number;
  turned: boolean;
  view?: ReturnType<typeof viewMode>;
  hidden: Set<Node>;
}
let action: Turn | null = null;
const ease = (x: number) => {
  const u = Math.max(0, Math.min(1, x));
  return u * u * (3 - 2 * u);
};

villageUse('hourglass', {
  use(o) {
    const hero = G.player, glass = G.arena.rooms.records.hourglass;
    if (action || !glass || !hero.model.hands || !hero.model.joints || hero.idle || hero.sitting.placed) return;
    const stand = new Vec3(o.stand[0], 0, o.stand[1]);
    action = { hero, glass, stand, waiting: 0, t: -1, turned: false, hidden: new Set() };
    hero.walkTo = stand;
  },
  shows: () => !!action,
});

/** While the hero's hands are occupied, leave E, movement and other world objects alone. */
export const flippingGlass = (): boolean => !!action && action.t >= 0;

function finish(s: Turn): void {
  if (s.hero.walkTo === s.stand) s.hero.walkTo = null;
  if (s.t >= 0) {
    if (s.view && s.view !== 'first') stageCamera(null);
    s.glass.turn(0, 0);
    for (const item of s.hidden) item.visible = true;
  }
  action = null;
}

/** Called before the hero is posed. A cancelled walk never picks the glass up remotely. */
export function updateHourglass(dt: number): void {
  const s = action;
  if (!s) return;
  const { hero, glass, stand } = s;
  if (G.mode !== 'menu' || !sameScene(G.arena.room, 'records') || hero !== G.player || !hero.obj.visible) return finish(s);
  if (s.t < 0) {
    s.waiting += dt;
    if (hero.walkTo !== stand || s.waiting > 4) return finish(s);
    if (Math.hypot(hero.pos.x - stand.x, hero.pos.z - stand.z) > 0.012) return;
    hero.walkTo = null;
    hero.vel.set(0, 0, 0);
    s.t = 0;
  }
  const view = viewMode();
  if (s.view !== view) {
    s.view = view;
    if (view !== 'first') {
      // Keep the post clear even past the warrior's fur collar, without stealing the player's yaw.
      const overhead = view === 'top';
      const look = glass.pivot.getWorldPosition(new Vec3()).add(new Vec3(0, 0.15, -0.15));
      const offset = overhead ? new Vec3(-1.42, 2.65, -0.68) : new Vec3(-1.32, 1.13, -0.99);
      stageCamera({ pos: look.clone().add(offset), look, fov: overhead ? 37 : 43, ease: 0.65 });
    } else stageCamera(null);
  }
  s.t += dt;
  const t = s.t;
  if (t >= 2.5) return finish(s);
  hero.facing = angleDamp(hero.facing, 0, 14, dt);
  const lift = ease((t - 0.65) / 0.41) * ease((1.99 - t) / 0.4);
  const roll = (ease((t - 0.91) / 0.34) + ease((t - 1.42) / 0.34)) / 2;
  glass.turn(s.turned ? 0 : roll, lift);
  if (roll === 1) s.turned = true;
}

const at = new Vec3(), axis = new Vec3(), wrist = new Vec3(), up = new Vec3(0, 0, -1);
const pole = new Vec3(-0.65, -1, 0), turn = new Quat(), eye = new Vec3();
const POST = 0.0044;

/** The right hand raises the upper end and the left catches the other end at the
 *  horizontal. Each wrist only has to turn a quarter of the way. */
function pose(): void {
  const s = action!;
  const { model } = s.hero, j = model.joints!, hands = model.hands!;
  for (const joint of [j.handR, j.handL]) {
    for (const item of joint.children) {
      if (item === hands.R.vis || item === hands.L.vis || !item.visible) continue;
      s.hidden.add(item);
      item.visible = false;
    }
  }
  const reach = ease((s.t - 0.12) / 0.46) * ease((2.48 - s.t) / 0.42);
  if (!reach) return;
  // Bend over the rim to reach the low post, straightening as the glass comes up.
  const low = 1 - ease((s.t - 0.67) / 0.35) * ease((1.96 - s.t) / 0.33);
  j.spine.rotation.x += reach * (0.10 + 0.46 * low);
  j.neck.rotation.y *= 1 - reach;
  j.head.rotation.y *= 1 - reach;
  j.neck.rotation.x += reach * 0.26;
  grasp(false, reach * ease((1.71 - s.t) / 0.35), ease((s.t - 0.46) / 0.18) * ease((1.46 - s.t) / 0.12));
  grasp(true, reach * ease((s.t - 0.91) / 0.35), ease((s.t - 1.16) / 0.12) * ease((2.17 - s.t) / 0.17));
}

function grasp(left: boolean, reach: number, curl: number): void {
  if (!reach) return;
  const s = action!, model = s.hero.model, j = model.joints!;
  const hand = left ? model.hands!.L : model.hands!.R;
  const grip = s.glass.grip;
  grip.getWorldPosition(at);
  const direction = s.glass.inverted !== s.turned ? -1 : 1;
  axis.set(0, left ? -direction : direction, 0).transformDirection(grip.matrixWorld);
  // The approaching (or released) hand meets the horizontal bar, never following
  // the other hand round the far side of the turn.
  if (axis.y < 0) axis.set(left ? 1 : -1, 0, 0);
  at.addScaledVector(axis, 0.052);
  const r = POST / model.root.scale.x;
  fistTurn(hand, axis, up, turn);
  fistReach(hand, axis, up, r, wrist).negate().add(at);
  const bones = left ? [j.shoulderL, j.elbowL, j.handL] : [j.shoulderR, j.elbowR, j.handR];
  const rest = bones.map(b => b.quaternion.clone());
  const visible = hand.vis.quaternion.clone();
  pole.x = left ? 0.65 : -0.65;
  const fit = solveArm(j, left, { wrist, hand: turn, pole, girdle: true, remember: false,
    roll: { axis, range: 0.8, at }, slant: SLANT, slantOnHandle: true, glide: 1, keep: 2 });
  hold(hand, axis, r, up.applyAxisAngle(axis, fit.roll), fit.slant);
  up.set(0, 0, -1);
  loosen(hand, 1 - curl);
  if (reach < 1) {
    bones.forEach((b, i) => b.quaternion.slerp(rest[i], 1 - reach));
    hand.vis.quaternion.slerp(visible, 1 - reach);
  }
  const joint = bones[2].quaternion;
  turn.copy(joint).multiply(hand.vis.quaternion);
  if (clampWrist(turn, left, turn)) hand.vis.quaternion.copy(joint).invert().multiply(turn);
}

export const glassPose = (): (() => void) | undefined => flippingGlass() ? pose : undefined;

/** Hold first-person arms in world space, as when handling a book. */
export function glassEyes(pos: Vec3, look: Vec3): boolean {
  if (!action || action.t < 0) return false;
  const head = action.hero.model.joints!.head, eyes = eyesOf(head);
  pos.set(0, 0, 0);
  if (eyes.length) {
    for (const e of eyes) pos.add(e.getWorldPosition(eye));
    pos.divideScalar(eyes.length);
  } else head.getWorldPosition(pos);
  action.glass.pivot.getWorldPosition(look).sub(pos).normalize();
  return true;
}
