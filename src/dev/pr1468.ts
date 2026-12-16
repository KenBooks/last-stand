// Opt-in staging for lab wordwatchpreview. Never copy a hand or the master deal to the harness.
import { enterRoom, roomHere } from '../game/rooms';
import { goUse, villageObject } from '../game/village';
import { hostRoom, joinRoom, leaveRoom, session, partnersInTavern } from '../net/session';
import { G } from '../state';
import { loadingLeft } from '../ui/loading';
import { heroSelectOpen } from '../ui/heroSelect';
import { aleBoost } from '../game/aleBoost';
import { tableSeat } from '../world/wordwatchSeats';
import { seatSpot } from '../world/seats';
import { TABLES } from '../data/tavern';

export function startPr1468(): void {
  const local = location.hostname === '127.0.0.1';
  if ((!local && location.hostname !== 'pr-1468.ls.wellscoped.dev') ||
      new URLSearchParams(location.search).get('at') !== 'wordwatch-lab') return;
  void loadingLeft.then(() => Object.assign(window, {
    __pr1468: {
      host: () => hostRoom('Linden', { kind: 'private', name: '', max: 4, password: '', friends: false }),
      join: (code: string, tag: string) => joinRoom(code, tag),
      leave: leaveRoom,
      enter: () => enterRoom('tavern'),
      sit: () => goUse(villageObject('wordwatch')!),
      spots: () => Array.from({ length: 8 }, (_, i) => {
        const table = TABLES.partyTable;
        const { x, z, yaw, hip, foot } = seatSpot(tableSeat(i)!, table.x, table.z, G.player.radius)!;
        return { x, z, f: yaw, sh: hip, sf: foot };
      }),
      state: () => ({
        ready: G.mode === 'menu' && !heroSelectOpen() && !G.arena.hallShown,
        code: session.code, status: session.status, error: session.error, room: roomHere(),
        peers: session.peers.size, here: partnersInTavern().length,
        seated: G.player.sitting.sat, guided: G.player.sitting.guided, boost: aleBoost.waiting,
        x: G.player.pos.x, z: G.player.pos.z,
      }),
    },
  }));
}
