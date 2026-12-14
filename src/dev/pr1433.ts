// Direct link to the handover. Keep the challenge boards and actual reward untouched.
import { prepareLedgerScore } from '../core/ledgerScore';
import { faceCamera, settleCamera } from '../core/renderer';
import { CHALLENGE_IDS } from '../data/challenges';
import { Vec3 } from '../engine/api/index.ts';
import { enterRoom, roomHere } from '../game/rooms';
import { villageObject } from '../game/village';
import { G } from '../state';
import { heroSelectOpen } from '../ui/heroSelect';
import { loadingLeft } from '../ui/loading';
import { playHandOver } from '../ui/screens/artifact/handOver';
import { openTalk } from '../ui/screens/talk/talk';

export function startPr1433(): void {
  const query = new URLSearchParams(location.search);
  if (query.get('at') !== 'hollis' || query.has('room')) return;
  if (location.hostname !== 'pr-1433.ls.wellscoped.dev' && !(import.meta.env.DEV && query.has('pr1433'))) return;
  prepareLedgerScore();
  const enter = (): void => {
    if (G.mode !== 'menu' || roomHere()) return;
    if (heroSelectOpen() || G.arena.hallShown) {
      requestAnimationFrame(enter);
      return;
    }
    enterRoom('library');
    const until = performance.now() + 30000;
    const offer = (): void => {
      if (G.mode !== 'menu' || G.players.length > 1) return;
      if (!roomHere() && performance.now() < until) {
        requestAnimationFrame(offer);
        return;
      }
      if (roomHere() !== 'library') return;
      const him = villageObject('scholar')!;
      const [x, z] = him.stand;
      const facing = Math.atan2(him.at[0] - x, him.at[1] - z);
      G.player.place(new Vec3(x, G.player.pos.y, z), facing);
      faceCamera(facing);
      settleCamera(G.player.pos);
      openTalk('scholar', () => playHandOver(CHALLENGE_IDS.length, () => false));
    };
    requestAnimationFrame(offer);
  };
  void loadingLeft.then(enter);
}
