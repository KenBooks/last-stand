// `lab coop --scenarios hero-fire`: friendly fire between heroes in a co-op run (game/friendlyFire.ts; from the owner:
// "lets add friendly fire for players too... on by default", "a slider.... default to 50%... min 0 (no damage), max
// 100%"). Held in the run's countdown, each game deals its partner's stand-in a hit of a known size, and the partner's
// own game must take the room's share of it through his resistance, and no more than `PVP.hitMost` of his life from a
// huge one; the stand-in must count as none of the run's foes. `--canary`: the host's game takes the whole of the
// guest's hit (its share 1), which must read as the share missed.

import { vinesOnPartners } from './coopHeroFireVines.mjs';

/** the hit dealt, the room's share as the game opens a room, and what the struck hero takes of a huge one */
const RAW_HIT = 100;
const ROOM_SHARE = 0.5;
const HIT_MOST = 0.6;
/** how far a reading may stand off what's expected (the rows' rounding to hundredths) */
const ROUNDING = 0.05;
/** frames for the stand-ins to stand, and the most a hit's word may take to reach its hero */
const STAND_FRAMES = 30;
const TOLD_MOST = 120;
/** the frames with no more hits after which a channel's are all in (past the link's slowest delay, 0.4 s) */
const SETTLED_FRAMES = 40;

/** The struck page's reading once it has changed from `before`, or as it stands after `TOLD_MOST` frames. */
async function readOnceChanged(pair, read, before) {
  let after = before;
  for (let frames = 0; frames < TOLD_MOST; frames += pair.turnFrames) {
    await pair.turn(pair.turnFrames);
    after = await read();
    if (after.taken !== before.taken) return after;
  }
  return after;
}

/** The struck page's reading once its hits have stopped coming: a channel's come over many frames, its last a link's
 *  delay after it ends, so it's read until a turn brings none (or `TOLD_MOST` frames have gone with none at all). */
async function readOnceSettled(pair, read, before) {
  const reached = (reading) => reading.taken + reading.blocked;
  let after = before;
  let quiet = 0;
  for (let frames = 0; frames < TOLD_MOST * 3; frames += pair.turnFrames) {
    await pair.turn(pair.turnFrames);
    const next = await read();
    quiet = reached(next) === reached(after) ? quiet + pair.turnFrames : 0;
    after = next;
    const came = reached(after) !== reached(before);
    if (came ? quiet >= SETTLED_FRAMES : frames >= TOLD_MOST) return after;
  }
  return after;
}

/** One hit of `amount` from `sender` to `target`, and what the target took of it. */
async function dealAndRead(pair, callPage, sender, target, amount) {
  const read = () => callPage(target, 'coopHeroFireTaken');
  const before = await read();
  const deal = await callPage(sender, 'coopHeroFireDeal', { amount });
  const after = await readOnceChanged(pair, read, before);
  return { before, deal, took: after.taken - before.taken, after };
}

/** Each game's shots at its partner's drawn head and chest: the head's must be a headshot, the chest's not (from
 *  play: "ranger's headshots dont work for friendly fire, they should work"). `canary` takes the host's stand-in's
 *  head away, which must be caught. */
async function headshots(pair, callPage, lines, roles, canary) {
  const problems = [];
  for (const [index, page] of pair.pages.entries()) {
    const planted = canary && index === 0;
    const shots = await callPage(page, 'coopHeroFireHead', { canary: planted });
    const of = `${roles[index]}'s shots at ${roles[1 - index]}`;
    if (!shots) {
      problems.push(`hero-fire: ${roles[index]}'s game had no stand-in for its partner to shoot`);
      continue;
    }
    const said = (shot) => (!shot.met ? 'missed' : shot.head ? 'a headshot' : 'no headshot');
    const line = `${of}: at his head ${said(shots.head)}, at his chest ${said(shots.chest)}`;
    const wrong = [];
    if (!shots.head.head) wrong.push(`hero-fire: ${of}: at his head ${said(shots.head)}`);
    if (shots.chest.head || !shots.chest.met) wrong.push(`hero-fire: ${of}: at his chest ${said(shots.chest)}`);
    if (!planted) {
      lines.push(line);
      problems.push(...wrong);
      continue;
    }
    const caught = wrong.length > 0;
    lines.push(`${line}; canary: his stand-in's head taken away ${caught ? 'caught' : 'went unseen'}`);
    if (!caught) problems.push(`hero-fire: the canary's headless stand-in went unseen`);
  }
  return problems;
}

/** Each game's HUD with its cursor on its partner: no foe's frame over him (from play: "in coop sometimes another
 *  player appears as enemy with its enemy health bar"). `canary` lets the host's stand-in pass for a foe. */
async function framedAsFoe(pair, callPage, lines, roles, canary) {
  const problems = [];
  for (const [index, page] of pair.pages.entries()) {
    const planted = canary && index === 0;
    const framed = await callPage(page, 'coopHeroFireFramed', { canary: planted });
    if (!framed) continue;
    const seen = framed.shown ? `framed as a foe ("${framed.name}")` : 'no foe framed';
    const line = `${roles[index]}'s cursor on ${roles[1 - index]}: ${seen}`;
    if (planted) {
      lines.push(`${line}; canary: his stand-in a foe ${framed.shown ? 'caught' : 'went unseen'}`);
      if (!framed.shown) problems.push(`hero-fire: the canary's stand-in passing for a foe went unseen`);
      continue;
    }
    lines.push(line);
    if (framed.shown) problems.push(`hero-fire: ${line}`);
  }
  return problems;
}

