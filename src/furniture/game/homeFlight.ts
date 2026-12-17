// One visitor at a time. Keep the actual tenant (including its animated eyes and bill)
// and put its cage pose back before the worker supplies the next frame.
import { Node, Quat, Vec3 } from '../../engine/api/index.ts';
import { birds, type Pavilion } from '../data/joinery';
import { sameScene } from '../../data/houses';
import type { VillageObject } from '../../data/village';
import { G } from '../../state';
import { furnitureNode } from '../world/furniture';
import { doveCalls, DOVE_CLIPS } from '../../core/sounds/dove';
import { villageUse } from '../../game/villageUses';
import { releaseLights } from './lanternFlight';

declare module '../../data/village' {
  interface VillageUses { flight: true }
}

const ease = (n: number) => {
  const t = Math.max(0, Math.min(1, n));
  return t * t * (3 - 2 * t);
};
const turn = (a: number, b: number, t: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
const axisX = new Vec3(1, 0, 0), axisZ = new Vec3(0, 0, 1);
const up = new Vec3(0, 1, 0), target = new Quat(), direction = new Quat();
const point = new Vec3(), door = new Vec3(), seat = new Vec3();
const pace = { aviary: 5, blueTit: 9, barnOwl: 3, macaw: 4 };
let ride: ReturnType<typeof call> | undefined;
let lights: ReturnType<typeof releaseLights> | undefined;

function call(id: Pavilion, object: VillageObject) {
  const owner = furnitureNode(id), hero = G.player, j = hero.model.joints!;
  const owl = id === 'barnOwl', dove = id === 'aviary', tiny = id === 'blueTit';
  const feet = owner.getObjectByName(dove ? 'Dove feet' : 'Perched feet')!;
  const head = owner.getObjectByName(dove ? 'Dove head' : 'Bird head')!;
  const body = head.parent!, perch = feet.parent!;
  const wings = [owner.getObjectByName(dove ? 'Dove wing' : 'Near wing')!, owner.getObjectByName('Far wing')!];
  const frame = new Node();
  owner.parent!.add(frame);
  frame.add(feet);
  const joints = [feet, body, head, ...wings].map(node => ({
    node, position: node.position.clone(), rotation: node.quaternion.clone(),
  }));
  function restore() {
    for (const { node, position, rotation } of joints) {
      node.position.copy(position);
      node.quaternion.copy(rotation);
    }
  }
  const start = owner.position.clone(), yaw = owner.rotation.y;
  const duration = tiny ? 1.26 : owl ? 1.86 : 1.61;
  const original = object.verb;
  object.verb = 'Send bird home';
  void DOVE_CLIPS.flutter.want();
  let clock = 0, returning = false;
  const home = () => {
    if (returning) return;
    returning = true;
    clock = 0;
  };
  function finish() {
    restore();
    perch.add(feet);
    frame.removeFromParent();
    object.verb = original;
    ride = undefined;
  }
  function step(dt: number) {
    for (const joint of joints) {
      joint.position.copy(joint.node.position);
      joint.rotation.copy(joint.node.quaternion);
    }
    if (owner.userData.stored || !owner.position.equals(start) || owner.rotation.y !== yaw
      || !owner.children.length || G.player !== hero || hero.model.joints !== j || !inside()) return finish();
    if (!returning && hero.sitting.pose?.recline && clock >= duration) home();
    clock += dt;
    const t = Math.min(clock / duration, 1);
    if (returning && t === 1) return finish();
    const soundAt = duration * (returning ? .13 : .29);
    if (clock >= soundAt && clock - dt < soundAt) doveCalls.flutter(owl ? .24 : tiny ? .32 : .51);
    // u is distance along the same route in either direction. A tucked hop
    // clears the narrow arch before the first downstroke.
    const u = returning ? 1 - t : t;
    const leave = ease(u / .32), air = ease((u - .26) / .69);
    const bank = Math.sin(air * Math.PI);
    const spread = ease((u - .29) / .13) * (1 - ease((u - .7) / .18));
    const flap = Math.sin(2 * Math.PI * pace[id] * clock);
    const pose = ease(u / .18);
    const lift = ease((u - .08) / .26);
    const perchY = owl ? .02 : tiny ? .012 : dove ? .015 : .018;
    const shoulder = j.shoulderL;
    // Keep the toes on top of the sleeve, independent of the arm's swing.
    seat.copy(shoulder.position);
    seat.x += tiny ? -.008 : .006;
    seat.y += j.P.upperR + (G.profile.classId === 'warrior' ? .018 : -.01);
    seat.z += .008;
    shoulder.parent!.localToWorld(seat);
    perch.getWorldPosition(point);
    perch.localToWorld(door.set(0, -.039, tiny ? .4 : .49));
    point.lerp(door, leave).lerp(seat, air);
    point.y += .036 * Math.sin(Math.PI * leave) + (tiny ? .29 : .267) * bank + spread * .014 * flap;
    point.x += bank * Math.cos(yaw) * (returning ? -.43 : -.38);
    point.z -= bank * Math.sin(yaw) * (returning ? -.43 : -.38);
    frame.position.copy(frame.parent!.worldToLocal(point));
    const bearing = Math.atan2(seat.x - door.x, seat.z - door.z) - .34 * bank;
    const approach = turn(yaw, bearing, ease((u - .25) / .33));
    const facing = turn(approach + (returning ? Math.PI * ease((u - .085) / .18) : 0),
      hero.model.root.rotation.y + .14, ease((u - .62) / .33));
    frame.quaternion.copy(frame.parent!.getWorldQuaternion(target)).invert()
      .multiply(perch.getWorldQuaternion(target).slerp(direction.setFromAxisAngle(up, facing), pose));
    feet.position.lerp(point.set(0, perchY, 0), pose);
    feet.quaternion.slerp(target.setFromAxisAngle(up, owl ? 0 : Math.PI / 2), pose);
    const press = .017 * Math.sin(leave * Math.PI) + .012 * Math.sin(ease((u - .87) / .13) * Math.PI);
    body.position.y -= press;
    // Level the breast in flight, flare to brake and let the head track independently.
    const tilt = spread * ((owl || id === 'macaw' ? .49 : .22) + .075 * flap) + .12 * (1 - lift);
    body.rotation.set(owl ? .06 + tilt : 0, 0, owl ? 0 : -.085 + tilt);
    body.quaternion.slerp(joints[1].rotation, 1 - pose);
    head.quaternion.slerp(target.setFromAxisAngle(owl ? axisX : axisZ, -tilt * .73), spread * .93);
    for (let i = 0; i < wings.length; i++) {
      const wing = wings[i];
      if (owl) wing.rotation.set(.22 * spread, 0, (i ? -1 : 1) * (.045 + spread * (1.49 + .77 * flap)));
      else {
        wing.rotation.order = 'YZX';
        const folded = id === 'macaw' ? -.76 : -.14;
        wing.rotation.set(-1.36 * spread, -1.29 * spread, folded + spread * (.13 + .84 * flap - folded));
      }
      wing.quaternion.slerp(joints[i + 3].rotation, 1 - pose);
    }
  }
  return { home, restore, step, get busy() { return returning || clock < duration; } };
}

function inside() {
  return G.mode === 'menu' && sameScene(G.arena.room, 'home') && G.player.obj.visible;
}

villageUse('flight', {
  use(o) {
    if (!inside() || o.away?.()) return;
    if (o.id === 'lantern') {
      if (!lights) lights = releaseLights(furnitureNode('lantern'), o);
      else lights.recall();
      return;
    }
    const id = birds.find(id => id === o.id);
    if (!id || !G.player.model.joints || ride?.busy) return;
    if (ride) ride.home();
    else ride = call(id, o);
  },
  shows: () => false,
});

export function beforeFlights() {
  ride?.restore();
}

export function updateFlights(dt: number) {
  ride?.step(dt);
  if (lights && lights.step(dt, inside())) lights = undefined;
}
