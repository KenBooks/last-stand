// What `lab tavern --parts broomback` reads of the keeper's rounds with his broom (Kenneth's round 9: "when he walks
// back with the broom, he stumbles on a chair. When he comes back have him go around the other way, go different ways
// (counter clockwise and clockwise, not always same)"). He sweeps `TRIPS` times; each round, from the broom taken up
// to his walk back to its corner, is traced frame by frame: which way round it goes seen from above, and walking (out
// and back) the least room between his body or his broom and any stool or bench. Each round must go the other way
// round from the last. Pictured: a plan of the room with each round drawn in a colour of its own, its walk back
// thicker, and him at a player's distance passing the seat he came nearest walking back.
import { Mesh, Node, shapes, UnlitMaterial, Vec3, boundsOf, type Material } from './sceneApi.ts';
import type { Lab, Pictured, Tile } from './lab';
import type { Keeper } from '../../../src/entities/models/keeper';
import type { TavernKeeper } from '../../../src/world/tavernKeeper';
import { G } from '../../../src/state';
import { PLACES } from '../../../src/data/tavern';
import { HOUSES } from '../../../src/data/houses';
import { furnitureOf, PARTS, type Stool } from './keeperFurniture';
import { benchesOf, outsideBox, outsideStool, type Bench } from './keeperPickups';

/** the sweeps he's sent to, each a round with the broom */
const TRIPS = 4;
/** the least room between him (balls round his joints, `PARTS`) or his broom's head and any seat, walking with the
 *  broom (m) */
export const BACK_CLEAR_LEAST = 0.05;
/** the frames given him to take the broom up, a round to reach the broom's corner again, and him to put it back */
const FETCH_IN = 1200, ROUND_IN = 6000, PUT_IN = 600;
/** the trips' colours in the plan (the first, the second... in turn), and their names */
// (deep: the frame's grade washed full ones to white)
const COLOURS = [0xb00c00, 0x0058c0, 0xb00c00, 0x0058c0] as const;
const COLOUR_NAMES = ['red', 'blue', 'red', 'blue'] as const;
/** the seats' outlines in the plan: their colour, and the line's radius (m) */
const SEAT_COLOUR = 0x9a9a9a, SEAT_LINE = 0.015;
/** the plan's line: its radius (the walk back's), how high over the floor it's drawn (m), and a mark every this
 *  many frames */
const LINE_RADIUS = 0.025, BACK_RADIUS = 0.05, LINE_HIGH = 0.05;
/** an arrowhead along each round every this many frames, its radius and length (m): which way he went */
const ARROW_EVERY = 45, ARROW_RADIUS = 0.08, ARROW_LONG = 0.24;
/** the plan's camera: straight down over the room's middle, from as high as shows the whole room with this much
 *  over (times its half size), at the lab's close-up field of view (degrees, `CLOSE_UP_FOV` in lab.ts) */
const PLAN_MARGIN = 1.04, PLAN_FOV = 30;
/** the player's view of him passing the nearest seat: from this far, framed at this height (m) */
const SEEN_FROM = 4.5, SEEN_AT = 0.7;
/** pictured passing the nearest seat once the room to it has grown this much again (m) */
const PAST_NEAREST = 0.005;
/** a walk's goal this near the broom's corner is his walk back (m) */
const BROOM_NEAR = 0.3;

/** The day's watch of the furniture, read a round at a time (`page/keeperFurniture.ts`: sweeping, 30 cm from every
 *  stool). */
export interface RoundWatch { forget(): void; said(): string; problems(): string[] }

/** What it gives `lab tavern`. */
export interface BroomBack { lines: string[]; problems: string[]; moments: Pictured[] }

/** A round with the broom: his place frame by frame (room m) and where his walk back begins among them, which way
 *  round it went, walking out its nearest seat, and walking back its nearest seat and when. */
interface Trip {
  points: Vec3[];
  backFrom: number;
  /** 1 clockwise seen from above, -1 counter-clockwise, 0 straight there and back */
  turn: number;
  /** how far its furthest point is off the straight line from its start to its end (m) */
  off: number;
  outNearest: number;
  outAt: string;
  nearest: number;
  nearestAt: string;
  /** the frame of the nearest walking back (from the walk back's start), and the seat's middle (room m) */
  nearestFrame: number;
  seat: Vec3;
}

const cm = (m: number) => `${(m * 100).toFixed(1)} cm`;
const turnName = (turn: number) => (turn > 0 ? 'clockwise' : turn < 0 ? 'counter-clockwise' : 'straight');