/** the frames both games are stepped before an attack, for each to show the other where he now stands (the last
 *  attack moved its caster behind his partner) */
const SETTLE_FRAMES = 90;

/** One attack of `style` from `sender` at `target`, and what the target's own game took of it. */
async function attackAndRead(pair, callPage, sender, target, style) {
  await callPage(target, 'coopHeroFireWhole');
  await pair.run(SETTLE_FRAMES);
  const read = () => callPage(target, 'coopHeroFireTaken');
  const before = await read();
  const attack = await callPage(sender, 'coopHeroFireAttack', { style });
  const after = await readOnceSettled(pair, read, before);
  return { attack, took: after.taken - before.taken, blocked: after.blocked - before.blocked };
}

/**
 * Every way of holding weapons the class has, its left button cast by each game at its partner from behind: his own
 * game must take a share of it (from play: "lightning taps have no friendly fire, pls check all default attacks for
 * this - should be in lab"). `canary` gives the host's game no share of the guest's first attack, as with none.
 */
async function defaultAttacks(pair, callPage, lines, roles, canary) {
  const problems = [];
  await callPage(pair.host, 'coopHeroFireShare', { share: ROOM_SHARE });
  const styles = await callPage(pair.host, 'coopHeroFireStyles');
  let planted = canary;
  for (const style of styles) {
    for (const [index, sender] of pair.pages.entries()) {
      const target = pair.pages[1 - index];
      const plant = planted && index === 1;
      if (plant) await callPage(pair.host, 'coopHeroFireShare', { share: 0 });
      const { attack, took, blocked } = await attackAndRead(pair, callPage, sender, target, style);
      if (plant) await callPage(pair.host, 'coopHeroFireShare', { share: ROOM_SHARE });
      const what = `${style || 'as he is'} (${attack.cast.join(', ') || 'nothing cast'})`;
      const line = `${roles[index]}'s left button ${what} at ${roles[1 - index]}: ${attack.dealt.toFixed(2)} dealt `
        + `on its screen, ${took.toFixed(2)} taken${blocked > 0 ? `, ${blocked.toFixed(2)} blocked` : ''}`;
      const missed = !attack.struck || took + blocked <= 0;
      if (plant) {
        planted = false;
        lines.push(`${line}; canary: no share taken ${missed ? 'caught' : 'went unseen'}`);
        if (!missed) problems.push(`hero-fire: the canary's attack with no share went unseen`);
        continue;
      }
      lines.push(line);
      if (missed) problems.push(`hero-fire: ${line}`);
    }
  }
  return problems;
}

/**
 * Plays it on `pair` (its run started). Returns the problems found, its lines added to `lines`.
 */
export async function heroesStrikeEachOther(pair, callPage, lines, { canary = false }) {
  const problems = [];
  const roles = ['host', 'guest'];
  const held = await callPage(pair.host, 'coopHeroFireHold');
  if (held.share === null) return ['hero-fire: this tree has no friendly fire between heroes (game/friendlyFire.ts)'];
  if (!held.held) problems.push('hero-fire: the run was past its countdown, foes about');
  await pair.run(STAND_FRAMES);
  problems.push(...await headshots(pair, callPage, lines, roles, canary));
  problems.push(...await framedAsFoe(pair, callPage, lines, roles, canary));
  if (canary) await callPage(pair.host, 'coopHeroFireShare', { share: 1 });
  for (const [index, sender] of pair.pages.entries()) {
    const target = pair.pages[1 - index];
    const direction = `${roles[index]} to ${roles[1 - index]}`;
    const { before, deal, took, after } = await dealAndRead(pair, callPage, sender, target, RAW_HIT);
    if (!deal.dealt) {
      problems.push(`hero-fire: ${roles[index]}'s game had no stand-in for its partner`);
      continue;
    }
    if (deal.counted) problems.push(`hero-fire: ${roles[index]}'s run counted ${deal.counted} foes in its countdown`);
    const resisted = 1 - before.resist / 100;
    const expected = RAW_HIT * ROOM_SHARE * resisted;
    const line = `${direction}: ${RAW_HIT} dealt, ${took.toFixed(2)} taken (${expected.toFixed(2)} expected)`;
    const missed = Math.abs(took - expected) > ROUNDING;
    if (canary && index === 1) {
      lines.push(`${line}; canary: the whole hit taken ${missed ? 'caught' : 'went unseen'}`);
      if (!missed) problems.push('hero-fire: the canary\'s whole hit went unseen');
      continue;
    }
    lines.push(line);
    if (missed) problems.push(`hero-fire: ${direction} took ${took.toFixed(2)} of ${expected.toFixed(2)}`);
    const huge = after.maxLife * 4;
    const most = after.maxLife * HIT_MOST * resisted;
    const capped = await dealAndRead(pair, callPage, sender, target, huge);
    lines.push(`${direction}: a hit of ${huge.toFixed(0)} took ${capped.took.toFixed(2)} (${most.toFixed(2)} at most)`);
    if (!capped.after.alive || capped.took > most + ROUNDING) {
      problems.push(`hero-fire: ${direction}'s huge hit took past ${HIT_MOST} of his life`);
    }
  }
  problems.push(...await defaultAttacks(pair, callPage, lines, roles, canary));
  problems.push(...await vinesOnPartners(pair, callPage, lines, { roles, share: ROOM_SHARE, canary }));
  return problems;
}
