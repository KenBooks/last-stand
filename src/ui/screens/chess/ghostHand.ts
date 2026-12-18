// All Wisp seats and practice levels share one hand. Reach from the mover's
// side, close on the crown, track it throughout the carry and open as the
// wrist fades. Villagers use the same search worker but their own hands.
import { Attribute, FrontSide, Geometry, Mesh, Node, Vec3, type UnlitMaterial } from '../../../engine/api/index.ts';
import * as shapes from '../../../engine/api/shapes/index.ts';
import { additive } from '../../../core/materials';
import { haloMap } from '../../../fx/effects';
import { sideOf } from '../../../world/chessTable';
import { chessMatch, ghostPlays, ghostSide, type Match } from '../../../net/chessMatch';
import { toFen, type Kind, type Move, type Piece } from '../../../chess/rules';
import { FINGERS, handShape, type HandShape } from '../../../chess/handShape';
import { G } from '../../../state';

const HAND = {
  think: .6, thinkMore: .7, color: 0xc8eeff, light: 2.15, glow: .7, glowSize: .034,
  fill: .67, rim: 2, rimPow: 1.6, bloom: .14, bloomLight: .08,
} as const;

/** what the hand is doing: nothing (out of sight), coming up over the piece, carrying it, going */
type Doing = 'idle' | 'coming' | 'carrying' | 'going';

let doing: Doing = 'idle';
// A shared hand can be used by all four seats because their moves are serial.
// Keep the moving army, even after the rules have advanced to the next turn.
let cross: { seat: number; angle: number } | undefined;
const wispLight = [0xffb8a1, 0x93cfff, 0x92edcf, 0xddd8ff];
const approach = .41, retreat = .42;
/** the game and its move count the Ghost was asked for, and its answer when it came */
let asked: { id: string; n: number } | null = null;
let answer: Move | null = null;
/** time in this state (s), since the move was asked for and the wait then before it comes, how seen it is (0 to 1)
 *  and was as it began to go */
let since = 0, thought = 0, wait = 0, seen = 0, seenAsGone = 0;
/** the piece it carries and where it stands now (world) */
let piece: Node | null = null;
const at = new Vec3();
let worker: Worker | null = null;
/** The hand: `tilt` holds it dipped toward the piece (`root` turned toward it); its mesh, each vertex as made (where
 *  and its slope), its share of the light (the wrist's fading to its end), the finger it's on and how much it bends with
 *  it, the light under the piece and the bloom round the hand. */
let hand: { root: Node; tilt: Node; mat: UnlitMaterial; mesh: Mesh; base: Float32Array; baseNormal: Float32Array;
  share: Float32Array; finger: Int8Array; bend: Float32Array; web: Uint32Array; pinch: number; narrow: boolean;
  glow: Mesh; glowMat: ReturnType<typeof additive>; bloom: Mesh; bloomMat: ReturnType<typeof additive> } | null = null;
const ease = (t: number): number => t * t * (3 - 2 * t);

// Generate the surface during seating, never on the first visible frame.
// Only one worker and one mesh are needed even across consecutive games.
let building = false;
export function prepareWisp(): void {
  if (hand || building) return;
  building = true;
  try {
    const builder = new Worker(new URL('./handShape.worker.ts', import.meta.url), { type: 'module' });
    builder.onmessage = (event: MessageEvent<HandShape>) => {
      builder.terminate();
      hand = makeHand(event.data);
    };
    builder.onerror = () => {
      builder.terminate();
      hand = makeHand(handShape());
    };
  } catch {
    hand = makeHand(handShape());
  }
}

// Grip the ball, mane or crown below its highest point, in unscaled model space.
const GRIP_HEIGHT: Record<Kind, number> = { p: .037, n: .048, b: .055, r: .042, q: .066, k: .072 };

/** the wrist's light fading to nothing back from the palm (m, as made) */
const WRIST = { full: 0.018, gone: -0.031 } as const;

/** The hand made (once): the one smooth shape, lit by its own vertices; the light under the piece and the bloom round
 *  the hand (the halo's map). */
