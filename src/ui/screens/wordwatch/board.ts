// The cloth sits directly on the bare oak table. A single retained set of 25 prints, repainted only on a change.
import { LitMaterial, Mesh, Node, UnlitMaterial, Vec3 } from '../../../engine/api/index.ts';
import { box, cylinder, plane } from '../../../engine/api/shapes/index.ts';
import { canvasOf, ctx2d, textureFromCanvas } from '../../../core/textures';
import { lettered } from '../../../core/lettered';
import { stageCamera } from '../../../core/renderer';
import { watchSounds } from '../../../core/sounds/wordwatch';
import { handLike, poseHand } from '../../../entities/models/hands';
import { TABLES } from '../../../data/tavern';
import { SEALS, SIDE } from '../../../data/wordwatch';
import { G } from '../../../state';
import type { Card, View } from './rules';

const W = 0.91, H = 0.54, high = 1.34;
const pitch = W / SIDE, depth = H / SIDE;
const x = (i: number) => (i % SIDE - 2) * pitch, z = (i: number) => (Math.floor(i / SIDE) - 2) * depth;
const tones = { sun: '#a53c13', moon: '#0c527e', fog: '#484039', crow: '#50205e' };

// A served mug may be set down by any player. Keep the playing surface clear
// without touching Bertram's shared ledger or hiding the mug while held.
const stowed = new Set<Node>();
export function clearTable(active: boolean): void {
  if (!active) {
    for (const mesh of stowed) mesh.visible = true;
    stowed.clear();
    return;
  }
  const keep = G.arena.rooms.tavern.tavern?.();
  if (!keep) return;
  const t = TABLES.partyTable;
  for (const m of keep.mugs.mugs) {
    const mesh = keep.mugMesh(m.id), p = m.place;
    if (p.at === 'table' && Math.hypot(p.x - t.x, p.z - t.z) < 0.8) {
      if (mesh.visible) stowed.add(mesh);
      mesh.visible = false;
    } else if (stowed.delete(mesh)) mesh.visible = true;
  }
}

/** Room to breathe on the long edges of a phone, and on either side of a wide monitor. */
export function grid() {
  const band = Math.max(61, innerHeight * 0.176);
  const w = Math.min(innerWidth * 0.953, (innerHeight - band * 2) * W / H);
  return { w, h: w * H / W };
}

