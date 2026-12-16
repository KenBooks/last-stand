// The foes a skill held on its key would strike, outlined in red in front of everything (from play, of Hailfletch:
// "lets add red silouette for enemies that are targeted by this skill", then "lets add this targeting for all
// ranger's skills"). A skill's preview names them each frame it shows (`outlineTargets`), on the player's own game
// alone; the outline goes as soon as a frame names none, watched by an effect of its own, so no skill has to say it
// let go. One outline shows at a time (ui/overlay/outline.ts): this takes it while it has foes to show and gives it
// back as it has none, as a ping's and the downed heroes' do.
import { addEffect } from '../../fx/effects';
import { outline, outlinedLook } from '../../ui/overlay/outline';
import { queryFoeRadius } from '../../world/foeGrid';
import type { Node } from '../../engine/api/index.ts';
import type { Enemy } from '../../entities/enemy';

/** the outline's colour: Quarry Mark's red, the game's for a foe aimed at */
const RED = 0xff3030;

/** whether targets are outlined at all (`lab targets --canary` turns it off, which its measure must catch) */
export const TARGET_OUTLINE = { on: true };

/** the roots outlined now: a list kept the same while its foes are, so nothing is made again each frame */
let shown: Node[] = [];
/** whether a preview named its foes since the watch last looked, and whether the watch is on */
let named = false;
let watching = false;

const ours = (): boolean => shown.length > 0 && outlinedLook()?.root === shown[0];

/** The outline let go, if it's ours. */
function letGo(): void {
  if (ours()) outline(null);
  shown = [];
}

/** Each frame: the outline let go once a frame passes with no preview naming its foes. */
function watch(): void {
  if (watching) return;
  watching = true;
  addEffect({
    update() {
      if (named) {
        named = false;
        return true;
      }
      letGo();
      watching = false;
      return false;
    },
    dispose() {
      letGo();
      watching = false;
    },
  });
}

/** This frame's targets of the local hero's held skill, outlined at `strength` (0 to 1); none: no outline. */
export function outlineTargets(foes: Iterable<Enemy>, strength = 1): void {
  if (!TARGET_OUTLINE.on) return;
  named = true;
  watch();
  const roots: Node[] = [];
  for (const foe of foes) {
    if (foe.alive && foe.ensureRig()) roots.push(foe.obj);
  }
  if (!roots.length || strength <= 0) {
    letGo();
    return;
  }
  const same = roots.length === shown.length && roots.every((root, i) => root === shown[i]);
  if (!same) shown = roots;
  outline(shown, RED, strength);
}

/** The foes outlined as targets now (tools/lab reads them). */
export const targetsOutlined = (): readonly Node[] => (ours() ? shown : []);

const _near: Enemy[] = [];

/** The foes with any of them inside the circle round (x, z) of radius `r` that `takes` says it would strike, into
 *  `out` (emptied first). */
export function foesWithin(x: number, z: number, r: number, takes: (foe: Enemy) => boolean, out: Enemy[]): Enemy[] {
  out.length = 0;
  _near.length = 0;
  queryFoeRadius(x, z, r + 2, _near);
  for (const foe of _near) {
    const reach = r + foe.radius;
    if ((foe.pos.x - x) ** 2 + (foe.pos.z - z) ** 2 < reach * reach && takes(foe)) out.push(foe);
  }
  _near.length = 0;
  return out;
}
