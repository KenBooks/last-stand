// The shelves of wares behind Odo's counter (world/houses/merchant.ts), from play: "more detail on the bottles behind
// Odo... names on them, different made-up names that sound believable; labels of different sizes, not overly obvious;
// the boxes read as blocks; the jars with a cream band the same". Bottles of five makes (a wine bottle under a wax
// capsule, a shouldered spirit bottle, a round flask, a tall oil cruet, a square case bottle) in tinted glass, a few
// in clear glass with what's in them showing; each corked, some sealed over, its label one of the shop's own (an atlas
// of `PRINTS`, a name and what it is), of its own size; little boxes of joined boards under a lid, their corners
// bound and a hasp at the front, some with a card; glazed jars labelled the same, their mouths stoppered or tied over
// with cloth. Every bottle's glass is one material (its tint its vertices' colour), and so are their liquids, corks,
// capsules and labels: a shelf adds a handful of draws, not one a bottle.
import {
  Color, Geometry, LitMaterial, Material, Mesh, Node, Vec2, Vec3, floats,
} from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { box, type Mats } from './rooms';
import { lathe } from '../entities/models/shapes';
import { labelAtlas, labelOn, type LabelGrid, type LabelPlace, type LabelPrint } from './bottleLabels';
import { mulberry } from '../util';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** the shop's labels: a made-up name (a place, a maker, what it's made of) and what's in it, on papers of several
 *  stocks and inks; the jars' last */
