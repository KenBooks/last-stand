// The cards lie over the existing tavern map. A single retained set of 25 prints, repainted only on a change.
import { LitMaterial, Mesh, Node, UnlitMaterial, Vec3 } from '../../../engine/api/index.ts';
import { box, cylinder, plane } from '../../../engine/api/shapes/index.ts';
import { canvasOf, ctx2d, textureFromCanvas } from '../../../core/textures';
import { lettered } from '../../../core/lettered';
import { stageCamera } from '../../../core/renderer';
import { parchmentSounds } from '../../../core/sounds/parchment';
import { handLike, poseHand } from '../../../entities/models/hands';
import { TABLES } from '../../../data/tavern';
import { SEALS, SIDE } from '../../../data/wordwatch';
import { G } from '../../../state';
import type { Card, View } from './rules';

const W = 0.79, H = 0.49, high = 1.34;
const pitch = W / SIDE, depth = H / SIDE;
const x = (i: number) => (i % SIDE - 2) * pitch, z = (i: number) => (Math.floor(i / SIDE) - 2) * depth;
const tones = { sun: '#b94b21', moon: '#186489', fog: '#716558', crow: '#331f3e' };
const sigils = { sun: '☀', moon: '☽', fog: '≋', crow: '✦' };

/** The hit grid and the camera use the very same field of view. */
export function grid() {
  const band = Math.max(56, innerHeight * 0.16);
  const w = Math.min(innerWidth * 0.95, (innerHeight - band * 2) * W / H);
  return { w, h: w * H / W };
}

function ink(c: CanvasRenderingContext2D, card: Card): void {
  const { seal, shown, word } = card;
  const color = seal ? tones[seal] : '#905529';
  const paper = c.createLinearGradient(0, 0, 44, 160);
  paper.addColorStop(0, shown ? color : '#ffedbe');
  paper.addColorStop(1, shown ? '#211619' : '#d7a869');
  c.fillStyle = paper;
  c.fillRect(0, 0, 256, 152);
  const line = shown ? '#ffd996' : color;
  c.strokeStyle = line;
  c.lineWidth = 3;
  c.strokeRect(6, 6, 244, 140);
  c.lineWidth = 1;
  c.strokeRect(11, 11, 234, 130);
  c.fillStyle = line;
  for (const dx of [14, 242]) for (const dy of [14, 138]) {
    c.save();
    c.translate(dx, dy);
    c.rotate(Math.PI / 4);
    c.fillRect(-6, -6, 12, 12);
    c.restore();
  }
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  if (seal) {
    c.fillStyle = color;
    c.fillRect(14, 14, 228, 39);
    c.fillStyle = '#fff2c8';
    c.font = 'bold 30px Georgia';
    c.fillText(sigils[seal] + '  ' + SEALS[seal].toUpperCase(), 128, 35);
  } else {
    c.font = '24px Georgia';
    c.fillText('─  ◆  ─', 128, 33);
  }
  c.fillStyle = shown ? '#fff2cb' : '#291606';
  c.font = 'bold 49px Georgia';
  c.lineWidth = 1.65;
  c.strokeStyle = c.fillStyle;
  c.strokeText(word.toUpperCase(), 128, 86, 220);
  c.fillText(word.toUpperCase(), 128, 86, 220);
  c.fillStyle = line;
  c.fillRect(75, 124, 106, 2);
  c.fillRect(122, 121, 12, 8);
}

function makeCard(i: number) {
  const c = canvasOf(256, 152), texture = textureFromCanvas(c);
  const paper = new Mesh(plane(pitch * 0.952, depth * 0.923), lettered(new UnlitMaterial({ map: texture })));
  paper.rotation.x = -Math.PI / 2;
  paper.position.set(x(i), 0, z(i));
  let previous = '';
  return { paper, write(card: Card) {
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
  const binding = new Mesh(box(W + 0.024, 0.009, H + 0.024), new LitMaterial({ color: 0x99632e }));
  binding.position.y = -0.007;
  const felt = new Mesh(box(W + 0.012, 0.004, H + 0.012), new LitMaterial({ color: 0x102c28 }));
  felt.position.y = -0.003;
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
  poseHand(hand, 0.28, 0.19, 0.65);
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
let current: View | undefined, began = 0, tapping = -1, over = -1;
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export function hoverCard(i: number): void { over = i; }
export function showCards(v?: View): void {
  if (!v) {
    current = undefined;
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
  if (fresh) parchmentSounds.taken();
  else if (v.last >= 0) parchmentSounds.pickup();
  board.cards.forEach((c, i) => c.write(i === tapping ? current!.cards[i] : v.cards[i]));
  current = v;
  if (reach) reach.root.visible = false;
}

export function focusTable(): void {
  const room = G.arena.rooms.tavern.group, table = TABLES.partyTable;
  const look = room.localToWorld(new Vec3(table.x, table.top + 0.019, table.z));
  const pos = room.localToWorld(new Vec3(table.x, table.top + 0.019 + high, table.z + (current ? 0.001 : 0.58)));
  const fov = 360 / Math.PI * Math.atan((current ? W : 1.38) * innerHeight / grid().w / (2 * high));
  stageCamera({ pos, look, fov, ease: still() ? 0 : 0.65, straight: true }, still());
}

export function animateCards(): void {
  if (!board || !current) return;
  const t = Math.min(1, (performance.now() - began) / 820);
  if (tapping >= 0 && reach) {
    const slide = Math.sin(Math.PI * t) ** 2;
    reach.root.visible = t < 1;
    reach.root.position.set(x(tapping) + 0.026 + (1 - slide) * 0.13, 0.056 + 0.09 * (1 - slide),
      z(tapping) + 0.148 + (1 - slide) * 0.69);
  }
  for (const [i, c] of board.cards.entries()) {
    const hit = i === tapping;
    if (hit && t >= 0.5) c.write(current.cards[i]);
    const bend = hit && t > 0.5 ? Math.sin((t - 0.5) * 2 * Math.PI) : 0;
    c.paper.position.y = bend * 0.027 + (i === over && !hit && !current.cards[i].shown ? 0.012 : 0);
    c.paper.rotation.x = -Math.PI / 2 + bend * 0.4;
  }
  if (t >= 1) tapping = -1;
}