/** The least room between him or his broom's head and the seats this frame, which and where. */
function roomNow(keeper: Keeper, room: Node, benches: Bench[], stools: Stool[]): { room: number; at: string; seat: Vec3 } {
  let least = Infinity, at = '';
  const seat = new Vec3();
  const point = new Vec3(), local = new Vec3();
  const see = (clear: number, what: string, x: number, z: number, name: string) => {
    if (clear >= least) return;
    least = clear;
    at = `his ${what} ${cm(clear)} from the ${name} at ${x.toFixed(2)}, ${z.toFixed(2)}`;
    seat.set(x, 0, z);
  };
  const things: { what: string; at: Vec3; r: number }[] = PARTS.map((part) => ({
    what: part.joint, at: room.worldToLocal(keeper.joints[part.joint].getWorldPosition(new Vec3())), r: part.r,
  }));
  const straw = room.getObjectByName('broom straw');
  if (straw) {
    const box = boundsOf(straw), size = box.getSize(new Vec3());
    things.push({ what: 'broom\'s head', at: room.worldToLocal(box.getCenter(new Vec3())), r: Math.max(size.x, size.z) / 2 });
  }
  for (const thing of things) {
    point.copy(thing.at);
    for (const stool of stools) see(outsideStool(point, stool) - thing.r, thing.what, stool.x, stool.z, 'stool');
    for (const bench of benches) {
      const middle = new Vec3().setFromMatrixPosition(bench.toLocal.clone().invert());
      see(outsideBox(local.copy(point).applyMatrix4(bench.toLocal), bench.box) - thing.r, thing.what, middle.x, middle.z, 'bench');
    }
  }
  return { room: least, at, seat };
}

/** Which way round a round went: the loop its points make, closed by the straight line from its end to its start,
 *  seen from above (in the room's x and z, seen from over it, a positive area is clockwise), and its furthest point
 *  off that line. */
function wayRound(points: Vec3[]): { turn: number; off: number } {
  let area = 0, off = 0;
  const first = points[0], last = points[points.length - 1];
  const along = new Vec3(last.x - first.x, 0, last.z - first.z), length = Math.max(along.length(), 1e-6);
  for (let i = 0; i < points.length; i++) {
    const a = points[i], b = points[(i + 1) % points.length];
    area += a.x * b.z - b.x * a.z;
    off = Math.max(off, Math.abs((a.x - first.x) * along.z - (a.z - first.z) * along.x) / length);
  }
  return { turn: off < 0.1 ? 0 : Math.sign(area), off };
}

/** a place on the floor said (room m) */
const said2 = (p: { x: number; z: number }) => `${p.x.toFixed(2)}, ${p.z.toFixed(2)}`;

/** his ways planned from `from` to the broom's corner, the shortest and round each side, their points said */
function plannedWays(tv: TavernKeeper, from: Vec3): string {
  const said = (side: number) => tv.way([from.x, from.z], [PLACES.broom.x, PLACES.broom.z], side)
    .map((p) => `(${p[0].toFixed(2)}, ${p[1].toFixed(2)})`).join(' ');
  return `shortest ${said(0)}; round its left ${said(1)}; round its right ${said(-1)}`;
}

/** whether a walk's goal is the broom's corner (his walks between strokes are walks too, a step long) */
function toBroom(goal: [number, number] | null): boolean {
  return !!goal && Math.hypot(goal[0] - PLACES.broom.x, goal[1] - PLACES.broom.z) < BROOM_NEAR;
}

/** He sweeps `TRIPS` times, each round traced; `step` steps a frame (the day's, its watch reading it), and `watch`
 *  is the day's furniture watch, said for each round. */
