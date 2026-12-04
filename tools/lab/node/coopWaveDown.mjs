// `lab coop --scenarios wave-down`: a hero down as his party wins the wave (page/coopWaveDown.ts; from play: "if
// fallen, and you were not revived, and there is still time left (but wave was beaten), when wave completed, it should
// auto revive you"; from Victor's review: "Should not be awarded gear for this last wave where they fell"). Four
// rounds on a pair:
// - down late, the guest: he finds a few things in the wave, falls, and the host clears the wave at once: on both
//   games he must stand and be offered Continue, his bag as it was when the wave began (that wave's finds left
//   behind, none of its reward), while the host standing gets the wave's reward;
// - down early, the host: he finds a few things, falls, and lies 10 s before the wave is cleared: the same, the other
//   way round;
// - time run out: the guest falls and his clock is run out as the wave is won: he must stay fallen for good on both;
// - every partner gone: in a run of its own, the guest falls at the choice and the host banks: the guest must stand,
//   his bag whole (the wave was won while he stood), and be offered the choice, now his alone.
// `--canary` plays two faults the first round must catch, each in a run of its own: the old rule on the host (every
// hero down as the wave ends falls for good), and the risen guest given gear anyway.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { STEP_FRAMES, beginRun, pressTogether, toTheChoice, untilButton } from './coopChoiceKit.mjs';
import { waitFor } from './coopEnd.mjs';
import { OUT } from './paths.mjs';

/** where `--pictures` puts the screens */
const PICTURES = join(OUT, 'coop');
/** the finds put in the falling hero's bag before he falls */
const FINDS = 3;
/** the frames a wave's reward takes to count in on every game (2.5 s: a few items 0.16 s apart, and the link) */
const REWARD_FRAMES = 150;
/** how long the early faller lies before the wave is won (10 s of his 25) */
const EARLY_FRAMES = 600;
/** the pages' names, by index */
const WHO = ['host', 'guest'];

/** One game's word, as a line's words. */
function said(seen) {
  const own = seen.out ? `out ${seen.out}` : seen.downed ? 'down' : seen.standing ? 'standing' : 'neither';
  const partner = seen.partnerOut ? `out ${seen.partnerOut}`
    : seen.partnerDowned ? 'down' : seen.partnerStanding ? 'standing' : 'neither';
  return `${seen.phase}, his own hero ${own} (bag ${seen.bag}, Health ${seen.life}), his partner ${partner}`;
}

/** Both games' words, as a line's words. */
const bothSaid = (seen) => `host ${said(seen[0])}; guest ${said(seen[1])}`;

/** What both games show now. */
const readBoth = (pair, call) => Promise.all(pair.pages.map((page) => call(page, 'coopWaveDownSeen')));

/** Steps every page a turn at a time until `done` holds of both games' words, at most `limit` frames. */
async function untilSeen(pair, call, done, limit) {
  let seen = await readBoth(pair, call);
  for (let frames = 0; !done(seen) && frames < limit; frames += pair.turnFrames) {
    await pair.run(pair.turnFrames);
    seen = await readBoth(pair, call);
  }
  return { seen, met: done(seen) };
}

/** the frames drawn before a picture: his fall or his rise played out, the host's clock for him come (1.5 s) */
const SETTLE_FRAMES = 90;

/**
 * With `--pictures`, the guest's screen as his game draws it once settled, into
 * `out/coop/wave-down-<moment>-<rule>.png`.
 */
async function snap(pair, call, lines, shots, moment) {
  if (!shots.pictures) return;
  mkdirSync(PICTURES, { recursive: true });
  const guest = pair.pages[1];
  await call(guest, 'coopHelperCloseIn');
  await call(guest, 'coopDrawing', { on: true });
  await pair.run(SETTLE_FRAMES);
  await guest.screenshot({ path: join(PICTURES, `wave-down-${moment}-${shots.rule}.png`) });
  await call(guest, 'coopDrawing', { on: false });
  lines.push(`pictured ${moment}: the guest's screen (${shots.rule})`);
}

/** Whether the hero of page `who` is down on both games. */
const downOnBoth = (who) => (seen) => seen[who].downed && seen[1 - who].partnerDowned;

/** Whether the hero of page `who` stands on both games, nobody out. */
const upOnBoth = (who) => (seen) => seen[who].standing && !seen[who].out
  && seen[1 - who].partnerStanding && !seen[1 - who].partnerOut;

/** The hero of page `who` falls with finds in his bag, and both games show him down. Returns a problem, or null. */
async function falls(pair, call, who, what) {
  const page = pair.pages[who];
  await call(page, 'coopWaveDownFill', { count: FINDS });
  await call(page, 'coopWaveDownFall');
  const down = await untilSeen(pair, call, downOnBoth(who), STEP_FRAMES);
  return down.met ? null : `${what}: the ${WHO[who]} fell, and the games never both showed him down`;
}

