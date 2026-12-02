// The keeper wiping the bar as Kenneth filmed it (round 7's clip, `lab tavern --looks --round7`'s first part): the hero
// stood at the bar facing him, as Kenneth did, so he comes and wipes it as he waits; the screen as the player sees it
// over the shoulder, and a strip from before him close on his hand and the towel through a few of his strokes, read by
// `barWipe.ts` meanwhile.
import { Node, Vec3 } from './sceneApi.ts';
import type { Lab, Pictured, Tile } from './lab';
import { G } from '../../../src/state';
import { BAR, PLACES } from '../../../src/data/tavern';
import { keeperTalk, type TavernKeeper } from '../../../src/world/tavernKeeper';
import type { Keeper } from '../../../src/entities/models/keeper';
import { viewAs } from './houses';
import { BarWipeWatch } from './barWipe';

/** how long he's given to begin wiping, how long he's watched at it before the pictures, the strip's frames: one every
 *  `EVERY`, `MOST` of them (frames) */
const WIPE_IN = 3000, SETTLE = 120, EVERY = 9, MOST = 14;
/** the most frames waited for a spell of wiping to come on in full after a rest */
const SPELL_IN = 1200;
/** where the hero stands: before the bar, across it from where the keeper wipes (m off the bar's front) */
const OFF_BAR = 0.55;
/** how far the strip's frames are taken from his hand, and the picture of him whole from his chest (m) */
const CLOSE = 1.1, WHOLE = 2.4;
/** where the hero goes once the bar's pictured: by the door, far from the bar (room m) */
const AWAY = { x: -4.6, z: 3.3 };

/** What it gives `lab tavern`. */
export interface Wiped { lines: string[]; problems: string[]; moments: Pictured[] }

/** The bar wiped, seen from its front. */
export async function wipeLooks(lab: Lab, tv: TavernKeeper, keeper: Keeper): Promise<Wiped> {
  const room = keeper.root.parent!, watch = new BarWipeWatch();
  // (the hero at the bar before his stand, facing him, as Kenneth stood, talking with him: he comes and wipes the bar as
  // he waits; a hero already served stood there alone keeps him at it for `COME_TO_BAR.linger` s, too short a strip)
  const facing = Math.PI / 2;
  G.player.walkTo = null;
  G.player.place(room.localToWorld(new Vec3(BAR.x - BAR.half - OFF_BAR, 0, PLACES.tap.z)), facing);
  keeperTalk.talking = true;
  try {
    return await wipedAtTheBar(lab, tv, keeper, room, watch);
  } finally {
    keeperTalk.talking = false;
    // (the hero away from the bar after: stood there unserved, he calls him back to the tap from whatever he's set to)
    G.player.place(room.localToWorld(new Vec3(AWAY.x, 0, AWAY.z)), facing);
  }
}

