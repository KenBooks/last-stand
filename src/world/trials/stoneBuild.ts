// The Waking Stone as built (#1506): its altar, the stone, its rings, shards, runes, black hole and shaft, each
// named and returned to what moves them (`liveStone` in stone.ts, on the page; world/houses/trials.ts lays it). It
// names nothing of the page, so a room's worker may build it.
import {
  AdditiveBlending, Color, DoubleSide, floats, Geometry, LitMaterial, Mesh, Node, UnlitMaterial, Vec3,
} from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { STONE } from '../../data/houses/trials';
import { CHAMBER } from '../../data/sunkenTrials';
import { canvasOf, ctx2d, granite, pbrMaterialMaps, runeCircle, textureFromCanvas, veins } from '../../core/textures';
import { nearGlow } from '../../core/effectGlow';
import { mulberry, TAU } from '../../util';
import { boxUVs } from '../rockGeo';
import { valueNoise3 } from '../../core/patterns';
import { altar, ALTAR_ROUND, SUNK } from './altar';
import { buildVortex } from './stoneVortex';
import { keepApart } from '../rooms';
import { ease, OPENING, ROOF } from './shape';

/** the altar's height (m) and how far round it reaches at its foot (world/trials/altar.ts) */
export const PEDESTAL = { high: 0.95, round: ALTAR_ROUND };
/** how many shards float round it (`lab chamberwake` reads them by name, `shard k`) */
export const SHARDS = 9;
/** the shockwave: its reach at its widest (m) and its ring's width (m) */
export const SHOCK = { reach: 9, wide: 0.5 };
/** the ripple over the floor (round 23, Kenneth: the high shot over the flagstones "needs an event synced to the
 *  song"): where it starts and how far it runs (m from the stone, out to the island's rim), its ring's width as a
 *  share of its reach, how high over the floor it's laid (m) and its brightest */
export const RIPPLE = { from: 1.6, reach: 14, wide: 0.07, over: 0.2, most: 0.85 };
/** the stone's size (its half widths, m), how far it rises and falls (m) and in how long (s) */
export const BODY = { x: 1.1, y: 1.55, z: 0.95, bob: 0.12, bobFor: 7.5 };
/** its rings: each its radius (m), its tilt (rad about x and z), how long it takes round (s, + one way, - the other) */
export const RINGS: readonly (readonly [number, number, number, number])[] = [[2.15, 0.38, 0.12, 16], [2.6, -0.3, -0.34, -23]];
/** the shaft of light: its half width at its foot and at the roof (m), and how bright */
export const SHAFT = { foot: 2.3, top: 1.0, opacity: 0.11 };

/** A soft picture for a fading thing: across `u` (0 to 1) as `along` says, across `v` falling off from the middle.
 *  `tall`: the shaft's (brightest low, gone at its foot and top); else a ring's arc (its tail gone, its head bright). */
export function fadePicture(tall: boolean): ReturnType<typeof textureFromCanvas> {
  const w = tall ? 32 : 128, h = tall ? 128 : 8, c = canvasOf(w, h), cx = ctx2d(c), image = cx.createImageData(w, h);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const u = (i + 0.5) / w, v = (j + 0.5) / h;
      const a = tall
        ? Math.max(0, 1 - (u * 2 - 1) ** 2) ** 1.5 * Math.min(1, (1 - v) * 14) * Math.min(1, v * 3) * (0.45 + 0.55 * v)
        : u ** 2.2 * Math.max(0, 1 - (v * 2 - 1) ** 2);
      const k = (j * w + i) * 4;
      image.data[k] = image.data[k + 1] = image.data[k + 2] = Math.round(255 * a);
      image.data[k + 3] = 255;
    }
  }
  cx.putImageData(image, 0, 0);
  return textureFromCanvas(c);
}