// Draw a heraldic device instead of relying on glyphs absent on some phones.
export function device(c: CanvasRenderingContext2D, seal: Card['seal']): void {
  c.save();
  c.translate(160, 40);
  c.beginPath();
  const star = (n: number, outer: number, inner: number) => {
    for (let i = 0; i < n * 2; i++) {
      const a = i * Math.PI / n, r = i % 2 ? inner : outer;
      c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    c.closePath();
  };
  if (seal === 'moon') {
    c.arc(0, 0, 21, -1.2, 1.2, true);
    c.bezierCurveTo(-13, 9, -13, -9, 8, -20);
  } else if (seal === 'crow') {
    for (const [x, y] of [[-30,-16],[-8,-8],[1,-15],[13,-11],[30,-17],[14,4],[1,18],[-14,4]]) c.lineTo(x, y);
  } else if (seal === 'fog') {
    for (const y of [-10, 0, 10]) c.roundRect(y ? -16 : -23, y, y ? 32 : 46, 5, 3);
  } else star(seal ? 12 : 4, seal ? 23 : 14, seal ? 14 : 5);
  c.fill();
  c.restore();
}

function ink(c: CanvasRenderingContext2D, card: Card) {
  const { word, shown, seal } = card;
  const color = seal ? tones[seal] : '#936433';
  const paper = c.createRadialGradient(150, 80, 28, 168, 90, 195);
  paper.addColorStop(0, shown ? color : '#fff2d0');
  paper.addColorStop(0.73, shown ? color : '#f4daa2');
  paper.addColorStop(1, shown ? '#201722' : '#af7946');
  c.fillStyle = paper;
  c.fillRect(0, 0, 320, 190);
  // Fixed grain, so a reveal cannot reshuffle the surface or encode a hidden mark.
  c.fillStyle = 'rgba(80,40,8,.085)';
  for (let i = 1; i < 2000; i++) c.fillRect((i * 1171) % 319, (i * i * 53) % 189, 2, 1);
  const line = shown ? '#ffe2a3' : color;
  c.strokeStyle = line;
  c.lineWidth = 3;
  c.strokeRect(7, 7, 306, 176);
  c.lineWidth = 1.4;
  c.strokeRect(13, 13, 294, 164);
  for (const x of [0, 320]) for (const y of [0, 190]) {
    c.save();
    c.translate(x, y);
    c.scale(x ? -1 : 1, y ? -1 : 1);
    c.beginPath();
    c.moveTo(12, 51); c.quadraticCurveTo(21, 20, 51, 12);
    c.lineTo(12, 12); c.fillStyle = line; c.fill();
    c.moveTo(19, 49); c.quadraticCurveTo(26, 25, 49, 19); c.stroke();
    c.restore();
  }
  c.fillStyle = line;
  for (const y of [40, 152]) {
    c.fillRect(50, y, 77, 2);
    c.fillRect(193, y, 77, 2);
  }
  device(c, seal);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  if (seal) {
    c.fillStyle = shown ? '#21171c' : color;
    c.beginPath(); c.roundRect(88, 132, 144, 41, 9); c.fill();
    c.fillStyle = '#fff0ca';
    c.font = 'bold 31px Arial';
    c.fillText(SEALS[seal].toUpperCase(), 160, 154);
  } else {
    c.beginPath(); c.moveTo(143, 153); c.lineTo(160, 146); c.lineTo(177, 153); c.lineTo(160, 160); c.fill();
  }
  c.fillStyle = shown ? '#fff9de' : '#2b1a13';
  c.font = 'bold 58px Georgia';
  c.strokeStyle = c.fillStyle;
  c.lineWidth = 1.9;
  c.lineJoin = 'round';
  c.strokeText(word.toUpperCase(), 160, 97, 276);
  c.fillText(word.toUpperCase(), 160, 97, 276);
}

function makeCard(i: number) {
  const c = canvasOf(320, 190), texture = textureFromCanvas(c);
  const paper = new Mesh(plane(pitch * 0.936, depth * 0.905), lettered(new UnlitMaterial({ map: texture })));
  paper.rotation.x = -Math.PI / 2;
  const body = new Node();
  const edge = new Mesh(box(pitch * 0.94, 0.003, depth * 0.91), new LitMaterial({ color: 0x734322 }));
  edge.position.y = -0.0016;
  body.add(edge, paper);
  body.position.set(x(i), 0, z(i));
  let previous = '';
  return { paper: body, write(card: Card) {
    const key = card.word + card.shown + card.seal;
    if (previous === key) return;
    ink(ctx2d(c), card);
    texture.needsUpdate = true;
    previous = key;
  } };
}

function makeBoard() {
  const group = new Node();
  const cards = Array.from({ length: SIDE ** 2 }, (_, i) => makeCard(i));
  const binding = new Mesh(box(W + 0.056, 0.009, H + 0.056), new LitMaterial({ color: 0xb38344 }));
  binding.position.y = -0.007;
  const felt = new Mesh(box(W + 0.042, 0.004, H + 0.042), new LitMaterial({ color: 0x123b37 }));
  felt.position.y = -0.003;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const stud = new Mesh(cylinder(0.009, 0.012, 0.005, 8), new LitMaterial({ color: 0xf5b654 }));
    stud.position.set(sx * (W / 2 + 0.009), 0.001, sz * (H / 2 + 0.009));
    group.add(stud);
  }
  group.add(binding, felt, ...cards.map(c => c.paper));
  const t = TABLES.partyTable;
  group.position.set(t.x, t.top + 0.019, t.z);
  return { group, cards };
}

/** Point with the hero's own jointed hand. The fingertip leads the wrist down and back off the near edge. */
function makeReach() {
  const root = new Node(), wrist = new Node();
  const hero = G.player.model.hands?.R;
  if (!hero) return;
  const hand = handLike(hero, wrist);
  poseHand(hand, 0.39, 0.15, 0.72);
  // Relax the middle finger beside the ring finger. Only the index touches the card.
  hand.f[1].j.forEach((joint, i) => { joint.rotation.x = [0.59, 1.07, 0.76][i]; });
  root.rotation.y = Math.PI;
  wrist.rotation.x = -Math.PI / 2 + 0.16;
  wrist.scale.setScalar(0.8 / hand.vis.scale.x);
  const sleeve = new Mesh(cylinder(0.054, 0.032, 0.67, 20), new LitMaterial({ color: 0x382627 }));
  sleeve.rotation.x = -Math.PI / 2;
  sleeve.position.set(0, 0.018, -0.332);
  const cuff = new Mesh(cylinder(0.036, 0.035, 0.014, 20), new LitMaterial({ color: 0xb78c48 }));
  cuff.rotation.x = -Math.PI / 2;
  cuff.position.set(0, 0.002, -0.012);
  root.add(wrist, sleeve, cuff);
  return { root, hero };
}

let board: ReturnType<typeof makeBoard> | undefined, reach: ReturnType<typeof makeReach>;
let landed = 0, struck = false;
let dealtAt = -Infinity, orbit = false, yaw = 0, tilt = 0.78, distance = 2.7;
export const looking = () => orbit;
export const dealing = () => !still() && performance.now() - dealtAt < 2360;
export type Perspective = 'board' | 'angle' | 'room';
export function setLook(view: Perspective): void {
  orbit = view !== 'board';
  yaw = 0;
  tilt = view === 'angle' ? 1.03 : 0.75;
  distance = view === 'angle' ? 1.43 : 2.7;
  focusTable();
}

