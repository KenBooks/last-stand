// Pip's movement and positional sound. The cage goes with the wall, the joints
// move within it, and only the active room advances this clock.
import { type Node, Vec3 } from '../engine/api/index.ts';
import { hearthfinch } from '../core/sounds/hearthfinch';
import { G } from '../state';
import { mulberry } from '../util';
import { birdhouse, PERCH } from './finchCage';
import { plumage } from './finchPlumage';
import type { Updater } from './props';
import type { Mats } from './rooms';

const PI = Math.PI;

/** A phrase is two or three short whistles. The bill and sound share one clock,
 * so a momentary stall can't leave a loop singing after the hero walks away. */
export function perchFinch(east: Node, M: Mats, along: number, quiet: () => boolean): Updater {
  const cage = birdhouse(east, M, along);
  const { feet, body, head, eyes, bill, tail, crest, wings } = plumage(cage, PERCH);
  const rng = mulberry(6924);
  const source = new Vec3();
  let t = 0, lookAt = 0, yaw = 0, tilt = 0, blink = 2.3, hop = 4.5, side = -1;
  let call = 3.2, notes = 0, pitch = 0, open = 0, span = 0.16;
  const travel = 0.36;
  // Distance from the listener, independent of zoom. The ears follow the camera
  // as it orbits. The perch itself is under a wall frame in room coordinates.
  function sound(kind: 'wings' | 'feet' | 'chirp', bend = 1): void {
    if (G.arena.room !== 'tavern' || !G.player || document.hidden || quiet()) return;
    feet.getWorldPosition(source);
    const dx = source.x - G.player.pos.x, dz = source.z - G.player.pos.z;
    const m = G.camera.matrixWorld.elements;
    hearthfinch.sing(kind, Math.hypot(dx, dz), dx * m[0] + dz * m[2], pitch, span, bend);
  }
  return dt => {
    t += dt;
    if (t >= lookAt) {
      lookAt = t + 1.1 + rng() * 2.8;
      yaw = (rng() - 0.5) * 1.35;
      tilt = (rng() - 0.5) * 0.43;
    }
    if (t > blink + 0.135) blink = t + 2.3 + rng() * 5;
    eyes.scale.y = t < blink ? 1 : Math.max(0.055, Math.abs(Math.cos((t - blink) * PI / 0.135)));
    head.rotation.y += (yaw - head.rotation.y) * (1 - Math.exp(-12 * dt));
    head.rotation.z += (tilt - head.rotation.z) * (1 - Math.exp(-9 * dt));

    // A soft shuffle between two footholds, with an anticipatory dip and a tail flick.
    if (t >= hop && t - dt < hop) sound('wings');
    if (t >= hop + travel) {
      side *= -1;
      hop = t + 12 + rng() * 14;
      sound('feet');
    }
    const flight = Math.max(0, Math.min(1, (t - hop) / travel));
    const lift = Math.sin(PI * flight);
    feet.position.x = 0.107 * side * Math.cos(PI * flight);
    body.rotation.y = 0.36 * side * Math.cos(PI * flight);
    feet.position.y = PERCH + 0.013 + lift * 0.079;
    body.position.y = 0.038 + 0.002 * Math.sin(4.2 * t) - 0.012 * Math.max(0, 1 - Math.abs(t - hop) * 7);
    body.rotation.x = 0.035 * Math.sin(2.4 * t) - 0.18 * lift;
    tail.rotation.x = -0.25 + 0.05 * Math.sin(3.3 * t) + 0.26 * lift;
    tail.rotation.y = -0.06 * Math.sin(2.1 * t);
    crest.rotation.x = 0.055 * Math.sin(4.7 * t) - 0.19 * lift;
    // Sweep the tips out from the shoulder before starting the downstroke.
    const spread = Math.min(1, lift * 1.6), stroke = Math.sin(4 * PI * flight);
    for (let i = 0; i < wings.length; i++) {
      const s = i * 2 - 1;
      wings[i].wing.rotation.z = s * spread * (0.45 + 0.72 * stroke);
      wings[i].fan.rotation.y = -s * spread * (1.23 + 0.09 * stroke);
    }

    if (t >= call && (notes > 0 || hop - t > 1.1)) {
      if (notes === 0) {
        notes = rng() < 0.66 ? 2 : 3;
        pitch = 1350 + 300 * rng();
      }
      span = 0.11 + rng() * 0.086;
      open = t;
      sound('chirp', notes % 2 ? 0.76 + rng() * 0.11 : 1.23 + rng() * 0.24);
      pitch *= 1.04 + rng() * 0.11;
      call = t + (--notes ? span + 0.064 + rng() * 0.085 : 27 + rng() * 24);
    }
    const singing = open > 0 && t < open + span ? Math.sin(PI * (t - open) / span) : 0;
    bill.rotation.x = 0.34 * singing;
    head.rotation.x = 0.065 * Math.sin(t * 2) - 0.17 * singing;
    crest.rotation.x += 0.11 * singing;
  };
}