/** `g` drawn out into a great jagged stone: narrowed toward its ends, most to the point it hangs from below. */
function floatingRock(seed: number, main = false): Geometry {
  // Free fractures above and below, with a slanting split and pale freshly chipped faces.
  const g = shapes.icosahedron(1, main ? 4 : 2);
  const p = g.attributes.position, colors = new Float32Array(p.count * 3);
  const lean = Math.sin(seed) * 0.3;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const fault = Math.abs(y + x * 0.54 + z * lean + 0.13);
    const chip = valueNoise3(x * 5, y * 5, z * 5, seed + 1);
    const block = valueNoise3(x * 1.6, y * 1.6, z * 1.6, seed);
    const cleft = 1 - ease(0, 0.19, fault);
    const r = 0.77 + 0.35 * block + 0.1 * chip - 0.12 * cleft;
    const side = r * (1 - (y < 0 ? 0.54 : 0.31) * y * y);
    p.setXYZ(i, x * side + y * lean, y * r + 0.13 * z, z * side);
    const v = (0.52 + 0.8 * chip + 0.52 * block) * (1 - 0.58 * cleft);
    colors.set([v * 0.87, v, v * 1.13], 3 * i);
  }
  g.computeVertexNormals();
  boxUVs(g);
  const uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, uv.getX(i) * 0.57 + seed * 0.37, uv.getY(i) * 0.57);
  g.setAttribute('color', floats(colors, 3));
  return g;
}

/** A flat arc in x and z of `radius`, `wide` m across, over `span` rad from angle 0; u runs along it (0 its tail), or
 *  stands at 1 all round it (`even`: a ring as bright all round). */
function arc(radius: number, wide: number, span: number, segments: number, even = false): Geometry {
  const pos: number[] = [], uv: number[] = [], index: number[] = [];
  for (let k = 0; k <= segments; k++) {
    const t = k / segments, a = t * span, s = Math.sin(a), c = Math.cos(a);
    pos.push(s * (radius - wide / 2), 0, c * (radius - wide / 2), s * (radius + wide / 2), 0, c * (radius + wide / 2));
    uv.push(even ? 1 : t, 0, even ? 1 : t, 1);
    if (k < segments) index.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
  }
  const g = new Geometry();
  g.setAttribute('position', floats(new Float32Array(pos), 3));
  g.setAttribute('uv', floats(new Float32Array(uv), 2));
  g.setIndex(index);
  return g;
}

/** The shaft: four tapering planes crossed round its axis, from the floor to the roof. */
export function shaftGeometry(): Geometry {
  const pos: number[] = [], uv: number[] = [], index: number[] = [];
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI, s = Math.sin(a), c = Math.cos(a), base = pos.length / 3;
    for (const [side, up] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) {
      const half = up ? SHAFT.top : SHAFT.foot;
      pos.push(c * side * half, up * (ROOF + OPENING.rise), -s * side * half);
      uv.push((side + 1) / 2, up);
    }
    index.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const g = new Geometry();
  g.setAttribute('position', floats(new Float32Array(pos), 3));
  g.setAttribute('uv', floats(new Float32Array(uv), 2));
  g.setIndex(index);
  return g;
}

/** A shard of the stone as laid: its mesh, its size, its orbit (its reach, height, angle, speed round, spin and
 *  phase), and where it lies asleep on the altar and how it's turned there. */
export interface ShardLaid {
  piece: Mesh; size: Vec3; r: number; y: number; at: number; speed: number; spin: number; phase: number;
  heap: Vec3; lying: Vec3;
}

/** The stone as laid: what moves of it (`liveStone`). */
export interface StoneLaid {
  stone: Node; swirl: Mesh; floating: Node; monolith: Mesh; shell: Mesh; crackShell: Mesh; hole: Mesh; disc: Node;
  whirl: Node; rim: Node; rings: { turn: Node; round: number }[]; shards: ShardLaid[]; shock: Mesh; ripple: Mesh;
  shaft: Mesh;
}

/** The Waking Stone, its pedestal, rings, shards, runes and shaft, built into `group` (their motion the page's:
 *  `liveStone` in stone.ts);
 *  `floating` false builds the altar, its runes and the shaft alone (the Guardian's Deep: Kenneth's round 16, "for the
 *  battleground where the fight happens, there should not be a rock there"). */
