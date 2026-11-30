// `lab death --combo a,b,c`: skills cast one after another at the same foes, a player's quick succession, each body
// followed through what every one of them does (from play: "for launching a brute into stratosphere I had it several
// times after I cast few skills in succession, so try 2-3 skills combo on him, but was definitely skills ,not RMB and
// not LMB"). A first pass with foes that can't die finds what the whole combo deals each; then a pass for each share
// of that in `SHARES`, the foes holding it, so they fall early, midway and late in the combo, while the other skills'
// storms, blasts and frost still reach their bodies. Each body is judged as `lab death` judges one (`bodyProblems`:
// flown past 6 m up, under the floor, in a prop, posed off its points...). Its canary throws a body straight up.
// `--awake` leaves the foes up and fighting as it lands (walking in, a slam's crouch, a throw: the lab's foes are
// otherwise stood dazed, so none was ever killed mid-action), the hero struck by nothing and the aim on their middle.
import type * as THREE from 'three';
import type { Lab, Pictured, Report } from './lab';
import type { Enemy } from '../../../src/entities/enemy';
import { G } from '../../../src/state';
import { bindKnown, skillNamed, type BoundSkill } from './cast';
import {
  STANDS, TRACE_HEAD, bodyProblems, castAt, fixtureOf, foesAt, passLine, placesFor, type Cast, type DeathOptions,
} from './death';

/** the shares of the whole combo's damage the foes hold, pass by pass: killed early, midway and at its end */
const SHARES = [0.3, 0.6, 0.9];
/** the life of a foe that can't die in the first pass */
const UNDYING = 1e7;

/** What each foe was dealt in all, from now on. */
function dealtInAll(foes: Enemy[]): number[] {
  const dealt = foes.map(() => 0);
  foes.forEach((foe, i) => {
    const takeDamage = foe.takeDamage.bind(foe);
    foe.takeDamage = (amount, info) => {
      dealt[i] += amount;
      return takeDamage(amount, info);
    };
  });
  return dealt;
}

/** `aim` moved to the middle of the foes still standing (none: left where it is). */
function aimAtTheStanding(foes: Enemy[], aim: THREE.Vector3): void {
  const standing = foes.filter((foe) => foe.alive);
  if (!standing.length) return;
  aim.set(0, 0, 0);
  for (const foe of standing) aim.add(foe.pos);
  aim.divideScalar(standing.length);
}

/** The combo's skills, bound as the player would bind them, named as `lab death --skills` names one. */
function comboSkills(wanted: string[]): BoundSkill[] {
  for (const name of wanted) bindKnown(name);
  return wanted.map((name) => skillNamed(name));
}

/** One pass of the combo at foes holding `lives` (each, by its place), on a fresh set-up; with `dealt` read too. */
async function comboPass(
  lab: Lab, options: DeathOptions, wanted: string[], lives: number[], label: string, canary: boolean,
): Promise<{ cast: Cast; dealt: number[] }> {
  G.arena.restoreProps();
  await lab.setup(fixtureOf(options));
  const hero = G.player;
  const skills = comboSkills(wanted);
  hero.cooldowns.clear();
  hero.stats.crit = 0;
  const first = skills[0];
  const stand = STANDS[first.def.impl] ?? { count: 3, ahead: 5, across: 1 };
  const { spots, aim } = placesFor(stand, hero.pos, hero.facing);
  const foes = await foesAt(lab, spots, spots.map((_, i) => lives[i] ?? UNDYING));
  const dealt = dealtInAll(foes);
  const plan = { canary, pictures: options.pictures, trace: Boolean(options.trace) && !canary, label };
  if (!options.awake) return { cast: await castAt(lab, skills, foes, aim, plan), dealt };
  for (const foe of foes) foe.dazed = 0;
  // (no blow lands on him, as none lands on a guard: a brute's slam would have him down before the combo's end)
  hero.takeDamage = () => null;
  const follow = () => aimAtTheStanding(foes, aim);
  lab.beforeFrame.push(follow);
  try {
    return { cast: await castAt(lab, skills, foes, aim, plan), dealt };
  } finally {
    lab.beforeFrame.splice(lab.beforeFrame.indexOf(follow), 1);
  }
}

/** `lab death --combo`: the combo's passes, a line each, and a problem for each thing a body did that it can't. */
export async function deathCombo(lab: Lab, options: DeathOptions, wanted: string[]): Promise<Report> {
  const named = wanted.join(' then ') + (options.awake ? ', the foes awake' : '');
  const scout = await comboPass(lab, options, wanted, [], `${named}, undying`, false);
  const whole = scout.dealt;
  const each = whole.map((dealt) => dealt.toFixed(0)).join(', ');
  const lines = [`${G.player.cls.id}, the combo ${named}: dealt each foe ${each}`];
  const problems: string[] = [];
  const moments: Pictured[] = [];
  let thrownUp = false;
  for (const share of SHARES) {
    const label = `${named}, the foes holding ${Math.round(share * 100)}% of it`;
    const lives = whole.map((each) => Math.max(1, each * share));
    const { cast } = await comboPass(lab, options, wanted, lives, label, options.canary);
    lines.push(passLine(label, cast));
    moments.push(...cast.moments);
    const found = new Set(cast.bodies.flatMap(bodyProblems));
    if (!cast.bodies.length) found.add('nothing fell');
    for (const problem of found) lines.push(`  ! ${problem}`);
    if (cast.trace.length) lines.push(TRACE_HEAD, ...cast.trace);
    if (options.canary) thrownUp ||= [...found].some((problem) => problem.startsWith('a body flew'));
    else problems.push(...[...found].map((problem) => `${named}, ${Math.round(share * 100)}%: ${problem}`));
  }
  if (options.canary) {
    lines.push(`canary: thrown up ${thrownUp ? 'caught' : 'missed'}`);
    if (!thrownUp) problems.push('the canary\'s body thrown up went unseen');
  }
  return { text: lines.join('\n'), problems, moments };
}
