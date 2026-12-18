// Real chairs, menus, pointer picks and Wisp turns on both cross boards.
import { home } from '../../../../src/chess/four';
import { G } from '../../../../src/state';
import { fourSeatsFit, problem } from '../../../../src/furniture/game/furniture';
import { writeHome } from '../../../../src/game/rooms';
import { Vec3 } from '../../../../src/engine/api/index.ts';
import { checkWisp, gripView, wispHand } from '../uiWisp';
import { stageCamera } from '../../../../src/core/renderer';
import { fourMatch } from '../../../../src/net/fourChess';
import { chessTable, fourSeats, seatSpot } from '../../../../src/world/chessTable';
import { fourPoint, movingSide } from '../../../../src/world/fourBoard';
import { chessOpen } from '../../../../src/ui/screens/chess/chess';
import { selectedFour } from '../../../../src/ui/screens/chess/fourPanel';
import { goInto, goOut, standAt } from '../decorStand';
import type { Pictured } from '../lab';
import { asked, caught, type Steps } from '../uiKit';

const wall = { name: 'wall', what: 'treat the wall nook as four clear seats' };
const shots: Pictured[] = [], lines: string[] = [], problems: string[] = [];
export function click(selector: string) {
  const button = document.querySelector<HTMLElement>('#chess ' + selector);
  if (!button) throw new Error('Missing chess control ' + selector);
  button.click();
}
export function point(type: string, rank: number, height = 0) {
  const foot = fourPoint(home(0, 4, rank));
  foot.y += height;
  const p = chessTable()!.board.localToWorld(foot).project(G.camera);
  document.querySelector('#rust-canvas')!.dispatchEvent(new PointerEvent(type, {
    pointerId: 1, pointerType: 'mouse', isPrimary: true, bubbles: true, buttons: type === 'pointerdown' ? 1 : 0,
    clientX: (p.x + 1) * innerWidth / 2, clientY: (1 - p.y) * innerHeight / 2,
  }));
}

