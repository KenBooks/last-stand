// Round 6's moments of the tavern as the player sees them (`lab tavern --looks --round6`, Kenneth's round 6): the
// keeper wiping the bar through several circles, his rag on the top every frame; his turn on the spot as a strip of
// frames, the pivot beside the turn main had before round 5 (`KEEPER_PIVOT.on` 0), his feet in every frame; and the
// hero's own: sat on a bar stool by E with a mug in hand, and walking while he drinks.
import { Vec3 } from './sceneApi.ts';
import type { Frame, Lab, Pictured, Tile } from './lab';
import { G } from '../../../src/state';
import { KEEPER_PIVOT, type TavernKeeper } from '../../../src/world/tavernKeeper';
import type { Keeper } from '../../../src/entities/models/keeper';
import type { Spot } from '../../../src/data/tavern';
import { BAR, BAR_STOOL_X, BAR_STOOLS } from '../../../src/data/tavern';
import { drinkChoice } from '../../../src/game/drinkChoice';
import { tavernLink } from '../../../src/net/tavernLink';
import { stand, viewAs } from './houses';
import { satWhole } from './sit';

/** where the turn's strips are taken: the open floor before the bar, as the hops' fixture (room m) */
const TURN_AT: Spot = { x: 1.8, z: 1.2, facing: 0 };
/** a strip's frames: one every `EVERY` frames, at most `MOST` of them */
const EVERY = 5, MOST = 24;
/** the wipe's frames: one every `WIPE_EVERY` frames (a circle is about 2.7 s), `WIPE_MOST` of them */
const WIPE_EVERY = 20, WIPE_MOST = 8;
/** how long a moment is waited for (frames) */
const WAIT = 3000;
/** the hero's place by the door while the keeper works (room m) */
const BY_DOOR: [number, number] = [0.3, 2.9];

/** What it gives `lab tavern`. */
export interface Found { moments: Pictured[]; problems: string[] }

/** Round 6's moments, each as the player sees it. */
export async function round6Looks(lab: Lab, tv: TavernKeeper, keeper: Keeper): Promise<Found> {
  const moments: Pictured[] = [], problems: string[] = [];
  await stand(lab, BY_DOOR, Math.PI / 2);
  await viewAs(lab, 'top');
  moments.push(...await turnStrips(lab, tv, keeper, problems));
  moments.push(...await wipeStrip(lab, tv, keeper, problems));
  moments.push(...await heroMoments(lab, tv, problems));
  return { moments, problems };
}

/** His half turn on the spot from rest, a strip of frames from beside him, as it is and as main turned before round 5. */
async function turnStrips(lab: Lab, tv: TavernKeeper, keeper: Keeper, problems: string[]): Promise<Pictured[]> {
  const out: Pictured[] = [];
  const on = KEEPER_PIVOT.on;
  try {
    for (const [name, pivoting] of [['now', 1], ['before round 5', 0]] as const) {
      KEEPER_PIVOT.on = pivoting;
      tv.hop(TURN_AT);
      if (!await until(lab, () => tv.doing().step === 'hop wait')) {
        problems.push(`round 6: he never came to the turn's place (${name})`);
        continue;
      }
      await lab.step(40);
      tv.hop({ ...TURN_AT, facing: TURN_AT.facing + Math.PI });
      const tiles: Tile[] = [];
      // (when each part of it began: his walk's step, his feet, his turn)
      const began = new Map<string, number>();
      for (let f = 0; f < EVERY * MOST && tiles.length < MOST; f++) {
        await lab.step(1);
        const part = `${tv.doing().step}: ${tv.doing().foot.replace(/,.*/, '').replace(/ \d+%.*/, '')}`;
        if (!began.has(part)) began.set(part, f);
        if (f % EVERY === 0) tiles.push(...frameOf(lab, keeper, `${(f / 60).toFixed(2)} s`));
      }
      const parts = [...began].map(([part, f]) => `${part} from ${(f / 60).toFixed(2)} s`).join('; ');
      out.push({ label: `40-turn-${pivoting ? 'now' : 'before'}`, tiles,
        notes: [`a half turn on the spot from rest, ${name}: a frame every ${(EVERY / 60).toFixed(2)} s from his side, `
          + `his feet in every frame${pivoting ? ` (his pivot ${tv.doing().pivoted || 'not done yet'})` : ''}`, parts] });
      await until(lab, () => tv.doing().step === 'hop wait');
    }
  } finally {
    KEEPER_PIVOT.on = on;
  }
  return out;
}

/** a frame of him for a strip: from beside where he started, his whole body and his feet, the hero hidden */
function frameOf(lab: Lab, keeper: Keeper, view: string): Tile[] {
  const at = keeper.root.getWorldPosition(new Vec3()).setY(0.9);
  const facing = G.player.facing;
  G.player.facing = TURN_AT.facing;
  lab.model.root.visible = false;
  const tiles = lab.capture(['left'], { at, distance: 4.2 }).map((tile) => ({ ...tile, view }));
  lab.model.root.visible = true;
  G.player.facing = facing;
  return tiles;
}

/** His bar wiped through several circles, from the hero's side of the bar: the whole screen once, and a strip of
 *  frames close on his hands. */