export async function broomBack(lab: Lab, tv: TavernKeeper, keeper: Keeper, step: () => Promise<void>,
  watch: RoundWatch): Promise<BroomBack> {
  const lines: string[] = [], problems: string[] = [], trips: Trip[] = [];
  const room = keeper.root.parent!;
  const benches = benchesOf(room), { stools } = furnitureOf(room);
  if (!benches.length || !stools.length) {
    return { lines, problems: [`round 9: the seats weren't found (${benches.length} benches, ${stools.length} stools)`], moments: [] };
  }
  const moments: Pictured[] = [];
  const at = () => `${tv.doing().job}: ${tv.doing().step}`;
  for (let n = 0; n < TRIPS; n++) {
    // (after a round he may begin a sweep of his own, his idle tasks among them: taken as the next round, as asked over
    // it, it was called off and the broom put back, and counted a round done)
    const own = tv.doing().job === 'sweep' && (tv.doing().step === 'fetch broom' || toBroom(tv.doing().goal));
    if (!own) tv.setTask('sweep');
    watch.forget();
    lines.push(`round 9: sweep ${n + 1} ${own ? 'begun on his own' : 'asked'} (${tv.doing().broom})`);
    let fetched = false;
    for (let f = 0; f < FETCH_IN && !fetched; f++) {
      await step();
      fetched = tv.doing().step === 'fetch broom';
    }
    for (let f = 0; f < FETCH_IN && tv.doing().step === 'fetch broom'; f++) await step();
    if (!fetched) {
      problems.push(`round 9: sweep ${n + 1}: he never took the broom up (${at()})`);
      break;
    }
    const trip = await round(lab, tv, keeper, step, room, benches, stools);
    if (!trip) {
      problems.push(`round 9: sweep ${n + 1}: he never came back to put the broom away (${at()})`);
      break;
    }
    if (n === 0) lines.push(`round 9: his ways planned back from ${said2(trip.points[trip.backFrom])}: ${plannedWays(tv, trip.points[trip.backFrom])}`);
    trips.push(trip);
    const colour = COLOUR_NAMES[n % COLOUR_NAMES.length];
    const said = `round ${n + 1} (${colour}): ${turnName(trip.turn)}, walking back from ${said2(trip.points[trip.backFrom])}; `
      + `nearest a seat walking out ${trip.outAt}; walking back ${trip.nearestAt} (${(trip.nearestFrame / 60).toFixed(1)} s in)`;
    lines.push(`round 9: ${said}`, `  round ${n + 1}, ${turnName(trip.turn)}: ${watch.said()}`);
    problems.push(...watch.problems().map((problem) => `round ${n + 1}, ${turnName(trip.turn)}: ${problem}`));
    moments.push({ label: `broomback-${n + 1}-passing`, tiles: trip.seen, notes: [said] });
    const swept = `round ${n + 1} (${colour}): sweeping, nearest a seat ${trip.sweptAt}`;
    lines.push(`round 9: ${swept}`);
    moments.push({ label: `broomback-${n + 1}-sweeping`, tiles: trip.sweptSeen, notes: [swept] });
    const least = Math.min(trip.nearest, trip.outNearest);
    if (least < BACK_CLEAR_LEAST) problems.push(`round 9: round ${n + 1} with the broom came ${cm(least)} from a seat (at least ${cm(BACK_CLEAR_LEAST)})`);
    // (till his next step's begun: his job's name stays the sweep's till then)
    for (let f = 0; f < PUT_IN && ['put back broom', ''].includes(tv.doing().step); f++) await step();
  }
  for (let n = 1; n < trips.length; n++) {
    if (trips[n].turn === trips[n - 1].turn) {
      problems.push(`round 9: rounds ${n} and ${n + 1} with the broom both went ${turnName(trips[n].turn)}`);
    }
  }
  // (a plan a pair of rounds, one each way: four drawn in one, each walked back over the others)
  const plans: Pictured[] = [];
  for (let n = 0; n < trips.length; n += 2) plans.push(plan(lab, room, trips, n, Math.min(n + 2, trips.length), benches, stools));
  moments.unshift(...plans);
  return { lines, problems, moments };
}

/** A round's pictures: him passing the seat he came nearest walking back, and sweeping. */
interface Pictures { seen: Tile[]; sweptSeen: Tile[]; sweptNearest: number; sweptAt: string }

/** The nearest of a stretch of a round to the seats, pictured once he's past it (a frame on, the room again growing):
 *  `see` each frame. */
class Nearest {
  room = Infinity;
  at = '';
  frame = 0;
  readonly seat = new Vec3();
  seen: Tile[] = [];
  private pictured = false;

  see(lab: Lab, keeper: Keeper, now: { room: number; at: string; seat: Vec3 }, frame: number): void {
    if (now.room < this.room) {
      this.room = now.room;
      this.at = now.at;
      this.frame = frame;
      this.seat.copy(now.seat);
      this.pictured = false;
    } else if (!this.pictured && now.room > this.room + PAST_NEAREST) {
      this.seen = passing(lab, keeper, this.seat);
      this.pictured = true;
    }
  }

