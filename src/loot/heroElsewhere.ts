// Another tab of the game (or an installed window beside a tab) writing the save of the hero this one plays: the hero
// is played from that save here too, so this tab's next save (a bank, gear worn, a look picked, a curio moved) doesn't
// write its older copy over it. Every save writes the whole profile, and with both open on one hero a curio bought or
// moved in one was gone at the other's next save, gear and records with it (from play, Kenneth's: "does not seem that
// the curios save very well"; `npm run lab -- curiosave`'s steps in another tab). Taken where `canTake` says (the
// lobby: a run's hero is never swapped under the player, as a cloud download's isn't, `loot/cloud.ts`).
import { profileKey } from './profile';

/** `took` called when another tab writes the save of the hero `playing` names, in the save slot in play, while
 *  `canTake`; storage's own `storage` event, which only another tab's write sends. */
export function onHeroWrittenElsewhere(playing: () => string, canTake: () => boolean, took: () => void): void {
  addEventListener('storage', (event: StorageEvent) => {
    if (event.key === null || event.key !== profileKey(playing()) || event.newValue === null) return;
    if (canTake()) took();
  });
}
