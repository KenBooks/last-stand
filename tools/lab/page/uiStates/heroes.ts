// `lab ui`'s `heroes` state (`../uiKit.ts` `Steps`): the hero selection screen opened by Change hero
// (`../uiHeroes.ts`).
import {
  closeHeroes, heroesCanaryMissed, heroesClosed, heroesShown, heroLabelPictures, openHeroes,
} from '../uiHeroes';
import type { Found, Steps } from '../uiKit';

/** The canary's plants looked for, all of them, where the tree has the hero selection screen: each one missed named
 *  (said together as "not all seen", a run gave no way to tell which went unseen). */
function heroesCanary(found: Found, state: string): Found {
  if (!document.getElementById('heroes')) return { lines: [], problems: [] };
  const missed = heroesCanaryMissed(found.problems);
  if (!missed.length) return { lines: ['  canary: the hero selection screen\'s plants caught'], problems: [] };
  const lines = missed.map((what) => `  canary: ${what} went unseen`);
  return { lines, problems: missed.map((what) => `${state}: the canary's ${what} went unseen`) };
}

const STATE: Steps = {
  order: 60,
  open: openHeroes,
  close: closeHeroes,
  check: heroesShown,
  closed: heroesClosed,
  pictures: async () => heroLabelPictures(),
  canary: heroesCanary,
};
export default STATE;
