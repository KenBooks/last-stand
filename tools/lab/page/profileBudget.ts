// `lab profile`'s check of the whole profile's time on a phone (src/perf/profiler.ts, `PROFILE_BUDGET_MS`): the
// profile run whole, its sections after the scene's parts with it (the breakdown, the page's parts, the frame as
// shown), on a clock that takes each of the browser's frames at least a phone's frame long. A profile's time goes by
// its frames, and this PC's come several times as fast as the S25's, so its own time says nothing: the S25's took 56
// to 77 s (42XE-0770, 13ZW-J920) while the lab's took 37. Its canary, the same profile with no time given its parts,
// must read over the budget: else the pace counts nothing.
import { profile, type Profile, type ProfileOptions, type ProfileProgress } from '../../../src/perf/profiler';
import { frameParts, type ScenePart } from '../../../src/perf/sceneParts';
import { offBy, phonePaced, saidWhole, type Paced, type Said } from './profilePace';

type LadderModule = typeof import('../../../src/perf/shownLadder');

// (found by a glob: an A/B copies this module into the other commit's tree, which may not have it)
const LADDERS = import.meta.glob<LadderModule>('../../../src/perf/shownLadder.ts', { eager: true });
const ladders: LadderModule | undefined = Object.values(LADDERS)[0];

/** a phone's frame through a profile (ms): the S25 Edge's at Very low, 21.6 ms timed (13ZW-J920), 46 a second */
export const PHONE_FRAME_MS = 1000 / 46;

/** the most a whole profile may take on a phone's pace (ms): about a minute, from the owner: "it estimates
 *  240sec... but we had a prior PR to reduce to 1min or less" */
export const WHOLE_MOST_MS = 60_000;

/** the page's parts the pause menu times (`ui/profileTab.ts`), as many, each changing nothing: their frames are
 *  what's held here, not what they show */
const PAGE_STAND_INS: ScenePart[] = [
  { name: 'a stand-in for the panels', change: () => undefined },
  { name: 'a stand-in for the pause menu', change: () => undefined },
];

/** the part whose smaller scene the lab's GPU clock stops in, once a profile before has drawn the frame of light
 *  (the ladder's quarter canvas): the S25 timed it in a second profile of a visit (13ZW-J920), so here it's a stand-in
 *  of its frames alone, changing nothing */
const PIXELS_PART = 'half the scene\'s pixels';

/** The scene's parts as a profile times them, the pixels' part a stand-in that changes nothing (`PIXELS_PART`). */
function sceneParts(): ScenePart[] {
  const standIn = (part: ScenePart): ScenePart => ({ name: part.name, change: () => undefined });
  return frameParts().map((part) => (part.name === PIXELS_PART && !part.untimed ? standIn(part) : part));
}

/** A whole profile on a phone's pace, as the pause menu asks for it: the game's parts and ladder, two page parts;
 *  what it said as it went put in `said`. */
async function pacedProfile(options: ProfileOptions, paced: Paced, said: Said[], budgetMs?: number): Promise<Profile> {
  const ladder = ladders?.shownWays();
  const onProgress = (progress: ProfileProgress): void => {
    said.push({ at: paced.clock(), done: progress.done, total: progress.total, left: progress.left });
  };
  return profile({
    ...options,
    canary: false,
    parts: sceneParts(),
    pageParts: PAGE_STAND_INS,
    eachPageFrame: undefined,
    ladder,
    budgetMs,
    onProgress,
    clock: paced.clock,
    nextFrame: paced.nextFrame,
  });
}

/** What the budget's check found: its line for the report, and its problems. */
export interface BudgetFound {
  line: string;
  problems: string[];
}

/** Why a paced profile's time says nothing, if it doesn't: a profile whose GPU clock stopped ends its parts there,
 *  and reads short. */
