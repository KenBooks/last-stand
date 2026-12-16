// The Hall of Records with every trophy (first PR 1424's preview seed): `?trophies=all` opens it, each boss shown
// beaten even to a returning player with an empty cabinet. Only the display gets sample defeats: no profile, save
// slot, ledger or cloud record is changed. Developer mode alone (a PR's preview, a dev build); `lab trophies
// --preview` uses it.
import { TROPHIES } from '../data/houses';
import { enterRoom, roomHere, seeRecordsBy, writeRecords } from '../game/rooms';
import { G } from '../state';
import { heroSelectOpen } from '../ui/heroSelect';
import { loadingLeft } from '../ui/loading';

export function startTrophiesLink(): void {
  const query = new URLSearchParams(location.search);
  if (query.get('trophies') !== 'all') return;

  // Reopening the ledger, switching heroes and entering the house again all redraw these same mounts.
  // (the house is built as it's first walked into: the records it's shown are seen through this from then on)
  seeRecordsBy(records => {
    const slain = { ...records.slain };
    for (const boss of Object.keys(TROPHIES) as (keyof typeof TROPHIES)[]) {
      if (!slain[boss]) slain[boss] = 1;
    }
    return { ...records, slain };
  });
  if (roomHere() === 'records') writeRecords();
  if (query.has('room')) return; // Let a co-op invitation choose where to start.

  // On a first visit the hall of heroes owns the camera until a hero has been chosen.
  const enter = (): void => {
    if (G.mode !== 'menu' || roomHere()) return;
    if (heroSelectOpen() || G.arena.hallShown) {
      requestAnimationFrame(enter);
      return;
    }
    enterRoom('records');
  };
  void loadingLeft.then(enter);
}
