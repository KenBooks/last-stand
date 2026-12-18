// Cross-shaped marquetry. Each edge has an eight-file rail and two shorter
// returns carrying the outer coordinates, all read from the adjacent chair.
import { Mesh, Node } from '../engine/api/index.ts';
import { BOARD, boardRim, boardWoods, footShadow, veneer } from './chessTable';
import { Facets } from './chessPieces';
import { part } from './decorKit';
import { mergeChildren } from './stillMerge';
import { fittings } from './chessFittings';
import { square, WIDTH, type Man } from '../chess/four';

export const cell = .036, top = BOARD.thick + BOARD.inlay;
const end = 7 * cell, half = 4 * cell;

export function tray(home: boolean) {
  const root = new Node();
  const { pale, dark, frame, stringing } = boardWoods(home);
  for (let y = 0; y < WIDTH; y++) for (let x = 0; x < WIDTH; x++) {
    const at = square(x,y);
    if (at < 0) continue;
    const across = (x + y) % 2 === 0;
    veneer(root, cell, cell, [(x - 6.5)*cell, BOARD.thick, (y - 6.5)*cell], across ? pale : dark, across, at);
  }
  boardRim(root, end, half, frame, stringing);
  fittings(root, cell, WIDTH);
  mergeChildren(root);
  root.traverse(n => { (n as Mesh).castShadow = false; });
  return root;
}

// One draw for all the soft shadows. Update the moving footprint with the
// piece, contracting and fading it into the base as the hand lifts away.
export function shadows(root: Node, men: Map<Man, Node>) {
  const f = new Facets();
  for (let i = 0; i < 64; i++) {
    const v = (x: number, z: number) => f.corner([0, top + .00028, 0], [0,1,0], [x, 1-z]);
    f.quad(v(0,0), v(1,0), v(1,1), v(0,1), [0,1,0]);
  }
  const geo = f.geometry(), pos = geo.getAttribute('position');
  const mesh = part(root, geo, footShadow());
  mesh.castShadow = mesh.frustumCulled = false;
  let count = 0;
  return () => {
    let i = 0;
    for (const [man, n] of men) {
      const { x, y, z } = n.position;
      const r = (man.kind === 'p' ? .018 : .021) * Math.max(0, 1 - (y - top) / .055);
      for (let j = 0; j < 4; j++) {
        pos.setXYZ(i++, x + .004 + (j === 1 || j === 2 ? 1.3 : -1.3)*r, top + .00028, z + (j < 2 ? -r : r));
      }
    }
    for (let j = i; j < count; j++) pos.setXYZ(j, 0, 0, 0);
    count = i;
    pos.needsUpdate = true;
  };
}
