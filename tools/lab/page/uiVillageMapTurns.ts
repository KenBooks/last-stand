// `lab ui`'s `villageMapHeld` state (`uiVillageMapHeld.ts`): how each of his hands is turned on its forearm as he
// holds the map, and each thumb's last bone on the one before it, against what a body does. Through his eyes the
// arms keep the hold's poses and no range is checked as he plays (`watchBody` skips them), and a pose past one read
// as twisted (from the owner: "better, but mage hands still twisted"):
//  - each forearm's turn and wrist's two bends within the body's ranges (`ROM` in `models/anatomy.ts`);
//  - each thumb's last joint a hinge: turned about the bone's own length no more than `THUMB_TWIST_MOST`. A thumb
//    turns over at its root (its metacarpal, opposition), never at its last joint.
import { Quat, Vec3 } from '../../../src/engine/api/index.ts';
import type { Node } from '../../../src/engine/api/index.ts';
import { breaches, measureBody, ROM, twistAngle } from '../../../src/entities/models/anatomy';
import type { Model } from '../../../src/types';

/** a side of him, as the state's reads name it */
export type Side = 'left' | 'right';

/** a hand's turns on one read (degrees) */
export interface HandTurns {
  /** the forearm turned over (pronation), the wrist bent back and forth (flexion) and to its sides (radial) */
  pronation: number;
  flexion: number;
  radial: number;
  /** the wrist's angles past their ranges, the worst first, each by how far */
  past: string[];
  /** the thumb's last bone turned about its own length against the bone before it */
  thumbTwist: number;
}

/** a digit's bone runs down its joint's -y (`handShape.ts`) */
const ALONG = new Vec3(0, -1, 0);
/** the most a thumb's last joint, a hinge, may be turned about its bone (deg) */
export const THUMB_TWIST_MOST = 20;
/** the most past a range a wrist may be read (deg): the rig's own rounding */
const PAST_SLACK = 3;
const DEG = 180 / Math.PI;
const WRIST_ANGLES = ['pronation', 'flexion', 'radial'] as const;

/** `node`'s turn against `parent`'s, both in the world, into `out`. */
function turnAgainst(parent: Node, node: Node, out: Quat): Quat {
  const parentTurn = parent.getWorldQuaternion(new Quat()).invert();
  return out.copy(parentTurn.multiply(node.getWorldQuaternion(new Quat())));
}

/** How his hands are turned now, the world's matrices up to date. */
export function handTurns(model: Model): Record<Side, HandTurns> {
  const joints = model.joints!;
  const hands = model.hands!;
  const body = measureBody(joints, { L: hands.L.vis, R: hands.R.vis });
  const past = breaches(body, PAST_SLACK);
  const turns = {} as Record<Side, HandTurns>;
  for (const [side, letter] of [['left', 'L'], ['right', 'R']] as const) {
    const thumb = hands[letter].thumb.j;
    const last = turnAgainst(thumb[1], thumb[2], new Quat());
    const mine = past.filter((breach) => breach.name.startsWith(`forearm${letter}.`)
      || breach.name.startsWith(`wrist${letter}.`));
    turns[side] = {
      pronation: body[`forearm${letter}.pronation`],
      flexion: body[`wrist${letter}.flexion`],
      radial: body[`wrist${letter}.radial`],
      past: mine.map((breach) => `${breach.name} ${breach.value.toFixed(0)} (${breach.min} to ${breach.max})`),
      thumbTwist: Math.abs(twistAngle(last, ALONG) * DEG),
    };
  }
  return turns;
}

/** The line a side's turns make, from the reads of it once his hands are on the sheet. */
export function turnsLine(side: Side, turns: HandTurns[]): string {
  const ranges = WRIST_ANGLES.map((angle) => {
    const values = turns.map((turn) => turn[angle]);
    const [least, most] = angle === 'pronation' ? ROM['forearm.pronation'] : ROM[`wrist.${angle}`];
    return `${angle} ${Math.min(...values).toFixed(0)} to ${Math.max(...values).toFixed(0)} (${least} to ${most})`;
  });
  const twist = Math.max(...turns.map((turn) => turn.thumbTwist));
  return `  his ${side} hand on its forearm: ${ranges.join(', ')}; its thumb's last joint twisted `
    + `${twist.toFixed(0)} degrees at the most (${THUMB_TWIST_MOST})`;
}

/** What is wrong with a side's turns: a wrist past its range, a thumb's last joint turned on its bone. */
export function turnsProblems(side: Side, turns: { frame: number; turn: HandTurns }[]): string[] {
  const problems: string[] = [];
  const past = turns.filter(({ turn }) => turn.past.length);
  if (past.length) {
    const first = past[0];
    const share = `${past.length} of ${turns.length} reads`;
    problems.push(`${WRIST_RANGE_CANARY.name}: his ${side} wrist is past its range at frame ${first.frame} `
      + `(${share}): ${first.turn.past.join(', ')}`);
  }
  const twisted = turns.filter(({ turn }) => turn.thumbTwist > THUMB_TWIST_MOST);
  if (twisted.length) {
    const worst = twisted.reduce((a, b) => (a.turn.thumbTwist > b.turn.thumbTwist ? a : b));
    problems.push(`${THUMB_TWIST_CANARY.name}: his ${side} thumb's last joint is turned ${worst.turn.thumbTwist
      .toFixed(0)} degrees about its bone at frame ${worst.frame} (${twisted.length} of ${turns.length} reads, `
      + `${THUMB_TWIST_MOST} at the most): a hinge turns on no bone`);
  }
  return problems;
}

/** the canary's problem, and what it plants: the palm turned away from the sheet's middle, past square to the
 *  eyes as the hold was (each forearm turned 109 degrees, wringing the mage's skin at the wrist: from the owner,
 *  "you dont see warped forearms or what ?") */
export const WRIST_RANGE_CANARY = {
  name: 'a wrist past its range',
  what: "the palm turned away from the sheet's middle, past square to the eyes",
};

/** the canary's problem, and what it plants: the whole roll onto the pad taken by the thumb's last joint */
export const THUMB_TWIST_CANARY = {
  name: 'its thumb twisted at its last joint',
  what: 'the thumb\'s roll onto its pad taken by its last joint alone',
};
