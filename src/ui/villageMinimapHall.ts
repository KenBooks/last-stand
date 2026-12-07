// The hall of heroes on the village's minimap, its inside drawn as a plan with no roof (from the owner: "hall of
// heroes on minimap should paint inside, assuming no roof"): its walls round it and the door in its front, the flags
// of its floor, the two rows of columns down its length, the dais across its far end and the plinths on it that the
// other heroes stand on. Drawn from the hall's own numbers (`HALL` in data/village.ts), as the cottages' roofs are.
import { HALL, PORTICO, TERRACE } from '../data/village';

/** the hall's look from above: its walls' stone and their dark edge, the floor's flags and the seams between them,
 *  the dais's lighter stone and its step's shade, and the plinths' granite (the columns' own: `COLUMN_LOOK`) */
const HALL_LOOK = {
  // (as dark as the hall is in the scene, its floor a dark warm stone: from the owner, "can we match lighting to
  // actual scene, it should be darker, right ?"; a light grey floor before, which the columns were lost on)
  wall: '#3b3631',
  edge: 'rgba(14,9,5,.9)',
  floor: '#4e463d',
  seam: 'rgba(20,14,9,.35)',
  dais: '#625949',
  step: 'rgba(14,9,5,.6)',
  plinth: '#a59c88',
};
/** the columns' look by day and by night: their shafts cream as the scene's are, on a plinth a shade darker,
 *  pale against the dark floor (from the owner: "need more contrast for both day and night"); by night drawn
 *  again over the moonlit dim, as the hall's torches light them in the scene */
const COLUMN_LOOK = {
  day: { shaft: '#f2e6cc', foot: '#cdbd9c' },
  night: { shaft: '#cfc3a9', foot: '#8f8470' },
};
/** how thick the hall's walls are drawn (m): its outer half width less its inside's */
const WALL = HALL.half - HALL.inHalf;
/** a flag of the floor, drawn where the plan is drawn finely (m a side) */
const FLAG = 1.2;
/** a column's shaft and the square plinth under it (half sides, m: `ROOM_COLUMNS` in world/village.ts), drawn 1.45
 *  times as large as they stand, as the props are (minimapProps.ts `DRAWN_LARGER`): at their own size the pale
 *  shafts were specks, the edge round them alone */
const COLUMN_LARGER = 1.45;
const COLUMN = { shaft: 0.32 * COLUMN_LARGER, plinth: 0.41 * COLUMN_LARGER, edge: 0.05 };
/** how wide the plan's lines are drawn (m): the floor's seams, the walls' dark edge, the dais's step and the plinths'
 *  edge. In metres, never a floor in px: a close-up is drawn at the whole plan's `s` and its canvas scaled up some
 *  15 times, so a px floor grew with it (the floor's seams drew as a heavy grid) */
const LINES = { seam: 0.05, wall: 0.1, step: 0.12, plinth: 0.08 };

/** A box from (x0, z0) to (x1, z1), in metres, filled in `fill`. */
function area(c: CanvasRenderingContext2D, s: number, x0: number, z0: number, x1: number, z1: number,
  fill: string): void {
  c.fillStyle = fill;
  c.fillRect(x0 * s, z0 * s, (x1 - x0) * s, (z1 - z0) * s);
}

/** The floor's seams, a flag `FLAG` m a side, from (x0, z0) to (x1, z1). */
function flagSeams(c: CanvasRenderingContext2D, s: number, x0: number, z0: number, x1: number, z1: number): void {
  c.strokeStyle = HALL_LOOK.seam;
  c.lineWidth = LINES.seam * s;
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
  const line = LINES.wall;
  area(c, s, left, back, right, HALL.door, HALL_LOOK.edge);
  area(c, s, left + line, back + line, right - line, HALL.door - line, HALL_LOOK.wall);
}

/** The floor inside the walls, the door's gap through the front wall, and the dais across the far end. */
function drawFloor(c: CanvasRenderingContext2D, s: number, detail: boolean): void {
  const left = TERRACE.x - HALL.inHalf, right = TERRACE.x + HALL.inHalf;
  area(c, s, left, HALL.wall, right, HALL.inFront, HALL_LOOK.floor);
  area(c, s, TERRACE.x - HALL.doorHalf, HALL.inFront, TERRACE.x + HALL.doorHalf, HALL.door, HALL_LOOK.floor);
  if (detail) flagSeams(c, s, left, HALL.wall, right, HALL.inFront);
  area(c, s, left, HALL.wall, right, HALL.daisZ, HALL_LOOK.dais);
  // (the dais's front step, a shade along its edge)
  area(c, s, left, HALL.daisZ, right, HALL.daisZ + LINES.step, HALL_LOOK.step);
}

/** The plinths on the dais, each a square of granite with a dark edge. */
function drawPlinths(c: CanvasRenderingContext2D, s: number): void {
  const half = HALL.plinthHalf;
  const line = LINES.plinth;
  for (const x of HALL.plinths) {
    const middle = TERRACE.x + x;
    area(c, s, middle - half, HALL.plinthZ - half, middle + half, HALL.plinthZ + half, HALL_LOOK.edge);
    area(c, s, middle - half + line, HALL.plinthZ - half + line, middle + half - line, HALL.plinthZ + half - line,
      HALL_LOOK.plinth);
  }
}

/** A column's round shaft `r` m round (x, z), in `look`, its edge round it. */
function shaft(c: CanvasRenderingContext2D, s: number, x: number, z: number, r: number,
  look: (typeof COLUMN_LOOK)['day']): void {
  c.beginPath();
  c.arc(x * s, z * s, r * s, 0, Math.PI * 2);
  c.fillStyle = look.shaft;
  c.fill();
  c.lineWidth = COLUMN.edge * s;
  c.strokeStyle = HALL_LOOK.edge;
  c.stroke();
}

/** The columns down the hall's length, two rows of them, a square plinth and its round shaft on it, and the
 *  portico's before its door, shafts alone (the same stone in the scene). */
function drawColumns(c: CanvasRenderingContext2D, s: number, look: (typeof COLUMN_LOOK)['day']): void {
  const plinth = COLUMN.plinth;
  for (const z of HALL.columnZ) {
    for (const side of [-1, 1]) {
      const x = TERRACE.x + side * HALL.columnX;
      // (sized in metres alone: a close-up is drawn at the whole plan's `s` and scaled up, so a floor in px grew)
      area(c, s, x - plinth - COLUMN.edge, z - plinth - COLUMN.edge, x + plinth + COLUMN.edge,
        z + plinth + COLUMN.edge, HALL_LOOK.edge);
      area(c, s, x - plinth, z - plinth, x + plinth, z + plinth, look.foot);
      shaft(c, s, x, z, COLUMN.shaft, look);
    }
  }
  for (const side of [-1, 1]) {
    for (const x of PORTICO.x) shaft(c, s, TERRACE.x + side * x, PORTICO.z, PORTICO.radius * COLUMN_LARGER, look);
  }
}

/** The hall's columns drawn again over the night's dim plan (villageMinimapNight.ts `dimForNight`), lit pale. */
export function drawHallColumnsByNight(c: CanvasRenderingContext2D, s: number): void {
  drawColumns(c, s, COLUMN_LOOK.night);
}

/** The hall of heroes drawn as a plan of its inside, `s` px a metre, its floor's flags where `detail` draws finely. */
export function drawHallInside(c: CanvasRenderingContext2D, s: number, detail: boolean): void {
  drawWalls(c, s);
  drawFloor(c, s, detail);
  drawPlinths(c, s);
  drawColumns(c, s, COLUMN_LOOK.day);
}
