// `lab coop --scenarios restore`: Continue after a wave makes every hero whole on his own game (page/coopRestore.ts;
// from the owner: "when player presses continue, supposed to heal them to 100%... and reset all cooldowns of all
// skills"). The party's wave is cleared to the choice, each game wounds its own hero to 30% of his Health and puts
// every skill he knows on a minute's cooldown, every player presses C, and once the next wave's countdown has begun
// on every game each must show its own hero at his whole Health and no skill cooling down. Main healed a quarter of
// his Health, on the host's game alone (a guest's own hero got nothing), and left the cooldowns as they were.
// `--canary` wounds the last guest's hero again once the countdown has begun, which must be caught.
import { STEP_FRAMES, leaveForLobby, pressTogether, toTheChoice } from './coopChoiceKit.mjs';
import { waitFor } from './coopEnd.mjs';

/** Health short of the most that still counts as whole (a rounding, never a wound) */
const LIFE_SLACK = 0.5;

/** One game's own hero as it shows him after the Continue, in a line, and its problems. */
function judgeHero(seen, tag) {
  const share = Math.round((seen.life / seen.maxLife) * 100);
  const cooling = seen.cooling.map(({ id, left }) => `${id} ${left.toFixed(1)} s`);
  const coolingText = cooling.length ? `still cooling: ${cooling.join(', ')}` : 'no skill cooling';
  const line = `${tag}: Health ${Math.round(seen.life)} of ${Math.round(seen.maxLife)} (${share}%), `
    + `${coolingText} (of ${seen.known} skills)`;
  const problems = [];
  const whole = seen.life >= seen.maxLife - LIFE_SLACK;
  if (!whole) problems.push(`restore: ${tag}'s hero was at ${share}% Health after Continue`);
  if (cooling.length) problems.push(`restore: ${tag}'s skills still cooling after Continue (${cooling.join(', ')})`);
  return { line, problems };
}

/**
 * The party, already in a run, continues a wave with every hero wounded and every skill cooling: each game must show
 * its own hero made whole. Returns the problems (with `canary`, the planted wound must be among them, and is taken
 * out once caught). Leaves every game in the lobby.
 */
export async function everyoneRestored(pair, call, lines, { tags, canary }) {
  const choice = await toTheChoice(pair, call, 'restore');
  if (choice) return [choice];
  for (const page of pair.pages) await call(page, 'coopWound');
  await pressTogether(pair, call, [...pair.pages.keys()], 'c');
  const next = await waitFor(pair, (states) => states.every((state) => state.phase === 'countdown'), STEP_FRAMES);
  if (!next.met) return ['restore: every player pressed C, and the next wave never came on every game'];
  const last = pair.pages.length - 1;
  if (canary) await call(pair.pages[last], 'coopWound');
  const problems = [];
  for (const [index, page] of pair.pages.entries()) {
    const judged = judgeHero(await call(page, 'coopRestoreSeen'), tags[index]);
    lines.push(judged.line);
    problems.push(...judged.problems);
  }
  await leaveForLobby(pair, call);
  if (!canary) return problems;
  const planted = (problem) => problem.startsWith(`restore: ${tags[last]}'s`);
  const caught = problems.some(planted);
  lines.push(`canary: ${tags[last]}'s hero wounded again after Continue ${caught ? 'caught' : 'missed'}`);
  const rest = problems.filter((problem) => !planted(problem));
  return caught ? rest : [...rest, `canary missed: ${tags[last]}'s hero wounded after Continue went unseen`];
}
