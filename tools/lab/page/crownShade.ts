// `lab light --shade`: each kind of tree shown casts about as much shade from its simple crown as from its grown one.
// On Low and Very low a crown casts its shadow from a shape of its own, a level skirt under each of its lumps
// (`crownShadow` in src/world/simpleTrees.ts, `Geometry.userData.caster`), sized as its kind is built so the skirts
// shade the ground its grown leaves do (`skirtReach`). That sizing is the game's own weighing, by a sun of one slant
// from two sides; this reads the two shapes apart from it, as cast by the sun the place shown is lit by: each grown
// leaf card's leaves a disc in the card's plane, each skirt its triangles, both fallen along the sun onto level
// ground and weighed on one grid (`groundShade.ts`), in the tree's own space, the sun turned four ways round it (a
// tree is planted turned any way). A problem where a kind's skirts shade over `SHADE_MOST` or under `SHADE_LEAST` of
// its grown leaves' ground. With one reach for every kind the small oak and the young trees cast 2.4 to 2.5 times
// their grown leaves' shade, and no check read it. With --canary each kind's skirts made twice as wide must be found
// over, and half as wide under. It reads no frame: the shapes are the level's own whichever level is drawn.
import { DirectionalLight, Geometry, Mesh, Vec3 } from './sceneApi.ts';
import type { Report } from './lab';
import { G } from '../../../src/state';
import { shapesOf } from '../../../src/world/simpleTrees';
import {
  emptyLike, fallen, gridOver, shadeEllipse, shadeTriangle, shadedCells, shadedInBoth, type Ground, type Point,
} from './groundShade';

/** the grid's cells a side, over the two shadows together */
const CELLS = 128;
/** the corners of a grown leaf card, and of a triangle */
const CARD_CORNERS = 4;
const TRIANGLE_CORNERS = 3;
/** a grown card's leaves: a disc this share of the card's side from its middle (`paintCluster` in
 *  src/world/foliage.ts) */
const LEAF = 0.37;
/** the ways the sun is turned round a tree, degrees */
const TURNS = [0, 90, 180, 270];
/** the most and the least of its grown leaves' shade a kind's skirts may cast, over every turn of the sun together:
 *  half as much again, or a quarter less */
const SHADE_MOST = 1.5;
const SHADE_LEAST = 0.75;
/** the lowest the sun may stand for a reading, as its way's height: lower, a shadow runs off over the ground */
const SUN_LOWEST = 0.1;
/** with --canary: the skirts made this many times as wide, which must be found over and under */
const CANARY_WIDER = 2;
const CANARY_NARROWER = 0.5;

/** A kind of tree's two shapes: its grown leaves, and what its simple crown casts its shadow from. */
interface Crown {
  name: string;
  grown: Geometry;
  caster: Geometry;
}

/** A disc of leaves: its middle, and two of its radii square to each other. */
interface Disc {
  middle: Point;
  one: Point;
  other: Point;
}

/** A triangle's corners. */
type Triangle = Point[];

/** A crown's shade under one sun, in cells: its grown leaves', its skirts', and what both shade. */
interface Weighed {
  grown: number;
  skirts: number;
  both: number;
}

/** The way from `from` to `to`. */
const between = (from: Point, to: Point): Point => [to[0] - from[0], to[1] - from[1], to[2] - from[2]];

/** `way`, `by` times as long. */
const scaled = (way: Point, by: number): Point => [way[0] * by, way[1] * by, way[2] * by];

/** `at` moved by `way`. */
const moved = (at: Point, way: Point): Point => [at[0] + way[0], at[1] + way[1], at[2] + way[2]];

/** How far `one` is from `other`. */
const apart = (one: Point, other: Point): number => Math.hypot(...between(one, other));

/** `at` on the ground moved by `way`, `by` times. */
const movedOnGround = (at: Ground, way: Ground, by: number): Ground => [at[0] + way[0] * by, at[1] + way[1] * by];

/** `way` turned `degrees` round the upright. */
function turnedRound(way: Point, degrees: number): Point {
  const angle = degrees * Math.PI / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return [way[0] * cos + way[2] * sin, way[1], way[2] * cos - way[0] * sin];
}

/** Corner `index` of `geometry`. */
function cornerOf(geometry: Geometry, index: number): Point {
  const places = geometry.attributes.position;
  return [places.getX(index), places.getY(index), places.getZ(index)];
}

/**
 * The way to the sun (or the moon) the place shown is lit by, as the engine takes it: the strongest shown light that
 * shines along one way, from what it shines on to where it stands. None where none is shown.
 */