const PRINTS: readonly LabelPrint[] = [
  { paper: '#e8dcb8', ink: '#5a1a10', word: 'HARROWGATE', lines: ['RED WINE', 'OF THE OSTRY VALE'] },
  { paper: '#1c2a4a', ink: '#d8b45a', word: 'THISTLEDOWN', lines: ['MEAD', 'OF HEATHER HONEY'] },
  { paper: '#efe4c8', ink: '#2a2a20', word: 'GREYFEN', lines: ['RYE SPIRIT', 'TWICE DRAWN'] },
  { paper: '#c8862a', ink: '#2a1408', word: 'COPPERHILL', lines: ['BRANDY', 'FINE & OLD'] },
  { paper: '#24402a', ink: '#e8dcb0', word: 'BLACK HERON', lines: ['JUNIPER GIN', 'OF THE MARSHES'] },
  { paper: '#6a1a18', ink: '#e6c878', word: 'RED KESTREL', lines: ['PORT WINE', 'LAID DOWN IN OAK'] },
  { paper: '#1a1714', ink: '#c8a050', word: 'BITTERWORT', lines: ['TINCTURE', 'A FEW DROPS ONLY'] },
  { paper: '#e6d2a8', ink: '#3a2410', word: 'MARROWELL', lines: ['TONIC', 'FOR THE BLOOD'] },
  { paper: '#f0e6cc', ink: '#203040', word: 'QUILLON', lines: ['BLADE OIL', 'KEEPS STEEL BRIGHT'] },
  { paper: '#d8c090', ink: '#402010', word: 'CALDER', lines: ['LAMP OIL', 'BURNS CLEAN'] },
  { paper: '#3a2a4a', ink: '#e0c890', word: 'DUSKBERRY', lines: ['WINE', 'SWEET & DARK'] },
  { paper: '#e8e0c8', ink: '#4a1a30', word: 'PENHALLOW', lines: ["WIDOW'S CORDIAL", 'OF ELDERFLOWER'] },
  { paper: '#ddd0b0', ink: '#2a3a20', word: 'HIGHMOOR', lines: ['WHISKY', 'OF PEATED BARLEY'] },
  { paper: '#2a3020', ink: '#d8c070', word: 'EMBERSAP', lines: ['LINIMENT', 'FOR ACHING JOINTS'] },
  { paper: '#efe8d8', ink: '#5a3010', word: 'MORROW', lines: ['SLEEPING DRAUGHT', 'ONE SPOON AT DUSK'] },
  { paper: '#c0a878', ink: '#202020', word: 'SALTMARSH', lines: ['VINEGAR', 'OF CIDER'] },
  { paper: '#e4d4b4', ink: '#3a1a0a', word: 'OXBLOOD', lines: ['VARNISH', 'FOR LEATHER & WOOD'] },
  { paper: '#4a1e1a', ink: '#ecd8a8', word: 'ROSEHIP', lines: ['SYRUP', 'FOR WINTER COUGHS'] },
  { paper: '#e0dcc8', ink: '#203a4a', word: 'CAMPHOR', lines: ['SPIRIT OF', 'RUB, DO NOT DRINK'] },
  { paper: '#d4b880', ink: '#2a1a0a', word: 'ALDERWICK', lines: ['PALE ALE', 'BOTTLED AT THE MILL'] },
  { paper: '#1e2e3a', ink: '#d0b878', word: 'WINTERGREEN', lines: ['OIL OF', 'FOR SORE HANDS'] },
  { paper: '#e8dcc0', ink: '#4a2a10', word: 'LINSEED', lines: ['OIL, BOILED', 'FOR BOWS & HAFTS'] },
  { paper: '#efe2c0', ink: '#3a2a10', word: 'ASHBY', lines: ['HONEY', 'OF CLOVER FIELDS'] },
  { paper: '#d8c8a0', ink: '#2a2a1a', word: 'BEESWAX', lines: ['SALVE', 'FOR CUTS & BURNS'] },
  { paper: '#3a3020', ink: '#e0c890', word: 'SADDLE SOAP', lines: ['TALLOWMERE', 'FOR TACK & BOOTS'] },
  { paper: '#e6dcc4', ink: '#4a1a10', word: 'WALNUTS', lines: ['PICKLED', 'IN SPICED VINEGAR'] },
  { paper: '#cfc0a0', ink: '#1a1a1a', word: 'PITCH', lines: ['PINE TAR', 'FOR SEAMS & ROPE'] },
  { paper: '#efe6d0', ink: '#5a1a1a', word: 'PEPPERCORN', lines: ['GROUND', 'FROM THE SOUTH'] },
  { paper: '#2a2018', ink: '#d8b870', word: 'GOOSE GREASE', lines: ['RENDERED', 'FOR CHAPPED SKIN'] },
  { paper: '#e0d0a8', ink: '#2a3a1a', word: 'SAMPHIRE', lines: ['PICKLED', 'OF THE SALT FLATS'] },
  { paper: '#d8cca8', ink: '#3a2010', word: 'TALLOW', lines: ['CANDLE FAT', 'BY THE POUND'] },
  { paper: '#ece4cc', ink: '#2a2a3a', word: 'SEALING WAX', lines: ['DOTTERELL', 'RED & BLACK'] },
  // (the potions' on the east wall's shelves, merchantWares.ts: from play, "some basic labels here")
  { paper: '#efe6cc', ink: '#7a1414', word: 'MENDWELL', lines: ['HEALING DRAUGHT', 'ONE SIP A WOUND'] },
  { paper: '#2a3a5a', ink: '#e8d8a0', word: 'VIGOUR', lines: ['TONIC OF', 'FOR THE WEARY'] },
  { paper: '#e4dcc0', ink: '#2a4a20', word: 'FEVERFEW', lines: ['CURE FOR FEVERS', 'THRICE A DAY'] },
  { paper: '#d8c890', ink: '#3a2a10', word: 'CLARITY', lines: ['OIL OF', 'FOR A CLOUDED MIND'] },
  { paper: '#2a4028', ink: '#e4d8a8', word: 'GREENSALVE', lines: ['SALVE', 'FOR BURNS & BITES'] },
  { paper: '#1a1a24', ink: '#c8b0e0', word: 'NIGHTEYE', lines: ['DRAUGHT', 'TO SEE IN THE DARK'] },
  { paper: '#ece8dc', ink: '#203a50', word: 'STILLWATER', lines: ['ANTIDOTE', 'FOR SNAKE & SPIDER'] },
  { paper: '#5a1a14', ink: '#f0d090', word: 'EMBERHEART', lines: ['ELIXIR', 'WARDS OFF THE COLD'] },
];
/** the atlas's grid, its cells 56 across: 448 by 280 with the potions' row, 0.50 MB on the GPU (0.67 with its
 *  levels; in cells of 64 the row would have made it 0.87). A label is never
 *  seen bigger: the nearest he comes is the counter's front, 2 m from the shelves, where through his eyes (66 degrees)
 *  the largest (4.6 cm) is 37 pixels on a 4K screen, and over his shoulder (55, 4 m back) 24; in cells of 128 the
 *  atlas was 2.7 MB, three quarters of it never shown. One channel (ink on paper, the colours given per label) would
 *  need a shader of the engine's own: its standard material takes a colour map. */
