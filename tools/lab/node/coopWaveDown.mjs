// `lab coop --scenarios wave-down`: a hero down as his party wins the wave (page/coopWaveDown.ts; from play: "if
// fallen, and you were not revived, and there is still time left (but wave was beaten), when wave completed, it should
// auto revive you"). Three rounds on a pair:
// - time left: the guest falls with his bag holding a few finds, the host clears the wave: on both games the guest
//   must stand, his bag whole, and be offered Continue;
// - time run out: the guest falls in the next wave's countdown and his clock is run out as the wave is won: he must
//   stay fallen for good on both games;
// - every partner gone: in a run of its own, the guest falls at the choice and the host banks: the guest must stand,
//   his bag whole, and be offered the choice, now his alone.
// Before, every hero down as the wave ended fell for good and lost his bag. `--canary` plays that old rule on the
// host, which the first round must catch.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { STEP_FRAMES, beginRun, pressTogether, toTheChoice, untilButton } from './coopChoiceKit.mjs';
import { waitFor } from './coopEnd.mjs';
import { OUT } from './paths.mjs';

/** where `--pictures` puts the screens */
const PICTURES = join(OUT, 'coop');
/** the finds put in the guest's bag before he falls */
const FINDS = 3;

/** One game's word, as a line's words. */
function said(seen) {
  const own = seen.out ? `out ${seen.out}` : seen.downed ? 'down' : seen.standing ? 'standing' : 'neither';
  const partner = seen.partnerOut ? `out ${seen.partnerOut}`
    : seen.partnerDowned ? 'down' : seen.partnerStanding ? 'standing' : 'neither';
  return `${seen.phase}, his own hero ${own} (bag ${seen.bag}, Health ${seen.life}), his partner ${partner}`;
}