function sunShown(): Point | null {
  const suns: DirectionalLight[] = [];
  G.scene.traverseVisible((node) => {
    if (node instanceof DirectionalLight && node.intensity > 0) suns.push(node);
  });
  if (!suns.length) return null;
  const sun = suns.reduce((strongest, light) => (light.intensity > strongest.intensity ? light : strongest));
  const stands = sun.getWorldPosition(new Vec3());
  const shinesOn = sun.target.getWorldPosition(new Vec3());
  const way = stands.sub(shinesOn).normalize();
  return [way.x, way.y, way.z];
}

/** The crowns shown that cast their shadow from a shape of their own, each kind once, by its leaves' mesh's name. */
function crownsShown(): Crown[] {
  const crowns = new Map<Geometry, Crown>();
  G.scene.traverseVisible((node) => {
    if (!(node instanceof Mesh)) return;
    const shapes = shapesOf(node);
    if (shapes.length < 2) return;
    const [grown, simple] = shapes;
    const caster = simple.userData.caster as Geometry | undefined;
    if (!caster) return;
    const known = crowns.get(simple);
    if (!known) crowns.set(simple, { name: node.name, grown, caster });
    else if (!known.name) known.name = node.name;
  });
  return [...crowns.values()];
}

/** The leaves of each of `grown`'s cards, as a disc in the card's plane. */
function leafDiscs(grown: Geometry): Disc[] {
  const discs: Disc[] = [];
  const cards = Math.floor(grown.attributes.position.count / CARD_CORNERS);
  for (let card = 0; card < cards; card++) {
    const corners = [0, 1, 2, 3].map((corner) => cornerOf(grown, card * CARD_CORNERS + corner));
    const [first, second, third, fourth] = corners;
    // (a card's two edges from its first corner: to its second, and to the nearer of the other two, the further
    // being across its diagonal)
    const beside = apart(first, third) < apart(first, fourth) ? third : fourth;
    const diagonal = beside === third ? fourth : third;
    discs.push({
      middle: moved(first, scaled(between(first, diagonal), 0.5)),
      one: scaled(between(first, second), LEAF),
      other: scaled(between(first, beside), LEAF),
    });
  }
  return discs;
}

/** `caster`'s triangles, each made `wider` times as wide about its first corner: a skirt's fan's middle. */
function skirtsOf(caster: Geometry, wider: number): Triangle[] {
  if (caster.index) throw new Error('lab: light --shade: a crown\'s caster is indexed, its triangles not read');
  const triangles: Triangle[] = [];
  const count = Math.floor(caster.attributes.position.count / TRIANGLE_CORNERS);
  for (let triangle = 0; triangle < count; triangle++) {
    const middle = cornerOf(caster, triangle * TRIANGLE_CORNERS);
    const rim = [1, 2].map((corner) => {
      const at = cornerOf(caster, triangle * TRIANGLE_CORNERS + corner);
      return moved(middle, scaled(between(middle, at), wider));
    });
    triangles.push([middle, ...rim]);
  }
  return triangles;
}

/** The shade `discs` and `skirts` cast on level ground under `sun`, weighed on one grid over both. */
function weigh(discs: Disc[], skirts: Triangle[], sun: Point): Weighed {
  // (a shadow falls along straight rays, so a way falls as a point does)
  const fallenDiscs = discs.map((disc) => ({
    middle: fallen(disc.middle, sun),
    one: fallen(disc.one, sun),
    other: fallen(disc.other, sun),
  }));
  const fallenSkirts = skirts.map((skirt) => skirt.map((corner) => fallen(corner, sun)));
  const reached: Ground[] = fallenSkirts.flat();
  for (const disc of fallenDiscs) {
    // (the box its ellipse lies in: its middle either way along both radii)
    for (const way of [-1, 1]) {
      const along = movedOnGround(disc.middle, disc.one, way);
      reached.push(movedOnGround(along, disc.other, -1), movedOnGround(along, disc.other, 1));
    }
  }
  const grown = gridOver(reached, CELLS);
  const cast = emptyLike(grown);
  for (const disc of fallenDiscs) shadeEllipse(grown, disc.middle, disc.one, disc.other);
  for (const [a, b, c] of fallenSkirts) shadeTriangle(cast, a, b, c);
  return { grown: shadedCells(grown), skirts: shadedCells(cast), both: shadedInBoth(grown, cast) };
}

/** `crown`'s shade under `sun` turned each of `TURNS` round it, its skirts `wider` times as wide. */
function weighedRound(crown: Crown, sun: Point, wider: number): Weighed[] {
  const discs = leafDiscs(crown.grown);
  const skirts = skirtsOf(crown.caster, wider);
  return TURNS.map((turn) => weigh(discs, skirts, turnedRound(sun, turn)));
}

/** The skirts' shade as a share of the grown leaves', under each sun weighed. */
const sharesOf = (weighed: Weighed[]): number[] => weighed.map((under) => under.skirts / under.grown);

