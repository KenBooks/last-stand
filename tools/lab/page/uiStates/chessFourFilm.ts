// A continuous 20 fps take. Keep the menu and camera on the game clock,
// including the walk into the chair and the three replies after the pawn.
import { fourMatch } from '../../../../src/net/fourChess';
import { G } from '../../../../src/state';
import { chessOpen } from '../../../../src/ui/screens/chess/chess';
import { fourSeats, seatSpot } from '../../../../src/world/chessTable';
import { goInto, goOut, standAt } from '../decorStand';
import type { Pictured } from '../lab';
import { asked, caught, type Steps } from '../uiKit';
import { click, point } from './chessFour';

const missing = { name: 'round', what: 'skip the opening pawn move' };
const frames: Pictured[] = [];
const STATE: Steps = {
  order: 226,
  screen: '1152x720@1',
  async open(lab) {
    frames.length = 0;
    await goInto(lab, 'tavern');
    document.querySelector<HTMLButtonElement>('#perf-ask:not(.hidden) .pa-later')?.click();
    const spot = seatSpot(fourSeats()[0])!;
    await standAt(lab, spot.fx, spot.fz, spot.yaw);
    async function film(count: number) {
      for (let i = 0; i < count; i++) {
        await lab.step(3);
        frames.push(await lab.screenNow('chess-' + String(frames.length).padStart(3, '0')));
      }
    }
    G.player.sitting.takeSeat(G.player, spot);
    for (let i = 0; i < 110 && !chessOpen(); i++) await film(1);
    if (!chessOpen()) throw new Error('Sitting did not open chess');
    await film(42);
    click('[data-mode="four"]');
    await film(31);
    click('.ch-card.ch-action');
    await film(38);
    click('.ch-b2');
    await film(21);
    if (fourMatch()?.phase !== 'play') throw new Error('Four-player table did not start');
    click('.ch-eye');
    await film(19);
    click('[data-view="seat"]');
    await film(26);
    if (!asked.canary) {
      point('pointerdown', 1, .027);
      point('pointerup', 1, .027);
      await film(11);
      point('pointerdown', 3);
      point('pointerup', 3);
      for (let i = 0; i < 110 && fourMatch()?.game.ply !== 4; i++) await film(1);
    }
    await film(37);
  },
  check: () => ({ lines: [frames.length + ' frames at 20 fps'], problems:
    fourMatch()?.game.ply === 4 ? [] : ['No completed opening round'] }),
  pictures: async () => frames,
  canary: caught(missing),
  async close(lab) {
    click('.ch-close');
    await lab.step(70);
    await goOut(lab);
  },
};
export default STATE;