const GRID: LabelGrid = { columns: 8, rows: 5 };
const CELL = 56;
/** the first of the jars' labels, and of the potions' */
const JARS_FROM = 22;
const POTIONS_FROM = 32;

/** The shelves' materials, made once a shop. */
interface ShelfMats {
  /** tinted glass, its tint each bottle's vertices' colour */
  glass: LitMaterial;
  /** clear glass, what's in it showing */
  clear: LitMaterial;
  /** what's in a clear bottle, its colour its vertices' */
  liquid: LitMaterial;
  cork: LitMaterial;
  /** a wax or foil capsule over a cork, its colour its vertices' */
  capsule: LitMaterial;
  labels: LitMaterial;
  /** a jar's cloth tied over its mouth */
  cloth: LitMaterial;
}

let mats: ShelfMats | null = null;
function shelfMats(): ShelfMats {
  mats ??= {
    glass: new LitMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.08, metalness: 0.15, envMapIntensity: 1.8 }),
    clear: new LitMaterial({ color: 0xe4ece4, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.28,
      depthWrite: false, envMapIntensity: 2 }),
    liquid: new LitMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.15 }),
    cork: new LitMaterial({ color: 0x9a7048, roughness: 0.95 }),
    capsule: new LitMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.45, metalness: 0.2 }),
    labels: labelAtlas(PRINTS, GRID, CELL, 9221),
    cloth: new LitMaterial({ color: 0xc8b48a, roughness: 1 }),
  };
  return mats;
}

/** `geometry` painted `colour` in its vertices */
function painted(geometry: Geometry, colour: number): Geometry {
  const c = new Color(colour), count = geometry.attributes.position.count, colours = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) colours.set([c.r, c.g, c.b], i * 3);
  geometry.setAttribute('color', floats(colours, 3));
  return geometry;
}

/** a mesh of `geometry` in `material` at `at` in `parent`, turned `turn` about its upright */
function put(parent: Node, geometry: Geometry, material: Material, at: Vec3, turn = 0): Mesh {
  const mesh = new Mesh(geometry, material);
  mesh.position.copy(at);
  mesh.rotation.y = turn;
  parent.add(mesh);
  return mesh;
}

/** A make of bottle: its glass's profile (radius, height), its sides (4: a square case bottle), where its label goes
 *  (`labelled`: its body's middle height and radius there, or a flat face's distance out), how it's stopped, and how
 *  wide it stands on a shelf. */
interface Make {
  profile: [number, number][];
  sides: number;
  body: { middle: number; radius: number; flat?: boolean };
  capsule: boolean;
  wide: number;
}

/** the shelves' bottles: a wine bottle (a punt's shoulders, a long neck under a capsule), a shouldered spirit bottle, a
 *  round flask, a tall oil cruet, a square case bottle */
const MAKES: readonly Make[] = [
  { profile: [[0.001, 0], [0.031, 0], [0.033, 0.006], [0.033, 0.145], [0.028, 0.17], [0.013, 0.19], [0.0115, 0.232],
    [0.0135, 0.235], [0.0135, 0.242], [0.0105, 0.244]], sides: 14, body: { middle: 0.075, radius: 0.033 }, capsule: true, wide: 0.08 },
  { profile: [[0.001, 0], [0.029, 0], [0.031, 0.008], [0.031, 0.118], [0.026, 0.132], [0.012, 0.143], [0.0105, 0.172],
    [0.0135, 0.175], [0.0135, 0.183], [0.009, 0.185]], sides: 14, body: { middle: 0.06, radius: 0.031 }, capsule: false, wide: 0.075 },
  { profile: [[0.001, 0], [0.02, 0.002], [0.033, 0.014], [0.037, 0.045], [0.032, 0.074], [0.018, 0.088], [0.01, 0.098],
    [0.009, 0.148], [0.012, 0.151], [0.012, 0.158], [0.008, 0.16]], sides: 14, body: { middle: 0.044, radius: 0.037 }, capsule: false, wide: 0.085 },
  { profile: [[0.001, 0], [0.021, 0], [0.023, 0.006], [0.023, 0.165], [0.01, 0.195], [0.0075, 0.225], [0.0105, 0.228],
    [0.0105, 0.233], [0.007, 0.235]], sides: 12, body: { middle: 0.085, radius: 0.023 }, capsule: true, wide: 0.06 },
  { profile: [[0.001, 0], [0.042, 0], [0.046, 0.004], [0.046, 0.15], [0.022, 0.168], [0.011, 0.178], [0.011, 0.198],
    [0.0135, 0.201], [0.008, 0.203]], sides: 4, body: { middle: 0.075, radius: 0.032, flat: true }, capsule: false, wide: 0.085 },
];

