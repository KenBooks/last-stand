// Show the full Hall of Records in the trophy PR, even to a returning player with an empty cabinet.
// Only the display gets sample defeats. No profile, save slot, ledger or cloud record is changed.
import { TROPHIES } from '../data/houses';
import { enterRoom, roomHere, writeRecords } from '../game/rooms';
import { G } from '../state';
import { heroSelectOpen } from '../ui/heroSelect';
import { loadingLeft } from '../ui/loading';

export function startPr1424(): void {
  const query = new URLSearchParams(location.search);
  if (location.hostname !== 'pr-1424.ls.wellscoped.dev' && !(import.meta.env.DEV && query.has('pr1424'))) return;
  if (query.get('trophies') === 'earned') return;

  // Reopening the ledger, switching heroes and entering the house again all redraw these same mounts.
  const room = G.arena.rooms.records;
  const show = room.showRecords!;
  room.showRecords = records => {
    const slain = { ...records.slain };
    for (const boss of Object.keys(TROPHIES) as (keyof typeof TROPHIES)[]) {
      if (!slain[boss]) slain[boss] = 1;
    }
    show({ ...records, slain });
  };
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
