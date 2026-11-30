// `lab snarebloom`'s saved loadout (#1056): a ranger saved with Hedgeward on his keys, before it was taken off his
// skills, must find Snarebloom Arrow on each of them as his loadout loads (from the owner: "players who have hedgeward
// bound on 3... need to autorebind to new skill, because hedgeward will not be on the bar, and not in available skills
// either"). The hero's own loadout cookie is written as such a save, his loadout loaded again as the game loads it
// (`Player.fitToGear`), and the cookie put back after. `canary` takes the class's `replaced` away for the load: each
// key then loads its default, and key 1's must be caught.
import type { Report } from './lab';
import type { SkillKey } from '../../../src/types';
import { G } from '../../../src/state';
import { readCookie, removeCookie, writeCookie } from '../../../src/core/cookies';
import { saveKey } from '../../../src/loot/saveSlots';
import { weaponStyle } from '../../../src/loot/loadout';

/** the keys the old save bound Hedgeward to: its own, and one a player rebound */
const OLD_KEYS: SkillKey[] = ['3', '1'];
/** the skill each must load */
const SUCCESSOR = 'snarebloom';

/** The hero's loadout cookie's name, as `loot/loadout.ts` names it. */
function cookieName(): string {
  const style = weaponStyle(G.player.cls, G.player.gear);
  return saveKey(`last-stand-loadout-${G.player.cls.id}${style ? '-' + style : ''}`);
}

/** The hero's loadout loaded again from what's saved, as the game loads it. */
function loadAgain(): void {
  const hero = G.player as unknown as { loadout: unknown; fitToGear(): void };
  hero.loadout = null;
  hero.fitToGear();
}

/** What each old key holds once the old save is loaded (the class's `replaced` taken away for a canary). */
function loadedFromOldSave(canary: boolean): Map<SkillKey, string | null> {
  const name = cookieName();
  const kept = readCookie(name);
  const cls = G.player.cls;
  const replaced = cls.replaced;
  const old = Object.fromEntries(OLD_KEYS.map((key) => [key, 'hedgeward']));
  writeCookie(name, JSON.stringify(old));
  if (canary) cls.replaced = undefined;
  try {
    loadAgain();
    return new Map(OLD_KEYS.map((key) => [key, G.player.skillAt(key)?.def.impl ?? null]));
  } finally {
    cls.replaced = replaced;
    if (kept === null) removeCookie(name);
    else writeCookie(name, kept);
    loadAgain();
  }
}

/** The old save's keys loaded: each must hold Snarebloom Arrow. */
export function savedHedgeward(canary: boolean): Report {
  const loaded = loadedFromOldSave(canary);
  const said = [...loaded].map(([key, impl]) => `${key} ${impl ?? 'nothing'}`).join(', ');
  const text = `a save with Hedgeward on keys ${OLD_KEYS.join(' and ')} loads: ${said}`;
  const wrong = [...loaded].filter(([, impl]) => impl !== SUCCESSOR).map(([key]) => key);
  if (!canary) {
    const problems = wrong.map((key) => `a saved Hedgeward on key ${key} loaded no ${SUCCESSOR}`);
    return { text, problems };
  }
  const caught = wrong.includes('1');
  return {
    text: `${text}; canary: no successor named ${caught ? 'caught' : 'missed'}`,
    problems: caught ? [] : ['the canary\'s loadout with no successor named went unseen'],
  };
}
