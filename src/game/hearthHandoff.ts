// The first part of the handoff is staged beside the library fire. Freeze the
// scholar's rounds and borrow his live rig, including its hands and speaking face.
import { Quat, Vec3 } from '../engine/api';
import { clamp, smooth } from '../util';
import type { Scholar } from '../entities/models/scholar';
import { scholarTalk } from '../world/houses/library';
import { LOCK, RELIC, type HearthKey } from '../world/trials/hearthKey';

const ease = (t: number, a: number, b: number) => smooth(clamp((t - a) / (b - a), 0, 1));
const v = (x: number, y: number, z: number) => new Vec3(x, y, z);
const up = v(0, 1, 0);
export const HANDOFF = 10;

export function atHearth(s: Scholar, cache: HearthKey) {
  const { frame, latch, plain, slab } = cache;
  const { root, act } = s;
  const before = { ...act }, home = root.position.clone(), facing = root.quaternion.clone();
  const right = root.getObjectByName('scholar handR')!;
  const world = (p: Vec3) => frame.localToWorld(p);
  const dir = (p: Vec3) => p.transformDirection(frame.matrixWorld);
  const slabHome = slab.position.clone();
  const hand = new Vec3();
  const plainGrip = LOCK.clone().add(v(0, 0, 0.091));
  const relative = root.parent!.getWorldQuaternion(new Quat()).invert().multiply(frame.getWorldQuaternion(new Quat()));
  let active = false;

  function stop(): void {
    if (!active) return;
    active = false;
    scholarTalk.atFire = false;
    Object.assign(act, before);
    root.position.copy(home);
    root.quaternion.copy(facing);
    plain.visible = false;
    latch.rotation.z = 0;
    slab.position.copy(slabHome);
  }

  function step(t: number, dt: number): void {
    if (t >= HANDOFF) { stop(); return; }
    active = scholarTalk.atFire = true;
    const lift = ease(t, 0.23, 1.38), turn = ease(t, 4.05, 5.32);
    const insert = ease(t, 5.15, 5.77), twist = ease(t, 5.82, 6.24);
    const letGo = ease(t, 6.24, 6.85), reach = ease(t, 7.55, 8.7);
    const offer = ease(t, 8.69, 9.93);
    const yaw = 0.42 + 2.36 * turn - 0.85 * reach - 0.74 * offer;
    root.position.copy(root.parent!.worldToLocal(world(v(-0.93, 0, 1.425))));
    root.quaternion.copy(relative).multiply(new Quat().setFromAxisAngle(up, yaw));
    const glance = ease(t, 1.4, 1.95) * (1 - ease(t, 3.75, 4.4));
    const look = v(-0.87, 1.03 + 0.39 * lift, 1.94).lerp(v(-0.21, 1.49, 2.87), glance)
      .lerp(LOCK, turn).lerp(RELIC, letGo).lerp(v(-0.46, 1.35, 1.5), offer);
    // Swing the wrist clear of his robe on the way to the lock, then open
    // the same palm beneath the hidden key as it leaves the two hooks.
    const wrist = v(-1.065, 1.01, 1.62).lerp(v(-0.91, 1.35, 1.83), lift)
      .lerp(LOCK.clone().add(v(0, 0, 0.35 - insert * 0.135)), turn);
    wrist.x += Math.sin(turn * Math.PI) * 0.36;
    wrist.lerp(v(-0.62, 1.01, 1.3), letGo)
      .lerp(v(-0.49, 1.095, 1.045), reach).lerp(v(-0.55, 1.28, 1.65), offer);
    const fingers = v(0.2, 0.38, 1).lerp(v(0.35, 0, -1), turn).lerp(v(0.96, 0, -0.42), reach)
      .lerp(v(0.82, 0.04, 0.52), offer).normalize();
    const palm = v(1, 0, 0).applyAxisAngle(v(0, 0, 1), twist * 1.48).lerp(up, letGo).normalize();
    Object.assign(act, {
      sit: 0, walk: 0, lean: 0, handL: null, reachL: 0, flatL: null, flatR: null, pinchL: null, pinchR: null,
      reachR: 1, grip: 1 - letGo, handR: { at: world(wrist), palm: dir(palm), fingers: dir(fingers) },
    });
    // Scholar.update takes a position at the feet and adds eye height.
    look.y -= 1.55;
    s.update(dt, world(look), true, scholarTalk.lines);
    right.updateWorldMatrix(true, false);
    hand.copy(right.localToWorld(v(0, -0.085, -0.028)));
    plain.visible = t > 0.21;
    plain.scale.setScalar(ease(t, 0.21, 0.36));
    plain.position.copy(frame.worldToLocal(hand.clone())).lerp(plainGrip.clone().add(v(0, 0, 0.135 * (1 - insert))), ease(t, 4.95, 5.38));
    plain.rotation.set(-twist * Math.PI / 2, Math.PI * 0.5 * turn, (1 - turn) * 1.16, 'YXZ');
    latch.rotation.z = twist * Math.PI / 2;
    // The stone clears its neighbours before sliding over the next block.
    slab.position.z = slabHome.z + 0.074 * ease(t, 6.27, 6.63);
    slab.position.x = slabHome.x + 0.475 * ease(t, 6.63, 7.65);
  }

  function relic(t: number, target: Vec3): Vec3 {
    const lift = ease(t, 7.9, 8.32), out = ease(t, 8.14, 8.97);
    const from = world(RELIC.clone().add(v(0, 0.045 * lift, 0.17 * out)));
    target.copy(from).lerp(hand, out);
    target.y += 0.036 * out + Math.sin(out * Math.PI) * 0.035;
    return target;
  }

  return { step, stop, world, relic };
}
