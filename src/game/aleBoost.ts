// The Ember & Oak's ale, drunk to the end, fortifies the hero for his next run (from Kenneth's round 3: "+5% max
// health for the next run", "Cant stack health boosts btw, only one. But after battle you can drink another and
// increase health"): his life's most `ALE_BOOST.life` more, from the run's start for `ALE_BOOST.waves` waves or until
// the run ends, whichever is first. One at a time: a second ale before the run adds nothing, and once that run is over
// a fresh one fortifies him again. Each game its own hero's (`Player.recomputeStats` reads `aleLifeShare` for the
// local hero alone); kept for the visit, not saved. Quickstep Cider's quicker walking and Bramblebite Bitter's harder
// hits go the same way, and one beer holds him at a time: a different one drunk takes the last one's place.
import { ALE_BOOST, BITTER_BOOST, BREWS, CIDER_BOOST, type BrewId } from '../data/tavern';
import { G } from '../state';
import { on } from '../events';

/** the beer in him: which (`brew`), waiting for the next run (`waiting`), or how many of the run's waves it still
 *  lasts (`waves`) */
export const aleBoost = { brew: 'ale' as BrewId, waiting: false, waves: 0 };

/** (a switch for `lab tavern --canary`: a second ale stacked on the first, which its check must catch) */
export const ALE_STACKS = { canary: false };

/** a beer drunk to the end by the local hero: whether it took (false: that one already holds him, it isn't stacked).
 *  A different one takes the last one's place, waiting for the next run. */
export function aleDrunk(brew: BrewId = 'ale'): boolean {
  const holds = aleBoost.waiting || aleBoost.waves > 0;
  if (ALE_STACKS.canary && holds && brew === 'ale' && aleBoost.brew === 'ale') {
    aleBoost.waves = -1;
    return true;
  }
  if (holds && aleBoost.brew === brew) return false;
  const inRun = aleBoost.waves > 0;
  Object.assign(aleBoost, { brew, waiting: true, waves: 0 });
  if (inRun) G.player?.recomputeStats(G.player.equipped);
  return true;
}

/** whether `brew` is in effect now, in a run */
const working = (brew: BrewId): boolean => aleBoost.brew === brew && aleBoost.waves > 0;

/** the share of his life's most the boost gives the local hero now (1: none) */
export function aleLifeShare(): number {
  // (the canary's stacked second ale: two boosts, one on the other)
  if (aleBoost.waves === -1) return (1 + ALE_BOOST.life) ** 2;
  return working('ale') ? 1 + ALE_BOOST.life : 1;
}

/** the share of his walking pace Quickstep Cider gives the local hero now (1: none) */
export function aleSpeedShare(): number {
  return working('cider') ? 1 + CIDER_BOOST.speed : 1;
}

/** the share of every hit's damage Bramblebite Bitter gives the local hero now (1: none) */
export function aleDamageShare(): number {
  return working('bitter') ? 1 + BITTER_BOOST.damage : 1;
}

/** a run begins for the local hero (not training, not a duel): a waiting beer taken into it, before his stats are
 *  made (`startRun`) */
export function aleRunBegins(): void {
  if (aleBoost.waves === -1) {
    aleBoost.waiting = false;
    return;
  }
  if (!aleBoost.waiting) return;
  aleBoost.waiting = false;
  aleBoost.waves = BREWS[aleBoost.brew].waves;
}

/** the local hero's run is over (banked or lost): what's left of the beer gone, his stats made again without it */
export function aleRunEnds(): void {
  if (aleBoost.waves === 0) return;
  aleBoost.waves = 0;
  G.player?.recomputeStats(G.player.equipped);
}

// (a wave won uses one of the beer's waves up; the last, and that figure is his own again, his life's share kept)
on('waveCleared', () => {
  if (G.run?.training || G.run?.duel || aleBoost.waves <= 0) return;
  if (--aleBoost.waves === 0) G.player?.recomputeStats(G.player.equipped);
});