  /** pictured now if it never was (he was nearest at the stretch's end) */
  finish(lab: Lab, keeper: Keeper): void {
    if (!this.pictured && this.room < Infinity) this.seen = passing(lab, keeper, this.seat);
  }
}

/** One round, from the broom taken up till he's at its corner to put it back: traced, his walks read against the
 *  seats, and him pictured passing the seat he came nearest walking back (once he's past it, a frame on); none if he
 *  never came back. */
async function round(lab: Lab, tv: TavernKeeper, keeper: Keeper, step: () => Promise<void>, room: Node,
  benches: Bench[], stools: Stool[]): Promise<(Trip & Pictures) | null> {
  const trip = {
    points: [] as Vec3[], backFrom: -1, turn: 0, off: 0, outNearest: Infinity, outAt: '', nearest: Infinity, nearestAt: '',
    nearestFrame: 0, seat: new Vec3(), seen: [] as Tile[], sweptSeen: [] as Tile[], sweptNearest: Infinity, sweptAt: '',
  };
  let swept = false, pictured = false;
  // (sweeping: his strokes and the steps between them, where the round 8 rule keeps him 30 cm from every stool)
  const sweeping = new Nearest();
  for (let f = 0; f < ROUND_IN && tv.doing().step !== 'put back broom'; f++) {
    const doing = tv.doing();
    trip.points.push(keeper.root.position.clone());
    if (doing.step === 'sweep' || doing.step === 'ready broom') swept = true;
    if (swept && !(doing.step === 'walk' && toBroom(doing.goal))) {
      const now = roomNow(keeper, room, benches, stools);
      now.at += ` (at ${said2(keeper.root.position)}, ${doing.step})`;
      sweeping.see(lab, keeper, now, f);
    }
    // (walking out: from the broom's corner to his first stroke; between his strokes his steps are the sweep's)
    if (doing.step === 'walk' && (!swept || toBroom(doing.goal))) {
      const now = roomNow(keeper, room, benches, stools);
      now.at += ` (at ${said2(keeper.root.position)}, walking to ${doing.goal ? said2({ x: doing.goal[0], z: doing.goal[1] }) : '?'})`;
      const back = swept && toBroom(doing.goal);
      if (back && trip.backFrom < 0) trip.backFrom = trip.points.length - 1;
      if (!back && now.room < trip.outNearest) {
        trip.outNearest = now.room;
        trip.outAt = now.at;
      }
      if (back && now.room < trip.nearest) {
        trip.nearest = now.room;
        trip.nearestAt = now.at;
        trip.nearestFrame = trip.points.length - 1 - trip.backFrom;
        trip.seat.copy(now.seat);
        pictured = false;
      } else if (back && !pictured && now.room > trip.nearest + PAST_NEAREST) {
        trip.seen = passing(lab, keeper, trip.seat);
        pictured = true;
      }
    }
    await step();
  }
  if (tv.doing().step !== 'put back broom' || trip.backFrom < 0) return null;
  if (!pictured) trip.seen = passing(lab, keeper, trip.seat);
  sweeping.finish(lab, keeper);
  trip.sweptSeen = sweeping.seen;
  trip.sweptNearest = sweeping.room;
  trip.sweptAt = sweeping.at;
  Object.assign(trip, wayRound(trip.points));
  return trip;
}

/** Him from a player's distance as he passes `seat` (room m), from the side of his way the seat is on, the hero hidden
 *  (the views go by the hero's facing). */
function passing(lab: Lab, keeper: Keeper, seat: Vec3): Tile[] {
  const room = keeper.root.parent!, mine = keeper.root.position, facing = G.player.facing;
  const at = room.localToWorld(new Vec3((mine.x + seat.x) / 2, SEEN_AT, (mine.z + seat.z) / 2));
  // (looking across his way at the seat, from beyond it: the camera turned to face from the seat's side)
  G.player.facing = Math.atan2(seat.x - mine.x, seat.z - mine.z) + room.rotation.y;
  lab.model.root.visible = false;
  const tiles = lab.capture(['front', 'left'], { at, distance: SEEN_FROM });
  lab.model.root.visible = true;
  G.player.facing = facing;
  return tiles;
}

/** The room from straight over rounds `from` to `to` (not including it), each drawn in its colour, arrowheads along
 *  it, its walk back thicker; every stool and bench outlined; the hero hidden. */