function clearLayout() {
  for (let z = 1; z < 12; z += .5) for (let x = -3; x <= 3; x += .5) {
    const draft = { chess: { x, z, turn: 0 } };
    if (fourSeatsFit(draft) && !problem(draft)) return draft;
  }
  throw new Error('No accessible four-seat placement');
}
const STATE: Steps = {
  order: 217,
  async open(lab) {
    shots.length = lines.length = problems.length = 0;
    for (const room of ['tavern', 'home'] as const) {
      await goInto(lab, room);
      document.querySelector<HTMLButtonElement>('#perf-ask:not(.hidden) .pa-later')?.click();
      if (room === 'home') {
        writeHome({});
        if (asked.canary || fourSeats().length || fourSeatsFit({})) problems.push('Wall nook accepted four chairs');
        const draft = clearLayout();
        writeHome(draft);
        lines.push('Four chairs at ' + draft.chess.x + ', ' + draft.chess.z);
        if (fourSeatsFit({ ...draft, stool: { ...draft.chess, z: draft.chess.z + .8 } })) {
          problems.push('Furniture in the fourth chair was ignored');
        }
      }
      const seats = fourSeats();
      if (seats.length !== 4 || seats.some(s => !seatSpot(s))) throw new Error('Missing chairs in ' + room);
      const spot = seatSpot(seats[0])!;
      await standAt(lab, spot.fx, spot.fz, spot.yaw);
      G.player.sitting.takeSeat(G.player, spot);
      await lab.until(chessOpen, 400, 'Sitting did not open chess in ' + room);
      await lab.step(65);
      shots.push(await lab.screen(room + '-seated'));
      // Inspect both sets at a grazing angle for floating or overlapping trim.
      const corner = async (cross: boolean) => {
        if (innerWidth <= innerHeight) return;
        const pointAt = (x: number, y: number, z: number) => chessTable()!.board.localToWorld(new Vec3(x, y, z));
        const camera = G.camera;
        const previous = { pos: camera.position.clone(), look: camera.getWorldDirection(new Vec3()).add(camera.position), fov: camera.fov };
        stageCamera({ pos: pointAt(.302, .155, .37), look: pointAt(.181, .021, cross ? .198 : .166), fov: 36, near: .03 }, true);
        try {
          await lab.step(2);
          shots.push(await lab.screenNow(room + (cross ? '-corner' : '-duel-corner'), [], { x: 0, y: 0, width: Math.round(innerWidth * .74), height: innerHeight }));
        } finally { stageCamera(previous, true); }
        await lab.step(3);
      };
      await corner(false);
      click('[data-mode="four"]');
      await lab.step(6);
      shots.push(await lab.screen(room + '-modes'));
      const mode = room === 'home' ? 'Teams of two' : 'Free-for-all';
      const options = [...document.querySelectorAll<HTMLButtonElement>('#chess .ch-card')];
      const choice = options.find(b => b.textContent!.includes(mode));
      if (!choice) throw new Error('Missing ' + mode + ' in ' + options.map(b => b.textContent));
      choice.click();
      await lab.step(65);
      const level = room === 'home' ? 'revenant' : 'wraith';
      const slider = document.querySelector<HTMLInputElement>('#chess .ch-level input');
      if (!slider || document.querySelector('#chess .ch-ghost-play')) throw new Error('Missing lobby difficulty or extra Play');
      click('.ch-stop[data-at="0"]');
      if (fourMatch()?.level !== 'wisp') throw new Error('Easy stop did not select Easy');
      slider.value = room === 'home' ? '3' : '2';
      slider.dispatchEvent(new Event('input', { bubbles: true }));
      await lab.step(20);
      if (fourMatch()?.level !== level) throw new Error('Wisp slider missed ' + level);
      shots.push(await lab.screen(room + '-setup'));
      await corner(true);
      click('.ch-b2');
      await lab.step(65);
      const t = fourMatch();
      if (t?.phase !== 'play' || t.game.teams !== (room === 'home')) throw new Error('Wrong mode in ' + room);
      if (t.level !== level || document.querySelector('#chess .ch-level')) throw new Error('Changeable or wrong difficulty in play');
      lines.push(room + ' · locked Wisp level ' + level);
      click('.ch-eye');
      await lab.step(5);
      if (document.querySelector('#chess .ch-cam.hidden')) throw new Error('Camera drawer did not open');
      click('[data-view="seat"]');
      await lab.step(65);
      shots.push(await lab.screen(room + '-cross'));
      for (let click = 0; click < 2; click++) {
        point('pointerdown', 1, .027);
        point('pointerup', 1, .027);
        if (selectedFour !== (click ? -1 : home(0, 4, 1))) {
          throw new Error('Seat pick missed the pawn in ' + room + ' on click ' + click + ', got ' + selectedFour);
        }
      }
      click('.ch-eye');
      click('[data-view="top"]');
      await lab.step(65);
      point('pointerdown', 1);
      await lab.step(6);
      point('pointerup', 3);
      await lab.step(34);
      if (t.game.ply !== 1) throw new Error('Pawn pick failed in ' + room);
      if (room === 'tavern') {
        await lab.step(24);
        shots.push(await lab.screen('four-tavern'));
      }
      // A move in the rules precedes the physical carry. Check all three
      // reaches in the scene, including the last one after our turn begins.
      const hand = wispHand;
      for (let ply = 2; ply <= 4; ply++) {
        // Use the browser clock for game-frame CPU work, excluding the lab's
        // screen reads. Keep the first visible frame separate from the carry.
        const now = window.__labClock.realNow;
        let begin = 0;
        const before = () => { begin = now(); return {}; };
        await lab.until(() => t.game.ply === ply && !!hand(), 126, 'Missing Wisp hand on ply ' + ply, before);
        const first = now() - begin;
        const elapsed = () => now() - begin;
        const times = await lab.step(25, before, elapsed);
        const start = hand()?.position.clone();
        times.push(...await lab.step(13, before, elapsed));
        if (asked.cost) {
          times.sort((a, b) => a - b);
          lines.push(room + ' Wisp ' + ply + ' · CPU ms first ' + first.toFixed(2) +
            ', median ' + times[19].toFixed(2) + ', p95 ' + times[36].toFixed(2));
        }
        const lifted = hand();
        if (!start || !lifted || lifted.position.y < start.y + .04) throw new Error('Wisp did not lift on ply ' + ply);
        if (movingSide(t.game) !== ply - 1) throw new Error('Wrong moving army on ply ' + ply);
        if (room === 'tavern') shots.push(await lab.screenNow('wisp-' + ply));
        else if (ply === 4) shots.push(await lab.screenNow('wisp-seat'));
        checkWisp(lifted, lines, problems);
        if (ply === 2) await gripView(lab, lifted, room, shots);
        await lab.step(ply === 2 ? 37 : 38);
        await lab.until(() => !hand() && movingSide(t.game) == null, 10, 'Wisp did not release on ply ' + ply);
        if (ply === 2 && room === 'home') click('[data-view="seat"]');
      }
      if (t.game.turn !== 0 || t.game.board.filter(Boolean).length > 64) problems.push('Broken turn order');
      lines.push(room + ' · auto-open, ' + mode + ', pawn and three Wisp replies');
      const chair = G.player.sitting.seat;
      click('.ch-close');
      await lab.step(70);
      if (!G.player.sitting.sat || G.player.sitting.seat !== chair) problems.push('Lost chair in ' + room);
      if (fourMatch() || !chessTable()?.board.visible) problems.push('Duel set did not return');
      if (!document.querySelector('#chess:not(.hidden) .ch-modes:not(.hidden)')) problems.push('Leave skipped mode selection');
      if (room === 'home') break;
      click('.ch-x');
      await lab.until(() => !G.player.sitting.under, 200, 'Could not stand after closing picker');
      await goOut(lab);
    }
  },
  pictures: async () => shots,
  check: () => ({ lines, problems }),
  canary: caught(wall),
  async close(lab) {
    click('.ch-x');
    await lab.step(70);
    writeHome();
    await goOut(lab);
  },
};
export default STATE;