export function layStone(group: Node, afloat = true): StoneLaid {
  const rng = mulberry(8123);
  const stone = new Node();
  stone.name = 'waking stone';
  stone.position.set(STONE.x, 0, STONE.z);
  group.add(stone);
  // --- the altar: an ancient carved round in three tiers, the rune circle sunk into its top (world/trials/altar.ts) ---
  const carved = new LitMaterial({ ...pbrMaterialMaps(granite(7), 1, 1.3), map: null, vertexColors: true, roughness: 0.9 });
  const plinth = new Mesh(altar(), carved);
  plinth.name = 'altar';
  plinth.castShadow = plinth.receiveShadow = true;
  stone.add(plinth);
  // (the runes on its top: a swirl of them, turning slowly)
  const runes = nearGlow(new UnlitMaterial({
    map: runeCircle(7, 512), color: new Color(CHAMBER.vein).multiplyScalar(0.9), transparent: true,
    blending: AdditiveBlending, depthWrite: false,
  }));
  const swirl = new Mesh(shapes.plane(SUNK.round * 2, SUNK.round * 2).rotateX(-Math.PI / 2), runes);
  swirl.position.y = PEDESTAL.high - SUNK.deep + 0.008;
  stone.add(swirl);
  // --- the stone itself, floating: jagged, faceted, its veins glowing; a second weave of light over them ---
  const body = new LitMaterial({
    ...pbrMaterialMaps(granite(7), 1, 1), color: 0x485668, vertexColors: true, roughness: 0.49,
    emissive: CHAMBER.vein, emissiveMap: veins(41, 7), emissiveIntensity: 1.6,
  });
  const floating = new Node();
  floating.position.y = STONE.float;
  stone.add(floating);
  const shape = floatingRock(812, true);
  const monolith = new Mesh(shape, body);
  monolith.scale.set(BODY.x, BODY.y, BODY.z);
  monolith.rotation.set(0.12, 0.4, 0.22);
  floating.add(monolith);
  const weave = nearGlow(new UnlitMaterial({
    map: veins(77, 5), color: new Color(CHAMBER.core).multiplyScalar(1.6), transparent: true, opacity: 0.5,
    blending: AdditiveBlending, depthWrite: false,
  }));
  const shell = new Mesh(shape, weave);
  shell.scale.copy(monolith.scale).multiplyScalar(1.02);
  shell.rotation.copy(monolith.rotation);
  floating.add(shell);
  // (its cracks, as it's about to burst: a second shell of light over the weave, in the weave's own look so it's no
  // pipeline of its own, held at a hundredth till it cracks so it's drawn and readied with the room)
  const crackLook = nearGlow(new UnlitMaterial({
    map: veins(19, 16), color: new Color(CHAMBER.core).multiplyScalar(4), transparent: true, opacity: 0.01,
    blending: AdditiveBlending, depthWrite: false,
  }));
  const crackShell = new Mesh(shape, crackLook);
  crackShell.name = 'cracks';
  crackShell.scale.copy(monolith.scale).multiplyScalar(1.03);
  crackShell.rotation.copy(monolith.rotation);
  floating.add(crackShell);
  // --- its black hole: a black sphere and a disc of light spun round it, inside the stone while it's shut (drawn
  // there, out of sight, so its programs are the room's from the start) ---
  const hole = new Mesh(shapes.sphere(1, 64, 32), new UnlitMaterial({ color: 0x000000 }));
  hole.name = 'black hole';
  floating.add(hole);
  const disc = new Node();
  stone.add(disc);
  const whirl = new Node();
  whirl.name = 'black hole whirl';
  disc.add(whirl);
  // (its rim: a ring of light hugging the black, always turned to the eye, as light bent round it)
  const rim = new Node();
  rim.name = 'black hole rim';
  floating.add(rim);
  if (afloat) buildVortex(whirl, rim);
  // --- the rings of light orbiting it: a fading arc each, a bright bead at its head ---
  const ringLook = nearGlow(new UnlitMaterial({
    map: fadePicture(false), color: new Color(CHAMBER.core).multiplyScalar(2.2), transparent: true,
    blending: AdditiveBlending, depthWrite: false, side: DoubleSide,
  }));
  const bead = nearGlow(new UnlitMaterial({ color: new Color(CHAMBER.core).multiplyScalar(2.2) }));
  const rings = RINGS.map(([radius, tiltX, tiltZ, round]) => {
    const tilt = new Node();
    tilt.rotation.set(tiltX, 0, tiltZ);
    tilt.position.y = STONE.float;
    stone.add(tilt);
    const turn = new Node();
    tilt.add(turn);
    const span = TAU * 0.78;
    turn.add(new Mesh(arc(radius, 0.09, span, 64), ringLook));
    const head = new Mesh(shapes.sphere(0.06, 8, 6), bead);
    head.position.set(Math.sin(span) * radius, 0, Math.cos(span) * radius);
    turn.add(head);
    return { turn, round };
  });
  // --- shards of its rock floating round it, each on its own slow orbit; asleep, heaped on the altar round it ---
  const heapRng = mulberry(8161);
  const shards = Array.from({ length: SHARDS }, (_, k) => {
    const piece = new Mesh(floatingRock(900 + k), body);
    piece.name = `shard ${k}`;
    const s = 0.1 + rng() * 0.14;
    piece.scale.set(s, s * (1.6 + rng()), s * 0.9);
    stone.add(piece);
    // (where it lies asleep: round the stone's foot on the altar's top, a few on others, tipped over)
    const lie = (k / SHARDS) * TAU + heapRng() * 0.5, lieR = 0.85 + heapRng() * 0.3;
    const heap = new Vec3(Math.sin(lie) * lieR, PEDESTAL.high + s * 0.55 + (k % 4 === 3 ? s * 1.1 : 0), Math.cos(lie) * lieR);
    return {
      piece, size: piece.scale.clone(), r: 1.8 + rng() * 1.2, y: STONE.float - 1.0 + rng() * 2.6, at: rng() * TAU,
      speed: (0.08 + rng() * 0.1) * (k % 3 ? 1 : -1), spin: (rng() - 0.5) * 0.6, phase: rng() * TAU,
      heap, lying: new Vec3(1.4 + heapRng(), heapRng() * TAU, 0.3 + heapRng()),
    };
  });
  // (the shockwave as its shards take flight: a flat ring of light spreading over the altar, in the rings' own look so
  // it's no pipeline of its own, held at a hundredth till it's wanted so it's drawn and readied with the room)
  const shockLook = nearGlow(new UnlitMaterial({
    map: fadePicture(false), color: new Color(CHAMBER.core).multiplyScalar(2.2), transparent: true, opacity: 0.01,
    blending: AdditiveBlending, depthWrite: false, side: DoubleSide,
  }));
  const shock = new Mesh(arc(1, SHOCK.wide, TAU, 96), shockLook);
  shock.name = 'shockwave';
  shock.position.y = PEDESTAL.high + 0.05;
  shock.scale.setScalar(0.3);
  stone.add(shock);
  // (the ripple over the floor: a thin ring of the same light, laid on the flagstones, in the shockwave's look)
  const rippleLook = nearGlow(new UnlitMaterial({
    map: fadePicture(false), color: new Color(CHAMBER.core).multiplyScalar(2.2), transparent: true, opacity: 0.01,
    blending: AdditiveBlending, depthWrite: false, side: DoubleSide,
  }));
  const ripple = new Mesh(arc(1, RIPPLE.wide, TAU, 160, true), rippleLook);
  ripple.name = 'floor ripple';
  ripple.position.y = RIPPLE.over;
  ripple.scale.setScalar(RIPPLE.from);
  stone.add(ripple);
  if (!afloat) {
    floating.visible = false;
    for (const ring of rings) ring.turn.parent!.visible = false;
    for (const s of shards) s.piece.visible = false;
  }
  // --- the shaft of pale light falling onto it from the roof ---
  const shaftLook = nearGlow(new UnlitMaterial({
    map: fadePicture(true), color: new Color(0xb8dcff), transparent: true, opacity: SHAFT.opacity,
    blending: AdditiveBlending, depthWrite: false, side: DoubleSide,
  }));
  const shaft = new Mesh(shaftGeometry(), shaftLook);
  shaft.name = 'shaft';
  stone.add(shaft);
  keepApart(stone);
  return { stone, swirl, floating, monolith, shell, crackShell, hole, disc, whirl, rim, rings, shards, shock, ripple, shaft };
}