/** the glass's tints (dark green, amber, brown, cobalt, olive) and what's in a clear bottle (spirit, oil, cordial, a
 *  tonic's green) */
const TINTS = [0x1e3a22, 0x7a4210, 0x3a2010, 0x1a2a5a, 0x3a3a14];
const DRINKS = [0xb06a1a, 0xc8a030, 0x8a1a2a, 0x4a7a2a];
/** a capsule's wax or foil: red, black, gold, green */
const CAPSULES = [0x7a1410, 0x141210, 0xb08a30, 0x1e3a1a];

/** The radius of a profile at height `y`. */
function radiusAt(profile: readonly [number, number][], y: number): number {
  for (let i = 1; i < profile.length; i++) {
    const [r0, y0] = profile[i - 1], [r1, y1] = profile[i];
    if (y >= y0 && y <= y1 && y1 > y0) return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
  }
  return profile[profile.length - 1][0];
}

/** A label's size, of its own: small, middling or larger (never large), tall about as it's wide, from `rng`. */
function labelSize(rng: () => number): number {
  const pick = rng();
  return pick < 0.35 ? 0.022 + rng() * 0.006 : pick < 0.8 ? 0.03 + rng() * 0.008 : 0.04 + rng() * 0.006;
}

/** Labels dealt out in turn, each its own name until they've all gone round. */
class Dealer {
  constructor(private next: number, private readonly from: number, private readonly to: number) {}
  deal(): number {
    const k = this.next;
    this.next = this.next + 1 >= this.to ? this.from : this.next + 1;
    return k;
  }
}
const bottleLabels = new Dealer(0, 0, JARS_FROM), jarLabels = new Dealer(JARS_FROM, JARS_FROM, POTIONS_FROM);
const potionLabels = new Dealer(POTIONS_FROM, POTIONS_FROM, PRINTS.length);

/** A potion's label (merchantWares.ts's shelves), the next of the potions' names, as it sits on its bottle (`place`,
 *  facing +z), and the labels' material: the shop's one atlas. */
export function potionLabel(place: LabelPlace): Mesh {
  return new Mesh(labelOn(place, potionLabels.deal(), GRID), shelfMats().labels);
}

/** A bottle of `make` standing at `at` in `parent`, turned `turn`: its glass tinted or clear (what's in it showing to
 *  its level), its cork in its neck standing proud, a capsule of wax over it if it has one, its label of its own size
 *  facing the room (+z), and a little one round some necks. */
function bottle(parent: Node, make: Make, at: Vec3, turn: number, rng: () => number): void {
  const M = shelfMats(), clear = rng() < 0.3;
  const glass = lathe(make.profile, make.sides);
  if (make.sides === 4) glass.rotateY(Math.PI / 4);
  if (clear) {
    put(parent, glass, M.clear, at, turn);
    // (what's in it, to a level in its body: its glass's inside, flat on top)
    const level = make.body.middle * (1.3 + rng() * 0.5);
    const inside: [number, number][] = make.profile.filter(([, y]) => y < level)
      .map(([r, y]) => [Math.max(0.001, r - 0.0025), y === 0 ? 0.0025 : y]);
    inside.push([radiusAt(make.profile, level) - 0.0025, level], [0.001, level]);
    const drink = lathe(inside, make.sides);
    if (make.sides === 4) drink.rotateY(Math.PI / 4);
    put(parent, painted(drink, DRINKS[Math.floor(rng() * DRINKS.length)]), M.liquid, at, turn);
  } else {
    put(parent, painted(glass, TINTS[Math.floor(rng() * TINTS.length)]), M.glass, at, turn);
  }
  // (the cork, a little of it out of the lip; a capsule of wax or foil down over it and the lip)
  const top = make.profile[make.profile.length - 1][1], neck = radiusAt(make.profile, top - 0.012) - 0.002;
  put(parent, lathe([[0.001, -0.014], [neck * 0.92, -0.014], [neck * 1.1, 0.006], [neck * 1.04, 0.009], [0.001, 0.009]], 8), M.cork,
    at.clone().add(V(0, top, 0)), turn);
  if (make.capsule || rng() < 0.25) {
    const lip = radiusAt(make.profile, top - 0.006) + 0.0012;
    const capsule = lathe([[lip, -0.024], [lip + 0.0006, -0.004], [lip * 0.92, 0.008], [lip * 0.6, 0.0105], [0.001, 0.011]], 10);
    put(parent, painted(capsule, CAPSULES[Math.floor(rng() * CAPSULES.length)]), M.capsule, at.clone().add(V(0, top, 0)), turn);
  }
  // (its label, of its own size, a little below or above its body's middle)
  const high = labelSize(rng), middle = make.body.middle + (rng() - 0.5) * 0.02;
  const place: LabelPlace = make.body.flat
    ? { from: middle - high / 2, to: middle + high / 2, face: make.body.radius, wide: high * 1.05 }
    : { from: middle - high / 2, to: middle + high / 2, radius: radiusAt(make.profile, middle), arc: Math.min(1.9, (high * 1.1) / make.body.radius) };
  put(parent, labelOn(place, bottleLabels.deal(), GRID), M.labels, at, turn);
  // (a neck label on some wine bottles: a narrow band under the capsule)
  if (make.capsule && make.sides > 4 && rng() < 0.5) {
    const neckAt = top - 0.045, r = radiusAt(make.profile, neckAt);
    put(parent, labelOn({ from: neckAt - 0.007, to: neckAt + 0.007, radius: r, arc: 2.2 }, bottleLabels.deal(), GRID), M.labels, at, turn);
  }
}

