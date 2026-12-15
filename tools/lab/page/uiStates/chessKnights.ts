// A knight can stand squarely on its foot while the carving itself looks sideways.
import { Mat4, Mesh, Vec3 } from '../../../../src/engine/api/index.ts';
import { squareAt } from '../../../../src/chess/rules';
import { villageObject } from '../../../../src/game/village';
import { useOf } from '../../../../src/game/villageUses';
import { chessTable, pieceOn } from '../../../../src/world/chessTable';
import { goInto, goOut, standAt } from '../decorStand';
import type { Pictured } from '../lab';
import { asked, caught, type Steps } from '../uiKit';

const turned = { name: 'turned knight', what: 'turn the carving inside the foot' };
const shots: Pictured[] = [];
const lines: string[] = [];
const problems: string[] = [];

// The horse's muzzle extends beyond its mane. On the taller swan, sample
// above the wings so the tail cannot be mistaken for the bill.
function checkKnights(canary: boolean) {
  const { board, venue } = chessTable()!;
  const swan = venue === 'library';
  board.updateMatrixWorld(true);
  const toBoard = board.matrixWorld.clone().invert();
  const point = new Vec3();
  for (const name of ['b1', 'g1', 'b8', 'g8']) {
    const knight = pieceOn(squareAt(name));
    if (!knight || knight.userData.piece.k !== 'n') throw new Error(venue + ' missing knight on ' + name);
    const sign = name[1] === '1' ? -1 : 1;
    const twist = new Mat4().makeRotationY(canary && name === 'b1' ? 0.52 : 0);
    let reach = -Infinity, sideways = 0;
    knight.traverse(part => {
      if (!(part instanceof Mesh)) return;
      const toSquare = new Mat4().multiplyMatrices(toBoard, part.matrixWorld);
      for (let i = 0; i < part.geometry.attributes.position.count; i++) {
        part.getVertexPosition(i, point).applyMatrix4(toSquare).sub(knight.position);
        if (point.y < (swan ? 0.065 : 0.026)) continue;
        point.applyMatrix4(twist);
        if (sign * point.z <= reach) continue;
        reach = sign * point.z;
        sideways = Math.abs(point.x);
      }
    });
    const line = venue + ' ' + name + ' forward ' + (1000 * reach).toFixed(2)
      + ' mm, sideways ' + (1000 * sideways).toFixed(2) + ' mm';
    lines.push(line);
    if (reach < (swan ? 0.016 : 0.019) || sideways > 0.001) problems.push(turned.name + ' ' + line);
  }
}

const STATE: Steps = {
  order: 279,
  async open(lab) {
    shots.length = lines.length = problems.length = 0;
    for (const room of ['tavern', 'merchant', 'library', 'home'] as const) {
      await goInto(lab, room);
      const table = villageObject(room === 'tavern' ? 'chessTable' : room + 'Chess')!;
      await standAt(lab, ...table.stand, Math.PI);
      useOf(table.use).use(table);
      document.querySelector<HTMLElement>('#chess [data-view="top"]')!.click();
      await lab.step(90);
      if (chessTable()?.venue !== room) throw new Error('Wrong board in ' + room);
      checkKnights(asked.canary);
      if (room === 'home') break;
      shots.push(await lab.screen('knights-' + room));
      document.querySelector<HTMLElement>('#chess .ch-close')!.click();
      await goOut(lab);
    }
  },
  pictures: async () => shots,
  check: () => ({ lines, problems }),
  canary: caught(turned),
  async close(lab) {
    document.querySelector<HTMLElement>('#chess .ch-close')!.click();
    await goOut(lab);
  },
};
export default STATE;