function unmeasured(found: Profile): string | undefined {
  if (found.clockStopped) return `the GPU's clock stopped (${found.clockLost?.last ?? 'no frame lost'})`;
  const timed = found.parts.filter((part) => !part.lost).length;
  if (timed === 0) return 'no part timed';
  return undefined;
}

/** A profile's time as a line: the whole, then each section's where it says them. */
function tookText(found: Profile): string {
  const took = found.took;
  if (!took) return `${found.seconds.toFixed(1)} s`;
  const sections = [
    `the parts ${took.parts.toFixed(1)}`,
    `the breakdown ${took.byParts.toFixed(1)}`,
    `the page's parts ${took.page.toFixed(1)}`,
    `the frame as shown ${took.ladder.toFixed(1)}`,
  ];
  return `${found.seconds.toFixed(1)} s (${sections.join(', ')})`;
}

/** where in a profile its time left is read (its share of the whole), and how far off the whole it may say */
const SAID_AT = 0.2;
const SAID_OFF_MOST = 0.35;

/** The problems of the time left the profile said, and its canary: the pane's old count, which must read off. */
function saidProblems(said: Said[], found: Profile, canary: boolean): { text: string; problems: string[] } {
  const whole = saidWhole(said, found.seconds, SAID_AT);
  if (!whole) return { text: 'no time left said', problems: ['the profile said no time left as it went'] };
  const share = Math.round(SAID_AT * 100);
  const planned = whole.planned.toFixed(1);
  const text = `${share}% in, it said ${planned} s in all (the old count ${whole.counted.toFixed(1)})`;
  const problems: string[] = [];
  if (offBy(whole.planned, found.seconds) > SAID_OFF_MOST) {
    problems.push(`${share}% into a profile of ${found.seconds.toFixed(1)} s it said ${planned} s in all`);
  }
  if (canary && offBy(whole.counted, found.seconds) <= SAID_OFF_MOST) {
    problems.push(`canary: the pane's old count, ${whole.counted.toFixed(1)} s, read within `
      + `${SAID_OFF_MOST * 100}% of ${found.seconds.toFixed(1)}`);
  }
  return { text, problems };
}

/**
 * The whole profile run on a phone's pace (`run`: paused as the pause menu's is), which must take at most
 * `WHOLE_MOST_MS` and say how long it will as it goes; with `canary`, again with no time given its parts, which
 * must take longer, and the pane's old count, which must read off.
 */
export async function budgetFound(options: ProfileOptions, realNow: () => number,
  realFrame: () => Promise<void>, canary: boolean,
  run: (profiled: () => Promise<Profile>) => Promise<Profile>): Promise<BudgetFound> {
  const problems: string[] = [];
  const most = WHOLE_MOST_MS / 1000;
  const paced = phonePaced(realNow, realFrame, PHONE_FRAME_MS);
  const said: Said[] = [];
  const found = await run(() => pacedProfile(options, paced, said));
  const why = unmeasured(found);
  if (why) problems.push(`the whole profile on a phone's pace measured nothing: ${why}`);
  if (found.seconds > most) {
    problems.push(`the whole profile took ${found.seconds.toFixed(1)} s on a phone's pace (most ${most})`);
  }
  const left = saidProblems(said, found, canary);
  problems.push(...left.problems);
  const pace = `${PHONE_FRAME_MS.toFixed(1)} ms a frame`;
  const line = `the whole profile on a phone's pace (${pace}): ${tookText(found)}, most ${most} s; ${left.text}`;
  if (!canary) return { line, problems };
  const unpaced = phonePaced(realNow, realFrame, PHONE_FRAME_MS);
  const unbound = await run(() => pacedProfile(options, unpaced, [], Number.POSITIVE_INFINITY));
  if (!(unbound.seconds > most)) {
    problems.push(`canary: with no time given its parts, the profile took ${unbound.seconds.toFixed(1)} s on a `
      + `phone's pace, not over ${most}`);
  }
  return { line: `${line}; with no time given its parts ${tookText(unbound)}`, problems };
}