/** A little box of joined boards, `w` by `h` by `d`, at `at` in `parent`, turned `turn`: its body, a lid a little
 *  proud of it all round, its corners bound in iron, a hasp and a keyhole plate at its front, a card on some. */
function littleBox(parent: Node, M: Mats, w: number, h: number, d: number, at: Vec3, turn: number,
  rng: () => number): void {
  const g = new Node();
  g.position.copy(at);
  g.rotation.y = turn;
  parent.add(g);
  const lid = 0.014;
  box(g, w, h - lid, d, 0, 0, 0, M.panel);
  // (the lid's board a hair over the body all round, and its edge moulded: a thinner board on it)
  box(g, w + 0.008, lid * 0.6, d + 0.008, 0, h - lid, 0, M.oak);
  box(g, w - 0.01, lid * 0.4, d - 0.01, 0, h - lid * 0.4, 0, M.oak);
  // (the boards' joints down its front: dark lines between them)
  for (const sx of [-1, 1]) box(g, 0.003, h - lid - 0.01, 0.002, sx * w * 0.17, 0.005, d / 2 + 0.0005, M.dark, false);
  // (iron at its front corners, top and bottom)
  for (const sx of [-1, 1]) {
    for (const y of [0.004, h - lid - 0.022]) {
      box(g, 0.018, 0.018, 0.002, sx * (w / 2 - 0.008), y, d / 2 + 0.001, M.iron, false);
      box(g, 0.002, 0.018, 0.018, sx * (w / 2 + 0.001), y, d / 2 - 0.008, M.iron, false);
    }
  }
  // (the hasp hanging from the lid over a keyhole plate)
  box(g, 0.012, 0.026, 0.003, 0, h - lid - 0.02, d / 2 + 0.0015, M.brass, false);
  box(g, 0.004, 0.006, 0.002, 0, h - lid - 0.016, d / 2 + 0.0035, M.dark, false);
  // (a card tacked to some)
  if (rng() < 0.5) {
    const card = labelOn({ from: (h - lid) * 0.25, to: (h - lid) * 0.25 + 0.028, face: d / 2 + 0.001, wide: 0.034 },
      jarLabels.deal(), GRID);
    put(g, card, shelfMats().labels, V(w * 0.25, 0, 0));
  }
}

/** a jar's glazed stoneware: a foot, a full belly, a short neck and a rolled lip (Odo's restocking jars too), round
 *  in 20 sides (in 12 its facets showed) */
export const jarGeo = (): Geometry => shapes.lathe([[0, 0], [0.05, 0], [0.065, 0.06], [0.05, 0.14], [0.03, 0.16], [0.035, 0.19], [0, 0.19]]
  .map(([r, yy]) => new Vec2(r, yy)), 20);

/** how many jars have been dressed without a seed of their own (Odo's restocking jars), each the next one's stream */
let jarsDressed = 0;