/** The hero of page `who` is offered Continue on his own game. Returns a problem, or null. */
async function offeredTheChoice(pair, call, lines, who, what) {
  const offered = await untilButton(pair, call, pair.pages[who], (shown) => shown.pressable, STEP_FRAMES);
  lines.push(`${what}: the ${WHO[who]} offered Continue ${offered.met}`);
  return offered.met ? null : `${what}: the ${WHO[who]}, up after the wave, was never offered the choice`;
}

/**
 * From the choice, both press C and the next wave is held in its countdown, the last wave's reward let count in.
 * Returns a problem, or null.
 */
async function onToTheNextWave(pair, call, what) {
  await pressTogether(pair, call, [0, 1], 'c');
  const counting = await waitFor(pair, (states) => states.every((state) => state.phase === 'countdown'), STEP_FRAMES);
  if (!counting.met) return `${what}: both pressed C, and the next wave's countdown never came`;
  await call(pair.pages[0], 'coopHoldRun');
  await pair.run(REWARD_FRAMES);
  return null;
}

/**
 * The spoils as the wave ended against the bags as it began: the risen hero's as it began, his partner's grown by
 * the wave's reward. Returns the problems.
 */
function spoilsJudged(before, after, who, what) {
  const problems = [];
  const risen = WHO[who];
  const gained = after[who].bag - before[who].bag;
  if (gained !== 0) {
    problems.push(`${what}: the ${risen}, down as the wave was won, kept ${gained} more than his bag held as it began`
      + ` (${before[who].bag} then, ${after[who].bag} now): that wave's spoils must be left behind`);
  }
  const partner = 1 - who;
  if (after[partner].bag <= before[partner].bag) {
    problems.push(`${what}: the ${WHO[partner]}, standing as the wave was won, was given none of its reward`
      + ` (${before[partner].bag} as it began, ${after[partner].bag} now): the check read nothing`);
  }
  return problems;
}

/**
 * Down with time left as the wave is won: from the run's choice on to the next wave, the hero of page `who` finds a
 * few things and falls, lies `lies` frames, and the wave is cleared. Returns the problems.
 */
async function upAsTheWaveEnds(pair, call, lines, shots, { who, lies, what }) {
  const next = await onToTheNextWave(pair, call, what);
  if (next) return [next];
  const before = await readBoth(pair, call);
  const fell = await falls(pair, call, who, what);
  if (fell) return [fell];
  if (lies) await pair.run(lies);
  if (who === 1) await snap(pair, call, lines, shots, 'down-as-wave-ends');
  for (const page of pair.pages) await call(page, 'coopClearWave');
  const cleared = await waitFor(pair, (states) => states.every((state) => state.phase === 'cleared'), STEP_FRAMES);
  if (!cleared.met) return [`${what}: the wave never came to the choice on every game`];
  const up = await untilSeen(pair, call, upOnBoth(who), STEP_FRAMES);
  if (!up.met) {
    lines.push(`${what}, the wave won: ${bothSaid(up.seen)}`);
    return [`${what}: the ${WHO[who]}, down with time on his clock as the wave was won, never got up`];
  }
  await pair.run(REWARD_FRAMES);
  const after = await readBoth(pair, call);
  lines.push(`${what}, the wave won: ${bothSaid(after)}`);
  lines.push(`${what}: bags as the wave began, host ${before[0].bag} and guest ${before[1].bag}; the ${WHO[who]}`
    + ` found ${FINDS} before he fell`);
  const problems = spoilsJudged(before, after, who, what);
  const offered = await offeredTheChoice(pair, call, lines, who, what);
  if (who === 1) await snap(pair, call, lines, shots, 'after-the-wave');
  return offered ? [...problems, offered] : problems;
}

/** the first two rounds: the guest down just before the wave is won, the host down early in it */
const LATE = { who: 1, lies: 0, what: 'guest down late' };
const EARLY = { who: 0, lies: EARLY_FRAMES, what: 'host down early' };

/** Down with his clock run out as the wave is won. Returns the problems; leaves the run ended for him. */
async function fallenWithNoTimeLeft(pair, call, lines) {
  const [host] = pair.pages;
  const what = 'time run out';
  const next = await onToTheNextWave(pair, call, what);
  if (next) return [next];
  const fell = await falls(pair, call, 1, what);
  if (fell) return [fell];
  if (!await call(host, 'coopWaveDownBledOut')) return [`${what}: the host had no downed partner to run out`];
  for (const page of pair.pages) await call(page, 'coopClearWave');
  const fallen = ([seen, own]) => seen.partnerOut === 'dead' && own.out === 'dead';
  const out = await untilSeen(pair, call, fallen, STEP_FRAMES);
  lines.push(`${what}, the wave won: ${bothSaid(out.seen)}`);
  return out.met ? [] : [`${what}: the guest, his clock run out as the wave was won, was not fallen on both`];
}