function plan(lab: Lab, room: Node, trips: Trip[], from: number, to: number, benches: Bench[], stools: Stool[]): Pictured {
  const drawn = new Node();
  const grey = new UnlitMaterial({ color: SEAT_COLOUR, depthTest: false });
  for (const stool of stools) drawn.add(stoolRing(room, stool, grey));
  for (const bench of benches) {
    const corners = benchCorners(room, bench);
    corners.forEach((corner, i) => drawn.add(segment(corner, corners[(i + 1) % 4], grey, SEAT_LINE)));
  }
  const arrow = shapes.cone(ARROW_RADIUS, ARROW_LONG, 12);
  for (let n = from; n < to; n++) {
    const trip = trips[n];
    const material = new UnlitMaterial({ color: COLOURS[n % COLOURS.length], depthTest: false });
    const world = trip.points.map((p) => room.localToWorld(new Vec3(p.x, LINE_HIGH, p.z)));
    for (let i = 1; i < world.length; i++) {
      drawn.add(segment(world[i - 1], world[i], material, i > trip.backFrom ? BACK_RADIUS : LINE_RADIUS));
    }
    for (let i = ARROW_EVERY; i + 1 < world.length; i += ARROW_EVERY) {
      const way = new Vec3().subVectors(world[i + 1], world[i - 1]);
      if (way.lengthSq() < 1e-8) continue;
      const head = new Mesh(arrow, material);
      head.position.copy(world[i]);
      head.quaternion.setFromUnitVectors(new Vec3(0, 1, 0), way.normalize());
      drawn.add(head);
    }
  }
  drawn.traverse((o) => {
    o.renderOrder = 999;
  });
  G.scene.add(drawn);
  lab.model.root.visible = false;
  try {
    const notes: string[] = [];
    for (let n = from; n < to; n++) {
      const trip = trips[n];
      notes.push(`${COLOUR_NAMES[n % COLOUR_NAMES.length]}: round ${n + 1}, ${turnName(trip.turn)}; nearest a seat walking out `
        + `${cm(trip.outNearest)}, walking back ${cm(trip.nearest)}`);
    }
    const how = 'north up; from the broom\'s corner (east, by the bar\'s end) out to sweep and back, the walk back thicker; '
      + 'arrowheads point the way he went; stools and benches outlined in grey';
    return lab.picture(`broomback-plan-${from + 1}-${to}`, ['plan'], [how, ...notes],
      { at: room.localToWorld(new Vec3()), distance: planFrom() });
  } finally {
    lab.model.root.visible = true;
    G.scene.remove(drawn);
    drawn.traverse((o) => {
      const mesh = o as Mesh;
      mesh.geometry?.dispose();
      (mesh.material as Material | undefined)?.dispose();
    });
  }
}

/** a stool's outline on the floor: a ring round its legs and seat (world) */
function stoolRing(room: Node, stool: Stool, material: Material): Mesh {
  const ring = new Mesh(shapes.torus(stool.r, SEAT_LINE, 6, 32), material);
  ring.position.copy(room.localToWorld(new Vec3(stool.x, LINE_HIGH, stool.z)));
  ring.rotation.x = Math.PI / 2;
  return ring;
}

/** a bench's footprint's corners, from its parts' box in its own frame (world) */
function benchCorners(room: Node, bench: Bench): Vec3[] {
  const toRoom = bench.toLocal.clone().invert(), { min, max } = bench.box;
  return [[min.x, min.z], [max.x, min.z], [max.x, max.z], [min.x, max.z]].map(([x, z]) => {
    const inRoom = new Vec3(x, min.y, z).applyMatrix4(toRoom).setY(LINE_HIGH);
    return room.localToWorld(inRoom);
  });
}

/** how high over the floor the plan's camera stands to show the whole room (m) */
function planFrom(): number {
  const half = Math.max(...HOUSES.tavern.half) * PLAN_MARGIN;
  return half / Math.tan((PLAN_FOV / 2) * Math.PI / 180);
}

/** A cylinder `radius` round from `from` to `to`. */
function segment(from: Vec3, to: Vec3, material: Material, radius: number): Mesh {
  const length = from.distanceTo(to);
  const piece = new Mesh(shapes.cylinder(radius, radius, Math.max(length, 1e-4), 6), material);
  piece.position.lerpVectors(from, to, 0.5);
  if (length > 1e-6) piece.quaternion.setFromUnitVectors(new Vec3(0, 1, 0), new Vec3().subVectors(to, from).normalize());
  return piece;
}
