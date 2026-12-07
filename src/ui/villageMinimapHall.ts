// The hall of heroes on the village's minimap, its inside drawn as a plan with no roof (from the owner: "hall of
// heroes on minimap should paint inside, assuming no roof"): its walls round it and the door in its front, the flags
// of its floor, the two rows of columns down its length, the dais across its far end and the plinths on it that the
// other heroes stand on. Drawn from the hall's own numbers (`HALL` in data/village.ts), as the cottages' roofs are.
import { HALL, TERRACE } from '../data/village';
import { PROP_LOOK } from './minimapProps';

/** the hall's look from above: its walls' stone and their dark edge, the floor's flags and the seams between them,
 *  the dais's lighter stone and its step's shade, the plinths' granite and the columns' stone */
const HALL_LOOK = {
  wall: '#56534e',
  edge: 'rgba(20,12,6,.85)',
  floor: '#8c8579',
  seam: 'rgba(38,30,22,.28)',
  dais: '#a49c8c',
  step: 'rgba(30,22,14,.55)',
  plinth: '#c4bcab',
  column: PROP_LOOK.stone,
};
/** how thick the hall's walls are drawn (m): its outer half width less its inside's */
const WALL = HALL.half - HALL.inHalf;
/** a flag of the floor, drawn where the plan is drawn finely (m a side) */
const FLAG = 1.2;
/** a column's shaft and the square plinth under it (half sides, m: `ROOM_COLUMNS` in world/village.ts) */
const COLUMN = { shaft: 0.32, plinth: 0.41 };

/** A box from (x0, z0) to (x1, z1), in metres, filled in `fill`. */
function area(c: CanvasRenderingContext2D, s: number, x0: number, z0: number, x1: number, z1: number,
  fill: string): void {
  c.fillStyle = fill;
  c.fillRect(x0 * s, z0 * s, (x1 - x0) * s, (z1 - z0) * s);
}

/** The floor's seams, a flag `FLAG` m a side, from (x0, z0) to (x1, z1). */
function flagSeams(c: CanvasRenderingContext2D, s: number, x0: number, z0: number, x1: number, z1: number): void {
  c.strokeStyle = HALL_LOOK.seam;
  c.lineWidth = Math.max(0.4, 0.05 * s);
  c.beginPath();
  for (let x = x0 + FLAG; x < x1; x += FLAG) {
    c.moveTo(x * s, z0 * s);
    c.lineTo(x * s, z1 * s);
  }
  for (let z = z1 - FLAG; z > z0; z -= FLAG) {
    c.moveTo(x0 * s, z * s);
    c.lineTo(x1 * s, z * s);
  }
  c.stroke();
}

/** The hall's walls, their outer faces round its inside, with the door's gap in the front one. */
function drawWalls(c: CanvasRenderingContext2D, s: number): void {
  const left = TERRACE.x - HALL.half, right = TERRACE.x + HALL.half;
  const back = HALL.wall - WALL;
  const line = Math.max(0.6, 0.1 * s);
  area(c, s, left, back, right, HALL.door, HALL_LOOK.edge);
  area(c, s, left + line / s, back + line / s, right - line / s, HALL.door - line / s, HALL_LOOK.wall);
}

/** The floor inside the walls, the door's gap through the front wall, and the dais across the far end. */
function drawFloor(c: CanvasRenderingContext2D, s: number, detail: boolean): void {
  const left = TERRACE.x - HALL.inHalf, right = TERRACE.x + HALL.inHalf;
  area(c, s, left, HALL.wall, right, HALL.inFront, HALL_LOOK.floor);
  area(c, s, TERRACE.x - HALL.doorHalf, HALL.inFront, TERRACE.x + HALL.doorHalf, HALL.door, HALL_LOOK.floor);
  if (detail) flagSeams(c, s, left, HALL.wall, right, HALL.inFront);
  area(c, s, left, HALL.wall, right, HALL.daisZ, HALL_LOOK.dais);
  // (the dais's front step, a shade along its edge)
  area(c, s, left, HALL.daisZ, right, HALL.daisZ + Math.max(0.8, 0.12 * s) / s, HALL_LOOK.step);
}

/** The plinths on the dais, each a square of granite with a dark edge. */
function drawPlinths(c: CanvasRenderingContext2D, s: number): void {
  const half = HALL.plinthHalf;
  const line = Math.max(0.5, 0.08 * s) / s;
  for (const x of HALL.plinths) {
    const middle = TERRACE.x + x;
    area(c, s, middle - half, HALL.plinthZ - half, middle + half, HALL.plinthZ + half, HALL_LOOK.edge);
    area(c, s, middle - half + line, HALL.plinthZ - half + line, middle + half - line, HALL.plinthZ + half - line,
      HALL_LOOK.plinth);
  }
}

/** The columns down the hall's length, two rows of them: a square plinth and its round shaft on it. */
function drawColumns(c: CanvasRenderingContext2D, s: number): void {
  const plinth = COLUMN.plinth;
  for (const z of HALL.columnZ) {
    for (const side of [-1, 1]) {
      const x = TERRACE.x + side * HALL.columnX;
      area(c, s, x - plinth, z - plinth, x + plinth, z + plinth, HALL_LOOK.edge);
      c.fillStyle = HALL_LOOK.column;
      c.beginPath();
      c.arc(x * s, z * s, Math.max(0.9, COLUMN.shaft * s), 0, Math.PI * 2);
      c.fill();
    }
  }
}

/** The hall of heroes drawn as a plan of its inside, `s` px a metre, its floor's flags where `detail` draws finely. */
export function drawHallInside(c: CanvasRenderingContext2D, s: number, detail: boolean): void {
  drawWalls(c, s);
  drawFloor(c, s, detail);
  drawPlinths(c, s);
  drawColumns(c, s);
}
