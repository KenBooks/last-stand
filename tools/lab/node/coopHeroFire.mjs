// `lab coop --scenarios hero-fire`: friendly fire between heroes in a co-op run (game/friendlyFire.ts; from the owner:
// "lets add friendly fire for players too... on by default", "a slider.... default to 50%... min 0 (no damage), max
// 100%"). Held in the run's countdown, each game deals its partner's stand-in a hit of a known size, and the partner's
// own game must take the room's share of it through his resistance, and no more than `PVP.hitMost` of his life from a
// huge one; the stand-in must count as none of the run's foes. `--canary`: the host's game takes the whole of the
// guest's hit (its share 1), which must read as the share missed.

/** the hit dealt, the room's share as the game opens a room, and what the struck hero takes of a huge one */
const RAW_HIT = 100;
const ROOM_SHARE = 0.5;
const HIT_MOST = 0.6;
/** how far a reading may stand off what's expected (the rows' rounding to hundredths) */
const ROUNDING = 0.05;
/** frames for the stand-ins to stand, and the most a hit's word may take to reach its hero */
const STAND_FRAMES = 30;
const TOLD_MOST = 120;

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

/** One hit of `amount` from `sender` to `target`, and what the target took of it. */
async function dealAndRead(pair, callPage, sender, target, amount) {
  const read = () => callPage(target, 'coopHeroFireTaken');
  const before = await read();
  const deal = await callPage(sender, 'coopHeroFireDeal', { amount });
  const after = await readOnceChanged(pair, read, before);
  return { before, deal, took: after.taken - before.taken, after };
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
  return problems;
}