/** A run of its own: down at the choice as the host banks. Returns the problems. */
async function upAsThePartnerBanks(pair, call, lines) {
  const what = 'partner banks';
  const begun = await beginRun(pair, call);
  if (begun) return [`${what}: ${begun}`];
  const choice = await toTheChoice(pair, call, what);
  if (choice) return [choice];
  await pair.run(REWARD_FRAMES);
  const fell = await falls(pair, call, 1, what);
  if (fell) return [fell];
  const before = await readBoth(pair, call);
  if (!await call(pair.pages[0], 'coopWaveDownBank')) return [`${what}: the host could not bank at the choice`];
  const whole = (seen) => upOnBoth(1)(seen) && seen[1].bag === before[1].bag;
  const up = await untilSeen(pair, call, whole, STEP_FRAMES);
  lines.push(`down at the choice, the host banked: ${bothSaid(up.seen)}`);
  if (!up.met) return [`${what}: the guest, down as his last partner banked, never got up with his bag whole`];
  const offered = await offeredTheChoice(pair, call, lines, 1, what);
  return offered ? [offered] : [];
}

/**
 * Every game back in the lobby by banking: each hero still standing at the choice banks, and the summaries are
 * closed as the run ends. (Leave the run, held in the pause menu, left the player in the run here and in
 * `coop --scenarios raised` on main as of 3 Dec 2026, so the rounds end by the choice instead.)
 */
async function homeByBanking(pair, call) {
  for (const page of pair.pages) await call(page, 'coopWaveDownBank');
  for (let tries = 0; tries < 3; tries++) {
    const home = await waitFor(pair, (states) => states.every((state) => state.mode === 'menu'), STEP_FRAMES);
    for (const [index, state] of home.states.entries()) {
      if (state.summary) await call(pair.pages[index], 'coopSummaryDone');
    }
    if (home.met) break;
  }
  await pair.run(pair.turnFrames);
}

/** The first round with one canary planted, `plant(on)` setting it. Returns its line's verdict and the problems. */
async function canaryRound(pair, call, lines, shots, { name, plant, freshRun }) {
  if (freshRun) {
    const begun = await beginRun(pair, call);
    if (begun) return [`canary ${name}: ${begun}`];
  }
  const choice = await toTheChoice(pair, call, LATE.what);
  await plant(true);
  const caught = choice ? [choice] : await upAsTheWaveEnds(pair, call, lines, shots, LATE);
  await plant(false);
  await homeByBanking(pair, call);
  lines.push(`canary: ${name}, ${caught.length ? 'caught' : 'went unseen'}`);
  return caught.length ? [] : [`canary missed: ${name} went unseen`];
}

/** The canaries, each in a run of its own. Returns the problems. */
async function canaries(pair, call, lines, shots) {
  const oldRule = (on) => call(pair.host, 'coopWaveDownOldRule', { on });
  const gearAnyway = (on) => call(pair.pages[1], 'coopWaveDownGearAnyway', { on });
  return [
    ...await canaryRound(pair, call, lines, shots,
      { name: 'the old rule, every hero down as the wave ends fallen', plant: oldRule, freshRun: false }),
    ...await canaryRound(pair, call, lines, { ...shots, pictures: false },
      { name: 'the risen guest given gear for the wave he fell in', plant: gearAnyway, freshRun: true }),
  ];
}

/**
 * Plays it on `pair` (its run started). Returns the problems, its lines added to `lines`; leaves every game in the
 * lobby.
 */
export async function downAsTheWaveEnds(pair, call, lines, { canary, pictures = false }) {
  const shots = { pictures, rule: canary ? 'old' : 'new' };
  if (canary) return canaries(pair, call, lines, shots);
  const choice = await toTheChoice(pair, call, LATE.what);
  const problems = choice ? [choice] : await upAsTheWaveEnds(pair, call, lines, shots, LATE);
  if (!problems.length) problems.push(...await upAsTheWaveEnds(pair, call, lines, shots, EARLY));
  if (!problems.length) problems.push(...await fallenWithNoTimeLeft(pair, call, lines));
  await homeByBanking(pair, call);
  if (problems.length) return problems;
  const banked = await upAsThePartnerBanks(pair, call, lines);
  await homeByBanking(pair, call);
  return banked;
}