/** Steps every page a turn at a time until `done` holds of both games' words, at most `limit` frames. */
async function untilSeen(pair, call, done, limit) {
  const read = () => Promise.all(pair.pages.map((page) => call(page, 'coopWaveDownSeen')));
  let seen = await read();
  for (let frames = 0; !done(seen) && frames < limit; frames += pair.turnFrames) {
    await pair.run(pair.turnFrames);
    seen = await read();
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

/** The guest falls with finds in his bag, and both games show him down. Returns his bag's size, or a problem. */
async function guestFalls(pair, call, what) {
  const [, guest] = pair.pages;
  const bag = await call(guest, 'coopWaveDownFill', { count: FINDS });
  await call(guest, 'coopWaveDownFall');
  const down = await untilSeen(pair, call, ([host, own]) => host.partnerDowned && own.downed, STEP_FRAMES);
  return down.met ? { bag } : { problem: `${what}: the guest fell, and the games never both showed him down` };
}

/** Whether the guest stands on both games, his bag as it was and nobody out. */
const upOnBoth = (bag) => ([host, own]) => own.standing && !own.out && own.bag >= bag
  && host.partnerStanding && !host.partnerOut;

/** The guest is offered Continue on his own game. Returns a problem, or null. */
async function offeredTheChoice(pair, call, lines, what) {
  const offered = await untilButton(pair, call, pair.pages[1], (shown) => shown.pressable, STEP_FRAMES);
  lines.push(`${what}: the guest offered Continue ${offered.met}`);
  return offered.met ? null : `${what}: the guest, up after the wave, was never offered the choice`;
}

/** From the choice, both press C and the next wave is held in its countdown. Returns a problem, or null. */
async function onToTheNextWave(pair, call, what) {
  await pressTogether(pair, call, [0, 1], 'c');
  const counting = await waitFor(pair, (states) => states.every((state) => state.phase === 'countdown'), STEP_FRAMES);
  if (!counting.met) return `${what}: both pressed C, and the next wave's countdown never came`;
  await call(pair.pages[0], 'coopHoldRun');
  return null;
}

/** Round one: down with time left as the wave is won. Returns the problems. */
async function upAsTheWaveEnds(pair, call, lines, shots) {
  const choice = await toTheChoice(pair, call, 'time left');
  if (choice) return [choice];
  const next = await onToTheNextWave(pair, call, 'time left');
  if (next) return [next];
  const fell = await guestFalls(pair, call, 'time left');
  if (fell.problem) return [fell.problem];
  await snap(pair, call, lines, shots, 'down-as-wave-ends');
  for (const page of pair.pages) await call(page, 'coopClearWave');
  const cleared = await waitFor(pair, (states) => states.every((state) => state.phase === 'cleared'), STEP_FRAMES);
  if (!cleared.met) return ['time left: the wave never came to the choice on every game'];
  const up = await untilSeen(pair, call, upOnBoth(fell.bag), STEP_FRAMES);
  lines.push(`time left, the wave won: host ${said(up.seen[0])}; guest ${said(up.seen[1])}`);
  if (!up.met) {
    await snap(pair, call, lines, shots, 'after-the-wave');
    return ['time left: the guest, down with time on his clock as the wave was won, never got up whole'];
  }
  const offered = await offeredTheChoice(pair, call, lines, 'time left');
  await snap(pair, call, lines, shots, 'after-the-wave');
  return offered ? [offered] : [];
}

/** Round two: down with his clock run out as the wave is won. Returns the problems; leaves the run ended for him. */
async function fallenWithNoTimeLeft(pair, call, lines) {
  const [host] = pair.pages;
  const next = await onToTheNextWave(pair, call, 'time run out');
  if (next) return [next];
  const fell = await guestFalls(pair, call, 'time run out');
  if (fell.problem) return [fell.problem];
  if (!await call(host, 'coopWaveDownBledOut')) return ['time run out: the host had no downed partner to run out'];
  for (const page of pair.pages) await call(page, 'coopClearWave');
  const fallen = ([seen, own]) => seen.partnerOut === 'dead' && own.out === 'dead';
  const out = await untilSeen(pair, call, fallen, STEP_FRAMES);
  lines.push(`time run out, the wave won: host ${said(out.seen[0])}; guest ${said(out.seen[1])}`);
  return out.met ? [] : ['time run out: the guest, his clock run out as the wave was won, was not fallen on both'];
}

/** Round three, a run of its own: down at the choice as the host banks. Returns the problems. */
async function upAsThePartnerBanks(pair, call, lines) {
  const begun = await beginRun(pair, call);
  if (begun) return [`partner banks: ${begun}`];
  const choice = await toTheChoice(pair, call, 'partner banks');
  if (choice) return [choice];
  const fell = await guestFalls(pair, call, 'partner banks');
  if (fell.problem) return [fell.problem];
  if (!await call(pair.pages[0], 'coopWaveDownBank')) return ['partner banks: the host could not bank at the choice'];
  const up = await untilSeen(pair, call, upOnBoth(fell.bag), STEP_FRAMES);
  lines.push(`down at the choice, the host banked: host ${said(up.seen[0])}; guest ${said(up.seen[1])}`);
  if (!up.met) return ['partner banks: the guest, down as his last partner banked, never got up whole'];
  const offered = await offeredTheChoice(pair, call, lines, 'partner banks');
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

/**
 * Plays it on `pair` (its run started). Returns the problems, its lines added to `lines`; leaves every game in the
 * lobby.
 */
export async function downAsTheWaveEnds(pair, call, lines, { canary, pictures = false }) {
  const shots = { pictures, rule: canary ? 'old' : 'new' };
  if (canary) await call(pair.host, 'coopWaveDownOldRule', { on: true });
  const first = await upAsTheWaveEnds(pair, call, lines, shots);
  if (canary) await call(pair.host, 'coopWaveDownOldRule', { on: false });
  if (!canary && !first.length) first.push(...await fallenWithNoTimeLeft(pair, call, lines));
  await homeByBanking(pair, call);
  if (canary) {
    lines.push(`canary: the old rule, every hero down as the wave ends fallen, ${first.length ? 'caught' : 'went unseen'}`);
    return first.length ? [] : ['canary missed: the old rule went unseen'];
  }
  if (first.length) return first;
  const banked = await upAsThePartnerBanks(pair, call, lines);
  await homeByBanking(pair, call);
  return banked;
}