/** The skirts' shade as a share of the grown leaves' over every sun weighed together: the kind's, its trees turned
 *  every way. */
function shareOverAll(weighed: Weighed[]): number {
  const skirts = weighed.reduce((sum, under) => sum + under.skirts, 0);
  const grown = weighed.reduce((sum, under) => sum + under.grown, 0);
  return skirts / grown;
}

/** What a round's lines and problems are gathered in, under the scenario's name. */
interface Judged {
  name: string;
  lines: string[];
  problems: string[];
}

/**
 * The canaries on `crown`: its skirts made `CANARY_WIDER` times as wide must be found over `SHADE_MOST`, and
 * `CANARY_NARROWER` times as wide under `SHADE_LEAST`.
 */
function plantWidths(crown: Crown, sun: Point, judged: Judged): void {
  const wide = shareOverAll(weighedRound(crown, sun, CANARY_WIDER));
  const narrow = shareOverAll(weighedRound(crown, sun, CANARY_NARROWER));
  const wideSeen = wide > SHADE_MOST;
  const narrowSeen = narrow < SHADE_LEAST;
  judged.lines.push(`      canary, its skirts ${CANARY_WIDER} times as wide: ${wide.toFixed(2)}`
    + `${wideSeen ? '' : ' (UNSEEN)'}; ${CANARY_NARROWER} times: ${narrow.toFixed(2)}`
    + `${narrowSeen ? '' : ' (UNSEEN)'}`);
  const canary = `${judged.name}: ${crown.name}: the canary, its skirts`;
  if (!wideSeen) judged.problems.push(`${canary} twice as wide, went unseen`);
  if (!narrowSeen) judged.problems.push(`${canary} half as wide, went unseen`);
}

/**
 * One crown's line: its skirts' shade as a share of its grown leaves' over every turn of the sun together, with the
 * least and the most of the turns and how much of the grown leaves' shade the skirts lie over; a problem where the
 * share over all is outside `SHADE_LEAST` to `SHADE_MOST`, or nothing was weighed.
 */
function judgeCrown(crown: Crown, sun: Point, judged: Judged): void {
  const weighed = weighedRound(crown, sun, 1);
  const cards = Math.floor(crown.grown.attributes.position.count / CARD_CORNERS);
  if (weighed.some((under) => under.grown === 0 || under.skirts === 0)) {
    judged.problems.push(`${judged.name}: ${crown.name}: no shade was weighed (${cards} grown cards; no cell shaded)`);
    return;
  }
  const share = shareOverAll(weighed);
  const turns = sharesOf(weighed);
  const least = Math.min(...turns).toFixed(2);
  const most = Math.max(...turns).toFixed(2);
  const under = Math.min(...weighed.map((one) => one.both / one.grown)).toFixed(2);
  const off = share > SHADE_MOST || share < SHADE_LEAST;
  judged.lines.push(`    ${crown.name}: its skirts shade ${share.toFixed(2)} of its grown leaves' ground `
    + `(${least} to ${most} as the sun turns round it), lying over ${under} of it at the least; ${cards} grown cards`
    + `${off ? ' (OFF)' : ''}`);
  if (!off) return;
  const held = share > SHADE_MOST ? `${SHADE_MOST} at the most` : `${SHADE_LEAST} at the least`;
  judged.problems.push(`${judged.name}: ${crown.name}: the simple crown casts ${share.toFixed(2)} of its grown `
    + `leaves' shade (${held})`);
}

/**
 * Each kind of tree shown in the place the hero stands in: its simple crown's skirts' shade on level ground against
 * its grown leaves', under the place's sun. A problem where no sun or no such crown is shown (nothing was read), or a
 * kind's skirts shade too much or too little; with a canary, skirts planted too wide and too narrow must be found.
 */
export function shadeRound(name: string, canary: boolean): Report {
  const judged: Judged = { name, lines: [], problems: [] };
  const sun = sunShown();
  const crowns = crownsShown();
  if (!sun || sun[1] < SUN_LOWEST) {
    const found = sun ? `its way ${sun[1].toFixed(2)} up` : 'none shown';
    judged.problems.push(`${name}: no sun stands over the place shown (${found}): nothing was read`);
    return { text: '', problems: judged.problems };
  }
  if (!crowns.length) judged.problems.push(`${name}: no tree shown casts from a shape of its own: nothing was read`);
  const from = sun.map((part) => part.toFixed(2)).join(' ');
  judged.lines.push(`  the simple crowns' shade under the sun from ${from}, of their grown leaves' `
    + `(${SHADE_LEAST} to ${SHADE_MOST} held):`);
  for (const crown of crowns) {
    judgeCrown(crown, sun, judged);
    if (canary) plantWidths(crown, sun, judged);
  }
  return { text: judged.lines.join('\n'), problems: judged.problems };
}