/** A jar dressed: a label of its own (its size its own, a name of the jars'), and its mouth stoppered with a cork or
 *  tied over with a cloth and a cord. Its shape and size stay `jarGeo`'s (Odo's hands are set round it). */
export function dressJar(jar: Node, M: Mats, seed = 101 + jarsDressed++): void {
  const rng = mulberry(seed * 7 + 3), S = shelfMats();
  const high = labelSize(rng) + 0.004, middle = 0.088 + (rng() - 0.5) * 0.015;
  // (the belly narrows from 6.5 cm at 6 cm up to 5 at 14: the band a cone's side, its foot and top on the glaze)
  const belly = (y: number) => 0.065 - (y - 0.06) * 0.1875;
  const from = middle - high / 2, to = middle + high / 2;
  jar.add(new Mesh(labelOn({ from, to, radius: belly(from), radiusTop: belly(to), arc: Math.min(1.5, (high * 1.15) / belly(middle)) },
    jarLabels.deal(), GRID), S.labels));
  if (rng() < 0.5) {
    const stopper = new Mesh(shapes.cylinder(0.03, 0.027, 0.024, 10), S.cork);
    stopper.position.y = 0.198;
    jar.add(stopper);
    return;
  }
  // (a cloth over its mouth, gathered down over the lip and tied round its neck)
  const cloth = new Mesh(lathe([[0.001, 0.196], [0.03, 0.194], [0.039, 0.186], [0.038, 0.17], [0.033, 0.162], [0.036, 0.158]], 20), S.cloth);
  jar.add(cloth);
  const cord = new Mesh(shapes.torus(0.0335, 0.0022, 4, 16).rotateX(Math.PI / 2), M.leather);
  cord.position.y = 0.168;
  jar.add(cord);
}

/** what stands on a shelf, its kind in turn by the shelf's stream: a jar, a bottle or a little box */
type Ware = 'jar' | 'bottle' | 'box';

/**
 * A shelf of wares on a wall (its frame) at (x, y), `w` long: its board and two brackets, and along it jars, bottles of
 * every make and little boxes, a few bottles stood together, `gap` left bare at its left end (where Odo stocks it).
 */
export function waresShelf(frame: Node, M: Mats, x: number, y: number, w: number, seed: number, gap = 0): void {
  box(frame, w, 0.04, 0.3, x, y, 0.15, M.oak);
  for (const sx of [-1, 1]) box(frame, 0.04, 0.18, 0.24, x + sx * (w / 2 - 0.1), y - 0.18, 0.12, M.timber);
  const tints = [0x6a2a14, 0x2a5a3a, 0x8a6a2a, 0x3a3a6a, 0xb87a4a], rng = mulberry(seed * 31 + 7);
  let at = x - w / 2 + 0.12 + gap, k = seed;
  const top = y + 0.04;
  while (at < x + w / 2 - 0.12) {
    const kind: Ware = (['jar', 'bottle', 'box'] as const)[k % 3], tint = tints[k % tints.length];
    k = (k * 7 + 3) % 97;
    if (kind === 'jar') {
      const jar = new Mesh(jarGeo(), new LitMaterial({ color: tint, roughness: 0.6 }));
      jar.position.set(at + 0.06, top, 0.15);
      jar.rotation.y = (rng() - 0.5) * 0.6;
      jar.castShadow = true;
      dressJar(jar, M, seed * 13 + k);
      frame.add(jar);
      at += 0.16;
    } else if (kind === 'bottle') {
      // (one bottle, or two or three stood together, of makes of their own)
      const count = 1 + Math.floor(rng() * 2.4);
      for (let n = 0; n < count && at < x + w / 2 - 0.1; n++) {
        const make = MAKES[Math.floor(rng() * MAKES.length)];
        bottle(frame, make, V(at + make.wide / 2, top, 0.13 + rng() * 0.06), (rng() - 0.5) * 0.5, rng);
        at += make.wide + 0.008;
      }
      at += 0.02;
    } else {
      const bw = 0.12 + rng() * 0.06, bh = 0.08 + rng() * 0.06, bd = 0.11 + rng() * 0.05;
      littleBox(frame, M, bw, bh, bd, V(at + bw / 2 + 0.01, top, 0.15), (rng() - 0.5) * 0.4, rng);
      at += bw + 0.04;
    }
  }
}