export function turnView(dx: number, dy: number, wheel = 0): void {
  yaw -= dx * 0.008;
  tilt = Math.max(0.24, Math.min(1.52, tilt + dy * 0.006));
  distance = Math.max(1.1, Math.min(3.2, distance + wheel * 0.002));
  focusTable(true);
}
let current: View | undefined, began = 0, tapping = -1, over = -1;
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export function hoverCard(i: number): void { over = i; }
export function showCards(v?: View): void {
  if (!v) {
    current = undefined;
    dealtAt = -Infinity;
    tapping = over = -1;
    board?.group.removeFromParent();
    return;
  }
  board ??= makeBoard();
  if (reach?.hero !== G.player.model.hands?.R) {
    reach?.root.removeFromParent();
    reach = makeReach();
    if (reach) board.group.add(reach.root);
  }
  const room = G.arena.rooms.tavern.group;
  if (!board.group.parent) room.add(board.group);
  const fresh = v.round !== current?.round;
  began = performance.now();
  tapping = still() || fresh ? -1 : v.last;
  if (fresh) {
    dealtAt = still() ? -Infinity : began;
    landed = still() ? SIDE ** 2 : 0;
    watchSounds.shuffle();
  }
  else if (v.last >= 0) {
    watchSounds.turn();
    struck = false;
  } else if (v.clue && v.calls !== current?.calls) watchSounds.clue();
  board.cards.forEach((c, i) => c.write(i === tapping ? current!.cards[i] : v.cards[i]));
  current = v;
  if (reach) reach.root.visible = false;
  animateCards();
}

export function focusTable(cut = false): void {
  const room = G.arena.rooms.tavern.group, table = TABLES.partyTable;
  const look = room.localToWorld(new Vec3(table.x, table.top + 0.019, table.z));
  if (orbit) {
    const r = distance * Math.cos(tilt);
    const pos = room.localToWorld(new Vec3(table.x + r * Math.sin(yaw), table.top + distance * Math.sin(tilt),
      table.z + r * Math.cos(yaw)));
    stageCamera({ pos, look, fov: Math.min(97, Math.max(53, 52 / G.camera.aspect)), ease: 0.48, straight: true }, cut || still());
    return;
  }
  const pos = room.localToWorld(new Vec3(table.x, table.top + 0.019 + high, table.z + (current ? 0.001 : 0.58)));
  const fov = 360 / Math.PI * Math.atan((current ? W : 1.38) * innerHeight / grid().w / (2 * high));
  stageCamera({ pos, look, fov, ease: still() ? 0 : 0.65, straight: true }, still());
}

export function animateCards(): void {
  if (!board || !current) return;
  const now = performance.now();
  const t = Math.min(1, (now - began) / 820);
  const elapsed = now - dealtAt;
  const count = Math.min(SIDE ** 2, Math.floor((elapsed - 680) / 70) + 1);
  if (count > landed) {
    landed = count;
    watchSounds.deal();
  }
  if (!struck && current.last >= 0 && (still() || t >= 0.5)) {
    const card = current.cards[current.last];
    if (card.shown && card.seal) watchSounds[card.seal]();
    if (current.result) watchSounds.finish();
    struck = true;
  }
  if (tapping >= 0 && reach) {
    const slide = Math.sin(Math.PI * t) ** 2;
    reach.root.visible = t < 1 && !orbit;
    reach.root.position.set(x(tapping) + 0.026 + (1 - slide) * 0.13, 0.056 + 0.09 * (1 - slide),
      z(tapping) + 0.148 + (1 - slide) * 0.69);
  }
  for (const [i, c] of board.cards.entries()) {
    const hit = i === tapping;
    if (hit && t >= 0.5) c.write(current.cards[i]);
    const bend = hit && t > 0.5 ? Math.sin((t - 0.5) * 2 * Math.PI) : 0;
    // Deal from one visible stack. Lift the top card, arc across the felt and ease onto the pile.
    const u = Math.min(1, Math.max(0, (elapsed - 230 - i * 70) / 450));
    const k = u * u * (3 - 2 * u), lift = Math.sin(Math.PI * u);
    const raised = i === over && !hit && !current.cards[i].shown ? 0.012 : 0;
    c.paper.position.set(0.31 * (1 - k) + x(i) * k, 0.004 + (24 - i) * 0.0033 * (1 - k)
      + lift * 0.105 + bend * 0.04 + raised, 0.169 * (1 - k) + z(i) * k);
    c.paper.rotation.set(-0.22 * lift + bend * 0.53, (1 - k) * 0.24 + Math.sin(i) * lift * 0.25, 0.09 * lift);
  }
  if (t >= 1) tapping = -1;
}
