// Hollis's hollow ledger. Its false cover uncovers a second, iron door, with a lifting cradle below.
// Built in the reading desk's frame (+z towards the visitor), only shown during the hand-over.
import { Node, Vec3 } from '../engine/api/index.ts';
import type { Scholar } from '../entities/models/scholar';
import { takeItAt } from '../core/hollisVoice';
import { VAULT } from '../data/vault';
import { mechanismOf, type Ledger } from './vaultLedger';

export function ease(t: number, from: number, duration: number): number {
  const k = Math.max(0, Math.min(1, (t - from) / duration));
  return k * k * (3 - 2 * k);
}

/** The lens is on Hollis for his chuckle, then back on the tray. */
export const chuckleShot = (t: number) => t >= 7.12 && t < 8.36;

const BOOK = { y: 0.76, z: 0.55 };

/** Where the ledger stands on the desk (its frame). */
export function placeLedger(ledger: Ledger): void {
  ledger.root.position.set(0, BOOK.y, BOOK.z);
}

/** The desk is a fixed stage even when the conversation began beside a shelf. Suspend the rounds and keep
 *  their poses and carried props intact, including a book he was partway through shelving. The ledger is laid with
 *  the room (`buildLedger`, `placeLedger`, which a worker may run, #1506) and worked here. */
