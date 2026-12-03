// What `lab tavern` reads of the bar's call (Kenneth's notes on the keeper): a hero given an ale stood at the bar calls
// him no longer, a talk opened with him does ("Opening the talk menu with him should: that alone is his sign").
import { Vec3 } from './sceneApi.ts';
import type { Lab, Pictured } from './lab';
import { G } from '../../../src/state';
import { keeperTalk, type TavernKeeper } from '../../../src/world/tavernKeeper';
import { villageObject } from '../../../src/game/village';
import { tavernLink } from '../../../src/net/tavernLink';
import type { Stepper } from './takeAle';

const RATE = 60;
/** the bar's call: how long he's watched not coming for a served hero at the bar, and given to come for a talk (frames) */
const NOT_CALLED_FOR = 6 * RATE, TALK_CALLS_IN = 8 * RATE, SETTLE_IN = 10 * RATE;

/** What a fixture gives `lab tavern`. */
export interface Found { lines: string[]; problems: string[]; moments: Pictured[] }

/** The bar's call once he's served this hero: stood at the bar he calls him no longer, a talk opened does. `shots`:
 *  the two moments pictured as the player sees them. */
export async function barCalls(tv: TavernKeeper, run: Stepper, lab: Lab | null): Promise<Found> {
  const lines: string[] = [], problems: string[] = [], moments: Pictured[] = [];
  const me = tavernLink.self() || 'me';
  if (!tv.served().includes(me)) {
    problems.push(`bar call: the hero was never counted served (served: ${tv.served().join(', ') || 'none'})`);
    return { lines, problems, moments };
  }
  keeperTalk.talking = false;
  standAtBar();
  // (his minding of the bar from before let go first, and a task begun)
  let settled = 0;
  for (; settled < SETTLE_IN && tv.doing().job === 'attend'; settled++) await run(1, () => ({}));
  if (tv.doing().job === 'attend') problems.push('bar call: he never left the bar with a served hero stood at it');
  let came = 0, cameAt = '';
  const jobs = new Set<string>();
  for (let f = 0; f < NOT_CALLED_FOR; f++) {
    await run(1, () => ({}));
    const d = tv.doing();
    jobs.add(d.job);
    if (d.job === 'attend' && !came++) cameAt = `${(f / RATE).toFixed(1)} s on, ${d.step}`;
  }
  if (lab) moments.push(await lab.screen('50-served-at-the-bar', ['a hero already given his ale stood at the bar: he goes on with his work']));
  lines.push(`bar call: a served hero at the bar for ${NOT_CALLED_FOR / RATE} s: ${came ? `he came to the bar (${cameAt})` : 'he went on with his work'} (${[...jobs].join(', ')})`);
  if (came) problems.push(`bar call: a served hero stood at the bar called him back to it (${cameAt})`);
  // (the talk opened: he comes)
  keeperTalk.talking = true;
  let at = -1;
  for (let f = 0; f < TALK_CALLS_IN && at < 0; f++) {
    await run(1, () => ({}));
    if (tv.doing().step === 'attend') at = f;
  }
  if (lab) moments.push(await lab.screen('51-talk-calls-him', ['the talk with him opened: he comes to the bar']));
  keeperTalk.talking = false;
  lines.push(`bar call: the talk opened: ${at < 0 ? 'he NEVER came to the bar' : `at the bar in ${(at / RATE).toFixed(1)} s`}`);
  if (at < 0) problems.push(`bar call: a talk opened with him never brought him to the bar (${tv.doing().job}: ${tv.doing().step})`);
  return { lines, problems, moments };
}

/** The hero stood before the tap at the bar, facing the keeper's stand there. */
function standAtBar(): void {
  const him = villageObject('keeper')!;
  G.player.walkTo = null;
  G.player.place(new Vec3(him.stand[0], 0, him.stand[1]), Math.atan2(him.at[0] - him.stand[0], him.at[1] - him.stand[1]));
}