/** him come to the bar before the hero and watched wiping it, pictured */
async function wipedAtTheBar(lab: Lab, tv: TavernKeeper, keeper: Keeper, room: Node,
  watch: BarWipeWatch): Promise<Wiped> {
  const lines: string[] = [], problems: string[] = [], moments: Pictured[] = [];
  let begun = false;
  for (let f = 0; f < WIPE_IN && !begun; f++) {
    await lab.step(1);
    begun = tv.doing().step === 'attend';
  }
  if (!begun) return { lines, problems: [`round 8: he never came to wipe the bar before the hero (${tv.doing().job}: ${tv.doing().step})`], moments };
  await viewAs(lab, 'top');
  for (let f = 0; f < SETTLE; f++) {
    await lab.step(1);
    watch.read(keeper, room, tv.doing().step, `${tv.doing().job}: ${tv.doing().step}, the rag ${tv.doing().rag}`, tv.doing().wiping);
  }
  moments.push(await lab.screen('60-wipe-bar-top', ['wiping the bar as the hero waits at it, the screen from above']));
  moments.push({ label: '60-wipe-bar-front', tiles: wholeOf(lab, keeper),
    notes: ['from the bar\'s front, where the hero stands (Kenneth\'s clip)'] });
  // (the strip begun as a wipe comes on in full: he wipes in spells, resting between, round 9)
  let rested = false, waited = 0, restFor = 0;
  // (at the wait itself: between one wait and the next a frame of no step reads 1, and the strip began mid-rest)
  for (let f = 0; f < SPELL_IN && !(rested && tv.doing().step === 'attend' && tv.doing().wiping === 1); f++) {
    await lab.step(1);
    watch.read(keeper, room, tv.doing().step, `${tv.doing().job}: ${tv.doing().step}, the rag ${tv.doing().rag}`, tv.doing().wiping);
    rested ||= tv.doing().wiping < 1;
    waited++;
    // (a second into a rest between his spells, pictured once: his hand still on the towel, looking round the room)
    restFor = tv.doing().step === 'attend' && tv.doing().wiping === 0 ? restFor + 1 : 0;
    if (restFor === 60 && !moments.some((moment) => moment.label === '60-wipe-bar-rest')) {
      moments.push({ label: '60-wipe-bar-rest', tiles: wholeOf(lab, keeper),
        notes: ['resting between his spells of wiping, from the bar\'s front (round 9)'] });
    }
  }
  const tiles: Tile[] = [], above: Tile[] = [];
  const shares: number[] = [];
  for (let f = 0; tiles.length < MOST && f < EVERY * MOST * 2; f++) {
    await lab.step(1);
    watch.read(keeper, room, tv.doing().step, `${tv.doing().job}: ${tv.doing().step}, the rag ${tv.doing().rag}`, tv.doing().wiping);
    if (tv.doing().job !== 'attend') {
      lines.push(`round 8: he left the bar ${(f / 60).toFixed(2)} s into the strip, for ${tv.doing().job}: ${tv.doing().step} (${tv.doing().where})`);
      break;
    }
    shares.push(tv.doing().wiping);
    if (f % EVERY) continue;
    tiles.push(...frameOf(lab, keeper, `${(f / 60).toFixed(2)} s`, 'front'));
    above.push(...frameOf(lab, keeper, `${(f / 60).toFixed(2)} s`, 'plan'));
  }
  moments.push({ label: '61-wipe-bar-strip', tiles, notes: ['his hand on the towel through his strokes, from before him across '
    + `the bar, a frame every ${(EVERY / 60).toFixed(2)} s`] });
  // (seen level with the bar the towel is edge on: its stripes and the hand's lie on it read from over it)
  moments.push({ label: '62-wipe-bar-above', tiles: above, notes: ['the same frames from straight over his hand'] });
  lines.push(`round 9: the strip begun ${(waited / 60).toFixed(2)} s after the first picture, his wipe in it ${Math.min(...shares).toFixed(2)} to ${Math.max(...shares).toFixed(2)} of a stroke (${tv.doing().job}: ${tv.doing().step})`);
  lines.push(watch.said());
  problems.push(...watch.problems());
  return { lines, problems, moments };
}

/** a strip's frame framed on his wiping hand, the hero hidden: from before him across the bar, or from over it */
function frameOf(lab: Lab, keeper: Keeper, when: string, view: 'front' | 'plan'): Tile[] {
  const hands: [Vec3, Vec3] = [new Vec3(), new Vec3()];
  keeper.hands(hands);
  return fromBefore(lab, keeper, hands[1], CLOSE, view).map((tile) => ({ ...tile, view: when }));
}

/** him whole from before him across the bar, framed between his chest and the bar's top */
function wholeOf(lab: Lab, keeper: Keeper): Tile[] {
  const chest = keeper.joints.chest.getWorldPosition(new Vec3());
  return fromBefore(lab, keeper, chest.setY(chest.y - 0.25), WHOLE);
}

/** a close-up from before him (the lab's `front`, turned by the hero's facing: turned his way meanwhile), the hero
 *  hidden */
function fromBefore(lab: Lab, keeper: Keeper, at: Vec3, distance: number,
  view: 'front' | 'plan' = 'front'): Tile[] {
  const facing = G.player.facing;
  G.player.facing = keeper.root.rotation.y;
  lab.model.root.visible = false;
  const tiles = lab.capture([view], { at, distance });
  lab.model.root.visible = true;
  G.player.facing = facing;
  return tiles;
}
