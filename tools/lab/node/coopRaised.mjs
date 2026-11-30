// `lab coop --scenarios raised`: a hero down between waves holds the next wave until he's raised and chooses
// (page/coopRaised.ts; from play: "when player is res'ed between waves... next wave automatically starts, it should
// not"). The party's wave is cleared to the choice, the guest falls, the host presses C: the choice must stay on
// every game while the guest is down. The host raises him: the choice must stay, shown to him, until he presses C
// too, and then the next wave's countdown must come on every game. Main counted only the heroes standing, so the
// host's C alone began the next wave over the guest lying there. `--canary` counts a downed hero's vote as given,
// which must be caught.
import { STEP_FRAMES, leaveForLobby, pressTogether, toTheChoice, untilButton } from './coopChoiceKit.mjs';
import { waitFor } from './coopEnd.mjs';

/** the frames the host's C is given to start the wave over the downed guest (it came within a turn on main) */
const HELD_FRAMES = 180;
/** the frames the host holds the revive key by him (2.3 s raise it) */
const RAISE_FRAMES = 200;

/** Steps every page a turn at a time until `done` holds of `page`'s word on its heroes, at most `limit` frames. */
async function untilRaised(pair, call, page, done, limit) {
  let seen = await call(page, 'coopRaisedSeen');
  for (let frames = 0; !done(seen) && frames < limit; frames += pair.turnFrames) {
    await pair.run(pair.turnFrames);
    seen = await call(page, 'coopRaisedSeen');
  }
  return { seen, met: done(seen) };
}

/** The phases every game shows now, as a line's words. */
const phasesOf = (states) => states.map((state) => state.phase).join(', ');

/** The guest falls at the choice, the host continues: the choice must wait for him. Returns a problem, or null. */
async function heldForTheDowned(pair, call, lines) {
  const [host, guest] = pair.pages;
  await call(guest, 'coopFall');
  const down = await untilRaised(pair, call, host, (seen) => seen.partnerDowned, STEP_FRAMES);
  if (!down.met) return 'raised: the guest fell, and the host never showed him down';
  await pressTogether(pair, call, [0], 'c');
  const states = await pair.run(HELD_FRAMES);
  lines.push(`the guest down, the host's C: after ${HELD_FRAMES} frames the games show ${phasesOf(states)}`);
  if (states.some((state) => state.phase !== 'cleared')) return 'raised: the host\'s C began the wave over the downed';
  return null;
}

/** The host raises the guest, who must be offered the choice and hold the wave until he takes it. */
async function raisedThenChooses(pair, call, lines) {
  const [host, guest] = pair.pages;
  if (!await call(host, 'coopStandByPartner')) return ['raised: the host has no partner to raise'];
  await call(host, 'coopHold', { frame: { keys: ['e'] } });
  const up = await untilRaised(pair, call, guest, (seen) => !seen.downed, RAISE_FRAMES);
  await call(host, 'coopHold', { frame: null });
  if (!up.met) return ['raised: the host held E by the guest, and he was never raised'];
  const offered = await untilButton(pair, call, guest, (shown) => shown.pressable, STEP_FRAMES);
  const states = await pair.run(pair.turnFrames);
  lines.push(`raised: the guest offered Continue ${offered.met}, the games show ${phasesOf(states)}`);
  const problems = [];
  if (!offered.met) problems.push('raised: the guest, raised between waves, was never offered the choice');
  const begun = states.some((state) => state.phase !== 'cleared');
  if (begun) problems.push('raised: the wave began as the guest was raised');
  await pressTogether(pair, call, [1], 'c');
  const next = await waitFor(pair, (all) => all.every((state) => state.phase === 'countdown'), STEP_FRAMES);
  lines.push(`the guest's C: the next wave's countdown on every game ${next.met}`);
  if (!next.met) problems.push('raised: both pressed C, and the next wave never came on every game');
  return problems;
}

/**
 * Plays it on `pair` (its run started). Returns the problems, its lines added to `lines`; leaves every game in the
 * lobby.
 */
export async function raisedBetweenWaves(pair, call, lines, { canary }) {
  const choice = await toTheChoice(pair, call, 'raised');
  if (choice) return [choice];
  if (canary) await call(pair.host, 'coopVoteForDowned', { on: true });
  const held = await heldForTheDowned(pair, call, lines);
  if (canary) await call(pair.host, 'coopVoteForDowned', { on: false });
  const problems = held ? [held] : [];
  if (!held) problems.push(...await raisedThenChooses(pair, call, lines));
  await leaveForLobby(pair, call);
  if (!canary) return problems;
  lines.push(`canary: a downed hero's vote counted ${held ? 'caught' : 'went unseen'}`);
  return held ? [] : ['canary missed: a downed hero\'s vote counted went unseen'];
}
