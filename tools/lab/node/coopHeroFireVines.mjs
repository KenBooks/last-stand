// `lab coop --scenarios hero-fire`'s vines (#1056): each game's hero's Snarebloom vines catching his partner, told to
// the partner's own game, which must hold him for the room's share of their time and have him take that share of a
// quarter more from the foes while they hold. `canary` gives the host's game no share as the guest's vines come, as
// with friendly fire off: the host never held must be caught.

/** the vines' time as a full draw's bloom gives it (s), and the extra share a rooted hero takes before the room's */
const VINES = 2.5;
const TAKEN = 0.25;
/** how far a reading may stand off what's expected: the time the word took to come (s), and the rows' rounding */
const LINK_MOST = 0.6;
const ROUNDING = 0.01;
/** the most frames the word may take to reach its hero */
const TOLD_MOST = 120;

/** The struck page's hold, as soon as it holds him (or as it stands after `TOLD_MOST` frames). */
async function readOnceHeld(pair, callPage, target) {
  let held = await callPage(target, 'coopHeroFireRooted');
  for (let frames = 0; frames < TOLD_MOST && held.left <= 0; frames += pair.turnFrames) {
    await pair.turn(pair.turnFrames);
    held = await callPage(target, 'coopHeroFireRooted');
  }
  return held;
}

/** One direction's vines: `sender`'s hero catches `target`'s, whose own game is read. Returns its line and problems. */
async function oneWay(pair, callPage, { sender, target, direction, share, planted }) {
  if (planted) await callPage(target, 'coopHeroFireShare', { share: 0 });
  const told = await callPage(sender, 'coopHeroFireSnare', { seconds: VINES });
  const held = await readOnceHeld(pair, callPage, target);
  if (planted) await callPage(target, 'coopHeroFireShare', { share });
  const wantLeft = VINES * share, wantTaken = TAKEN * share;
  const line = `${direction}: vines of ${VINES} s, held ${held.left.toFixed(2)} s on arrival (${wantLeft.toFixed(2)} `
    + `less the link's delay), taking ${(held.taken * 100).toFixed(1)}% more from foes (${wantTaken * 100}%)`;
  const wrong = [];
  if (!told.known) return { line, wrong: ['hero-fire: this tree has no vines on partners (game/friendlyFire.ts)'] };
  if (!told.caught) wrong.push(`hero-fire: ${direction}: no partner's stand-in to catch`);
  if (held.left > wantLeft + ROUNDING || held.left < wantLeft - LINK_MOST) {
    wrong.push(`hero-fire: ${direction}: held ${held.left.toFixed(2)} s, wants up to ${wantLeft.toFixed(2)}`);
  }
  if (Math.abs(held.taken - wantTaken) > ROUNDING) {
    wrong.push(`hero-fire: ${direction}: takes ${(held.taken * 100).toFixed(1)}% more, wants ${wantTaken * 100}%`);
  }
  return { line, wrong };
}

/**
 * Each game's vines on its partner, the room's `share` set on both. Returns the problems found, its lines added to
 * `lines`.
 */
export async function vinesOnPartners(pair, callPage, lines, { roles, share, canary }) {
  const problems = [];
  for (const page of pair.pages) await callPage(page, 'coopHeroFireShare', { share });
  // (a stand-in goes while his game's share is none, as a canary before this one leaves it, and comes back a frame
  // after it's given one again)
  await pair.turn(pair.turnFrames);
  for (const [index, sender] of pair.pages.entries()) {
    const target = pair.pages[1 - index];
    const direction = `${roles[index]}'s vines on ${roles[1 - index]}`;
    // (the host's game the guest's target: given no share, it must hold no one)
    const planted = canary && index === 1;
    const { line, wrong } = await oneWay(pair, callPage, { sender, target, direction, share, planted });
    if (!planted) {
      lines.push(line);
      problems.push(...wrong);
      continue;
    }
    const caught = wrong.length > 0;
    lines.push(`${line}; canary: no share taken ${caught ? 'caught' : 'went unseen'}`);
    if (!caught) problems.push('hero-fire: the canary\'s vines with no share went unseen');
  }
  return problems;
}