function makeHand(shape: HandShape): NonNullable<typeof hand> {
  const mat = additive(HAND.color, HAND.light, 0);
  mat.vertexColors = true;
  // (each face lit once: both sides, the far side's outline lit through the near one, read as a blob)
  mat.side = FrontSide;
  const root = new Node(), tilt = new Node();
  root.name = 'ghost hand';
  root.add(tilt);
  // Roll the wrist back so the index and thumb meet opposite sides.
  tilt.rotation.x = -.16;
  const g = new Geometry(), pos = new Attribute(shape.positions.slice(), 3), n = pos.count;
  g.setAttribute('position', pos);
  g.setAttribute('normal', new Attribute(shape.normals.slice(), 3));
  g.setIndex(shape.index);
  const share = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = Math.max(0, Math.min(1, (pos.getZ(i) - WRIST.gone) / (WRIST.full - WRIST.gone)));
    share[i] = t ** 1.6;
  }
  g.setAttribute('color', new Attribute(new Float32Array(n * 3), 3));
  const mesh = new Mesh(g, mat);
  mesh.castShadow = false;
  mesh.frustumCulled = false;
  tilt.add(mesh);
  // (the bloom: the halo's map facing the eye round the palm, the soft light the hand stands in)
  const bloomMat = additive(HAND.color, HAND.bloomLight, 0);
  bloomMat.map = haloMap();
  const bloom = new Mesh(shapes.plane(2, 2), bloomMat);
  bloom.name = 'ghost bloom';
  bloom.scale.setScalar(HAND.bloom / 2);
  bloom.frustumCulled = false;
  const glowMat = additive(HAND.color, HAND.glow, 0);
  glowMat.map = haloMap();
  const glow = new Mesh(shapes.plane(2, 2).rotateX(-Math.PI / 2), glowMat);
  glow.name = 'ghost glow';
  glow.scale.setScalar(HAND.glowSize);
  return { root, tilt, mat, mesh, base: shape.positions, baseNormal: shape.normals, share, finger: shape.finger,
    bend: shape.bend, web: shape.web, pinch: -1, narrow: false, glow, glowMat, bloom, bloomMat };
}

// On the carry the pose is fixed. Only the transform and rim light change.
function curlFingers(h: NonNullable<typeof hand>, narrow: boolean, pinch: number): void {
  if (pinch === h.pinch && narrow === h.narrow) return;
  h.pinch = pinch;
  h.narrow = narrow;
  const curls = [narrow ? .49 : .41, .53, .6, .67, .06];
  const g = h.mesh.geometry, pos = g.attributes.position, nor = g.attributes.normal;
  const p = pos.array as Float32Array, q = nor.array as Float32Array, b = h.base, bn = h.baseNormal;
  for (let i = 0; i < h.finger.length; i++) {
    const f = h.finger[i], k = i * 3;
    const a = f < 0 ? 0 : (.04 + pinch * curls[f]) * h.bend[i];
    if (a === 0) {
      p[k] = b[k]; p[k + 1] = b[k + 1]; p[k + 2] = b[k + 2];
      q[k] = bn[k]; q[k + 1] = bn[k + 1]; q[k + 2] = bn[k + 2];
      continue;
    }
    // (turned about the knuckle's crosswise line, down)
    const at = FINGERS[f].at, c = Math.cos(a), s = Math.sin(a);
    const y = b[k + 1] - at[1];
    let z = b[k + 2] - at[2], nz = bn[k + 2];
    p[k] = b[k];
    q[k] = bn[k];
    if (f === 4 && pinch) {
      // Pivot about the thumb base before curling. Swing its resting
      // splay toward the index and carry the outline normals with it.
      const turn = (FINGERS[4].yaw - .08) * pinch * h.bend[i];
      const u = Math.cos(turn), v = Math.sin(turn), x = b[k] - at[0];
      p[k] = at[0] + x * u - z * v;
      z = x * v + z * u;
      q[k] = bn[k] * u - nz * v;
      nz = bn[k] * v + nz * u;
    }
    p[k + 1] = at[1] + y * c - z * s;
    p[k + 2] = at[2] + y * s + z * c;
    q[k + 1] = bn[k + 1] * c - nz * s;
    q[k + 2] = bn[k + 1] * s + nz * c;
  }
  // Share a quarter of the neighbouring finger's displacement, leaving
  // the resting shape intact. This stops a fold at the edge of the web.
  for (let i = 0; i < h.web.length; i += 2) {
    for (let axis = 0; axis < 3; axis++) {
      const u = h.web[i] + axis, v = h.web[i+1] + axis;
      const delta = ((p[u] - b[u]) - (p[v] - b[v])) * .25;
      p[u] -= delta;
      p[v] += delta;
    }
  }
  pos.needsUpdate = true;
  nor.needsUpdate = true;
}