export function buildVault(desk: Node, book: Node, gift: Node, props: Node[], ledger: Ledger) {
  const { root, cover, door, wheel, trayDepth } = ledger;
  const mechanism = mechanismOf(ledger);
  const point = (x: number, y: number, z: number) => desk.localToWorld(new Vec3(x, y, z));
  let play: ((dt: number, lines: number) => void) | null = null;
  function begin(s: Scholar, clock: () => number, lens: Vec3) {
    const was = { ...s.act, presenting: s.act.presenting, lean: s.act.lean }, pos = s.root.position.clone(), turn = s.root.quaternion.clone();
    const hidden = [book, ...props].filter(n => n.visible);
    for (const n of hidden) n.visible = false;
    s.root.position.set(0, 0, -0.03);
    s.root.rotation.set(0, 0, 0);
    const left = s.root.getObjectByName('scholar handL')!, right = s.root.getObjectByName('scholar handR')!;
    // The raised pads either side of the palm's hollow bear the weight.
    // The knuckles are about 100 mm from the wrist on this rig.
    const palm = (hand: Node) => hand.localToWorld(new Vec3(0, -0.058, -0.0236));
    root.visible = gift.visible = true;
    Object.assign(s.act, { sit: 1, presenting: true, walk: 0, grip: 0.15, reachL: 1, reachR: 1,
      flatL: null, flatR: null, pinchL: null, pinchR: null });
    play = (dt, lines) => {
      const t = clock();
      const binding = (at: number) => 2.86 * ease(at, VAULT.cover.at, VAULT.cover.duration);
      const twist = (at: number) => -1.21 * ease(at, VAULT.turn.at, VAULT.turn.duration);
      const hinge = (at: number) => 2.8 * ease(at, VAULT.door.at, VAULT.door.duration);
      cover.rotation.z = binding(t);
      wheel.rotation.y = twist(t);
      door.rotation.x = hinge(t);
      const lift = ease(t, VAULT.lift.at, VAULT.lift.duration) - ease(t, 9.55, 1.3);
      const support = BOOK.y + mechanism(ease(t, VAULT.dial, 0.25), lift);
      // Reach under the two free sides of the salver, then lift it clear of the folding rails.
      const reach = ease(t, 7, 1.6), take = ease(t, 9, 1.9);
      // Draw the tray in as the view widens. Lean from the hips, open the elbows
      // and offer it along the visitor's sightline, holding it out through the last line.
      const cradle = ease(t, takeItAt - 1.86, 1.27);
      const offer = ease(t, takeItAt - 0.12, 0.78);
      s.act.lean = ease(t, takeItAt - 0.2, 0.82);
      const x = 0.23 - 0.167 * reach - 0.012 * take, toward = -0.044 * offer;
      const y = 0.92 + 0.011 * reach + 0.17 * take - 0.028 * cradle + 0.055 * offer
        + 0.016 * Math.sin(Math.PI * offer);
      const z = 0.245 + 0.247 * reach - 0.006 * take - 0.115 * cradle + 0.239 * offer;
      // Lead the seated rig's joint smoothing by its settling time. Follow the binding up
      // from the fore-edge until the spring takes its weight.
      const aim = t + 0.06;
      const tap = ease(aim, 2.33, 0.57) - ease(aim, 3.37, 0.54);
      const lid = Math.min(binding(aim), 1.35);
      const roll = Math.PI * ease(t, 6.45, 1.1);
      const direction = (x: number, y: number, z: number) => new Vec3(x, y, z).transformDirection(desk.matrixWorld);
      const wrist = point(x + toward, y, z).lerp(point(-0.132 + 0.282 * Math.cos(lid), 0.924 + 0.265 * Math.sin(lid), 0.298), tap);

      // Put the heel of the palm on the rim. Turn wrist and wheel about the same spindle,
      // then let go while the bolts slide back. The dial stays where he turned it.
      const grasp = ease(aim, 3.76, 0.52) - ease(aim, 5.03, 0.41);
      const angle = (0.18 + twist(aim)) * grasp;
      // Cup the fingers under the front bevel once clear of the lift.
      const fingers = direction(Math.sin(angle), 0.085 * take, Math.cos(angle));
      const onWheel = point(0, 0.916, BOOK.z).addScaledVector(fingers, -0.114);
      s.act.grip = 0.14 + 0.36 * (ease(t, 4.16, 0.18) - ease(t, 4.99, 0.2));
      s.act.handL = { at: wrist.lerp(onWheel, grasp), palm: direction(-Math.sin(roll), -Math.cos(roll), 0), fingers };

      // Scoop the projecting brass pull with the other hand. Once the leaf goes past vertical
      // it falls away from the fingertips, coming to rest on its stop.
      const under = ease(aim, 4.41, 0.72) - ease(aim, 5.99, 0.66);
      const swing = Math.min(hinge(aim), 1.68);
      const pull = point(-0.044, BOOK.y + 0.122 + 0.285 * Math.sin(swing) - 0.024 + 0.016 * ease(swing, 1.1, 0.58),
        BOOK.z + 0.117 - 0.285 * Math.cos(swing) - 0.176);
      const turn = Math.PI * ease(aim, 3.88, 0.76);
      s.act.handR = { at: point(-x + toward, y, z - 0.07 * (1 - reach)).lerp(pull, under),
        palm: direction(Math.sin(turn), -Math.cos(turn), 0), fingers: direction(0, 0.085 * take, 1) };
      // Follow the book, share the joke, then look down at the gift. Start the last
      // turn ahead of the line so the eyes meet the moving lens on “Take it”.
      const joke = ease(t, 6.42, 0.55) - ease(t, 7.97, 0.55);
      const down = ease(t, 1.6, 0.7) - joke - ease(t, 9.1, 2.2) + ease(t, 19.8, 1.2);
      const invite = ease(t, takeItAt - 0.71, 0.54);
      const target = point(0.18 * (1 - down), 1.34 - (0.5 - 0.22 * take) * down, 1.38 - 0.83 * down);
      s.act.look = target.clone().lerp(lens, chuckleShot(t) ? joke : ease(t, takeItAt - 0.36, 0.31));
      target.lerp(lens, invite);
      target.y -= 1.55;
      s.update(dt, target, true, lines);
      s.page.visible = false;
      s.root.updateWorldMatrix(true, true);
      const a = palm(left), b = palm(right);
      const hands = desk.worldToLocal(a.clone().lerp(b, 0.5).setY(Math.max(a.y, b.y)));
      const grip = ease(t, 8.55, 0.45);
      gift.position.set(0, support, BOOK.z).lerp(hands, grip);
      gift.position.y = Math.max(support, gift.position.y) + trayDepth;
    };
    play(0, 0);
    return () => {
      play = null;
      root.visible = gift.visible = false;
      for (const n of hidden) n.visible = true;
      s.root.position.copy(pos);
      s.root.quaternion.copy(turn);
      Object.assign(s.act, was);
    };
  }
  return { begin, point, root, get play() { return play; } };
}