async function wipeStrip(lab: Lab, tv: TavernKeeper, keeper: Keeper, problems: string[]): Promise<Pictured[]> {
  tv.setTask('wipeBar');
  if (!await until(lab, () => tv.doing().step === 'wipe bar')) {
    problems.push(`round 6: he never wiped the bar (${tv.doing().job}: ${tv.doing().step})`);
    return [];
  }
  // (once his hand has come onto the bar)
  await lab.step(60);
  const out: Pictured[] = [await lab.screen('41-wipe-bar-top', ['wiping the bar standing, from above'])];
  const tiles: Tile[] = [];
  for (let f = 0; tiles.length < WIPE_MOST && f < WIPE_EVERY * WIPE_MOST * 2; f++) {
    await lab.step(1);
    if (tv.doing().step !== 'wipe bar') break;
    if (f % WIPE_EVERY) continue;
    // (framed on his wiping hand, a little over the top: framed on his middle, his hand worked at the frame's edge)
    const hands: [Vec3, Vec3] = [new Vec3(), new Vec3()];
    keeper.hands(hands);
    const facing = G.player.facing;
    G.player.facing = keeper.root.rotation.y;
    lab.model.root.visible = false;
    tiles.push(...lab.capture(['front'], { at: hands[1].setY(hands[1].y + 0.08), distance: 1.1 })
      .map((tile) => ({ ...tile, view: `${(f / 60).toFixed(2)} s` })));
    lab.model.root.visible = true;
    G.player.facing = facing;
  }
  out.push({ label: '41-wipe-bar', tiles, notes: [`wiping the bar standing, from the hero's side of it: a frame every `
    + `${(WIPE_EVERY / 60).toFixed(2)} s, his rag on the top under his palm, his other hand at his side`] });
  return out;
}

/** The hero's moments: E on a bar stool with a mug in hand (he sits, nothing drunk), and walking as he drinks. */
async function heroMoments(lab: Lab, tv: TavernKeeper, problems: string[]): Promise<Pictured[]> {
  const out: Pictured[] = [];
  const room = G.arena.rooms!.tavern.group, myId = tavernLink.self() || 'me';
  const give = async (): Promise<number> => {
    const id = tv.mugs.mugs.find((m) => m.place.at === 'shelf')?.id;
    if (id === undefined) return -1;
    tv.mugs.move(id, { at: 'hero', who: myId }, { full: 1, dirty: false, held: true });
    for (let f = 0; f < 60 && !drinkChoice.shown; f++) await lab.step(1);
    return id;
  };
  // (a mug in hand, the pointer on a bar stool, E: he goes to sit)
  const stoolZ = BAR_STOOLS[3];
  G.player.walkTo = null;
  G.player.place(room.localToWorld(new Vec3(BAR_STOOL_X - 0.9, 0, stoolZ + 0.6)), Math.PI / 2);
  G.player.sits = true;
  await lab.step(20);
  const held = await give();
  const stool = room.localToWorld(new Vec3(BAR_STOOL_X, 0.72, stoolZ));
  for (let f = 0; f < 40; f++) await lab.step(1, () => ({ aim: stool }));
  const lit = G.player.sitting.pointed;
  await lab.step(1, () => ({ keys: ['e'], aim: stool }));
  // (the mug read every frame till he's sat: still his, held at the lift, undrunk)
  let lost = '';
  const keeps = (): boolean => {
    const mug = held >= 0 ? tv.mugs.get(held) : undefined;
    if (!lost && (!mug || mug.place.at !== 'hero' || mug.held !== true || mug.full < 0.99)) {
      lost = mug ? `${mug.place.at}, ${mug.held ? 'held' : 'not held'}, full ${mug.full.toFixed(2)}` : 'no mug';
    }
    return satWhole(G.player.sitting.pose);
  };
  const sat = await until(lab, keeps, 600, () => ({ aim: stool }));
  await lab.step(20, () => ({ aim: stool }));
  keeps();
  if (!lit) problems.push('round 6: the stool was never outlined before E');
  if (!sat) problems.push('round 6: E on a stool with a mug never sat him');
  if (lost) problems.push(`round 6: E on a stool with a mug: the mug wasn't kept held and undrunk as he sat (${lost})`);
  const said = lost ? `the mug NOT kept: ${lost}` : 'the mug still in his hand, held, undrunk';
  out.push(await lab.screen('42-sat-with-a-mug', [`E on a bar stool with a mug in hand: ${sat ? 'sat' : 'NOT sat'}, ${said}`]));
  // (close on the hand holding it: the drink's hand, his right as the ranger)
  out.push(lab.picture('42-sat-with-a-mug-close', ['front', 'left'], [`sat with his mug, close on its hand: ${said}`],
    { focus: 'handR', distance: 1.3 }));
  // (drunk sat down after; then up again)
  G.player.sits = false;
  G.player.sitting.clear();
  await lab.step(30);
  if (held >= 0) tv.mugs.move(held, { at: 'shelf', slot: held }, { full: 0, dirty: false, held: false });
  await lab.step(30);
  // (walking as he drinks, from his side at the swallows)
  G.player.place(room.localToWorld(new Vec3(BAR.x - 2.2, 0, 0.6)), Math.PI);
  await lab.step(20);
  const drunk = await give();
  if (drunk < 0) problems.push('round 6: no mug to walk with');
  else {
    drinkChoice.choose('drink');
    for (let f = 0; f < 60; f++) await lab.step(1, () => ({ keys: ['w'] }));
    out.push(lab.picture('43-walking-drinking', ['left', 'front'], ['walking at half his pace as he drinks, the mug at his lips'], { focus: 'head', distance: 2.2 }));
    for (let f = 0; f < 50; f++) await lab.step(1, () => ({ keys: ['w'] }));
    out.push(await lab.screen('43-walking-drinking-top', ['walking as he drinks, from above']));
    await until(lab, () => G.player.casting === null, 600);
  }
  return out;
}

/** frames stepped till `done` (true) or `most` of them (false), with `input` each */
async function until(lab: Lab, done: () => boolean, most = WAIT, input?: () => Frame): Promise<boolean> {
  for (let f = 0; f < most; f++) {
    if (done()) return true;
    await lab.step(1, input);
  }
  return done();
}