const eye = new Vec3(), toEye = new Vec3(), vert = new Vec3(), norm = new Vec3(), tipsAt = new Vec3();

/** Each vertex lit by how edge-on it is to the eye now: the outline bright, a face turned to it faint. */
function lightByEye(h: NonNullable<typeof hand>): void {
  h.root.updateWorldMatrix(true, true);
  G.camera.updateWorldMatrix(true, false);
  const mesh = h.mesh, share = h.share;
  mesh.worldToLocal(G.camera.getWorldPosition(eye));
  const g = mesh.geometry, pos = g.attributes.position, nor = g.attributes.normal, col = g.attributes.color;
  const c = col.array as Float32Array;
  for (let i = 0; i < pos.count; i++) {
    vert.set(pos.getX(i), pos.getY(i), pos.getZ(i));
    norm.set(nor.getX(i), nor.getY(i), nor.getZ(i));
    const facing = Math.abs(norm.dot(toEye.subVectors(eye, vert).normalize()));
    const light = share[i] * (HAND.fill + HAND.rim * (1 - facing) ** HAND.rimPow);
    c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = light;
  }
  col.needsUpdate = true;
}

/** The Ghost's move asked for in game `m` as it stands. */
function ask(m: Match): void {
  asked = { id: m.id, n: m.game.moves.length };
  answer = null;
  worker ??= new Worker(new URL('./ghost.worker.ts', import.meta.url), { type: 'module', name: 'chess-ghost' });
  worker.onmessage = (e: MessageEvent<{ id: string; n: number; move: Move | null }>) => {
    if (asked && e.data.id === asked.id && e.data.n === asked.n) answer = e.data.move;
  };
  worker.postMessage({ id: m.id, n: asked.n, fen: toFen(m.game.pos), level: m.ghost });
}

/** Whether it's the Ghost's move in `m`, nothing else under way (`busy`: the board's pieces still going). */
const ghostToMove = (m: Match | null, busy: boolean): m is Match =>
  !!m && m.phase === 'playing' && !m.game.ending && m.game.turn === ghostSide(m) && !busy;

/** The Ghost's play stepped on by `dt` (s): `busy` while the pieces are still moving (a move, or put back). */
export function stepGhost(dt: number, busy: boolean): void {
  const m = chessMatch();
  since += dt;
  thought += dt;
  // (its game gone or over, or the move it was asked for no longer the one to make: what it asked is let go, and the
  // hand, if it was coming, goes)
  const stale = !m || m.id !== asked?.id || m.game.moves.length !== asked.n || m.phase !== 'playing' || !!m.game.ending;
  if (asked && stale && doing !== 'carrying') {
    asked = null;
    answer = null;
    if (doing === 'coming') go();
  }
  // (asked as its turn comes, the last hand still going meanwhile; it comes once that one's gone)
  if (!asked && doing !== 'coming' && doing !== 'carrying' && ghostToMove(m, busy)) {
    ask(m);
    thought = 0;
    wait = HAND.think + Math.random() * HAND.thinkMore;
  }
  if (doing === 'idle' && asked && answer && thought >= wait && !busy) {
    const move = answer;
    asked = null;
    answer = null;
    ghostPlays(move.from, move.to, move.promo);
  }
  if (doing === 'coming') {
    seen = ease(Math.min(1, since / approach));
    if (!piece?.userData.moving) go();
    else if (since >= approach) {
      doing = 'carrying';
      since = 0;
    }
  }
  if (doing === 'carrying' && since > 0.1 && !piece?.userData.moving) {
    asked = null;
    answer = null;
    go();
  }
  if (doing === 'going') {
    seen = seenAsGone * (1 - ease(Math.min(1, since / retreat)));
    if (since >= retreat) { doing = 'idle'; seen = 0; cross = undefined; }
  }
  show(m);
}

/** A Wisp starts on its own side, independently of the local player's camera. */
export function fourGrasp(target: Node, seat: number, white: number): boolean {
  if (piece !== target || !cross) {
    ghostGone();
    cross = { seat, angle: white + seat * Math.PI / 2 };
  }
  return ghostGrasp(target);
}

/** The board asks again for each piece, including a victim and a castling rook. */
export function ghostGrasp(target: Node): boolean {
  if (!hand) { prepareWisp(); return false; }
  if (doing === 'idle') {
    piece = target;
    doing = 'coming';
    since = 0;
  }
  return piece === target && doing === 'carrying';
}

/** The hand set going from where it is. */
function go(): void {
  if (doing === 'going' || doing === 'idle') return;
  doing = 'going';
  seenAsGone = seen;
  since = 0;
}

/** The hand placed and lit as it's seen now, out of the scene unseen. */
function show(m: Match | null): void {
  if (seen <= 0.001 || !piece) {
    if (hand?.root.parent) { hand.root.removeFromParent(); hand.glow.removeFromParent(); hand.bloom.removeFromParent(); }
    return;
  }
  if (!hand) return;
  if (!hand.root.parent) G.scene.add(hand.root, hand.glow, hand.bloom);
  if (doing !== 'going') {
    piece.updateWorldMatrix(true, false);
    piece.localToWorld(at.set(0, 0, 0));
  }
  const side = cross ? { x: Math.cos(cross.angle), z: Math.sin(cross.angle) } : sideOf(ghostSide(m) ?? 'b');
  const tone = cross ? wispLight[cross.seat] : HAND.color;
  hand.mat.color.set(tone).multiplyScalar(cross ? HAND.light : 1.75);
  hand.glowMat.color.set(tone).multiplyScalar(HAND.glow);
  hand.bloomMat.color.set(tone).multiplyScalar(HAND.bloomLight);
  hand.tilt.scale.setScalar(.7 * piece.scale.x);
  const kind = (piece.userData.piece as Piece).k;
  const grip = GRIP_HEIGHT[kind] * piece.scale.y;
  const open = 1 - seen, pinch = ease(Math.max(0, 1 - open * 2.5));
  const narrow = kind === 'p' || kind === 'b';
  hand.root.rotation.set(0, Math.atan2(-side.x, -side.z), Math.sin(performance.now() * .0011) * .05);
  hand.root.position.set(0, 0, 0);
  hand.root.updateWorldMatrix(true, true);
  hand.tilt.localToWorld(tipsAt.set(.035, -.061, narrow ? .0905 : .094));
  hand.root.position.set(at.x + side.x * .065 * open - tipsAt.x,
    at.y + grip + .051 * open - tipsAt.y, at.z + side.z * .065 * open - tipsAt.z);
  curlFingers(hand, narrow, pinch);
  hand.mat.opacity = seen;
  lightByEye(hand);
  // (the bloom round the middle of the hand, turned to the eye)
  hand.tilt.localToWorld(hand.bloom.position.set(0, 0, 0.04));
  hand.bloom.quaternion.copy(G.camera.quaternion);
  hand.bloomMat.opacity = seen;
  hand.glow.position.set(at.x, at.y + 0.003, at.z);
  hand.glowMat.opacity = doing === 'going' ? seen * 0.5 : seen;
}


/** The hand put away at once (the panel's game closed, the room gone). */
export function ghostGone(): void {
  cross = undefined;
  piece = null;
  doing = 'idle';
  seen = 0;
  asked = null;
  answer = null;
  show(null);
}
