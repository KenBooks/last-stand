// Hollis's hollow ledger. Its false cover uncovers a second, iron door, with a lifting cradle below.
// Built in the reading desk's frame (+z towards the visitor), only shown during the hand-over.
import { Material, Mesh, Node, Vec3 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import type { Scholar } from '../entities/models/scholar';
import { fineMats } from './decorKit';
import { joinParts } from './stool';

export function ease(t: number, from: number, duration: number): number {
  const k = Math.max(0, Math.min(1, (t - from) / duration));
  return k * k * (3 - 2 * k);
}

const BOOK = { y: 0.76, z: 0.55 };
const REST = 0.072, RAISED = 0.244;

/** Each moving piece is a separate group, with its trim joined by metal. */
function ledger(desk: Node) {
  const f = fineMats();
  const root = new Node(), base = new Node(), cover = new Node(), door = new Node(), wheel = new Node(), post = new Node();
  root.name = 'Hollis vault';
  root.position.set(0, BOOK.y, BOOK.z);
  root.visible = false;
  desk.add(root);
  function block(node: Node, mat: Material, x: number, y: number, z: number, w: number, h: number, d: number) {
    const mesh = new Mesh(shapes.box(w, h, d), mat);
    mesh.position.set(x, y, z);
    node.add(mesh);
    return mesh;
  }
  function round(node: Node, mat: Material, y: number, radius: number, height: number) {
    const mesh = new Mesh(shapes.cylinder(radius, radius, height, 40), mat);
    mesh.position.y = y;
    node.add(mesh);
    return mesh;
  }
  block(base, f.velvetGreen, 0, 0.006, 0, 0.264, 0.012, 0.302);
  block(base, f.velvetRed, 0, 0.017, 0, 0.24, 0.012, 0.28);
  for (const side of [-1, 1]) {
    block(base, f.parchment, side * 0.115, 0.069, 0, 0.02, 0.114, 0.284);
    block(base, f.parchment, 0, 0.069, side * 0.131, 0.213, 0.114, 0.022);
    block(base, f.brass, side * 0.108, 0.073, 0, 0.009, 0.109, 0.27);
    block(base, f.brass, 0, 0.073, side * 0.119, 0.21, 0.109, 0.007);
    for (let i = 1; i <= 6; i++) {
      block(base, f.bronze, 0, 0.012 + 0.016 * i, side * 0.142, 0.247, 0.0012, 0.001);
    }
  }
  block(base, f.velvetGreen, -0.128, 0.069, 0, 0.009, 0.12, 0.3);
  // Gold tooling on forest green leather. The binding opens to the scholar's right.
  cover.position.set(-0.132, 0.13, 0);
  block(cover, f.velvetGreen, 0.132, 0.006, 0, 0.264, 0.012, 0.302);
  for (const side of [-1, 1]) {
    for (const inset of [0.009, 0.016]) {
      block(cover, f.gold, 0.132, 0.012, side * (0.151 - inset), 0.264 - 2 * inset, 0.002, 0.002);
      block(cover, f.gold, 0.132 + side * (0.132 - inset), 0.012, 0, 0.002, 0.002, 0.302 - 2 * inset);
    }
    for (const end of [-1, 1])
      block(cover, f.brass, 0.132 + side * 0.112, 0.013, end * 0.131, 0.021, 0.004, 0.021).rotation.y = Math.PI / 4;
  }
  for (let i = 0; i < 4; i++)
    block(cover, f.gold, 0.132, 0.013 + i * 0.0004, 0, 0.008, 0.003, i % 2 ? 0.1 : 0.154).rotation.y = i * Math.PI / 4;
  round(cover, f.ruby, 0.017, 0.012, 0.006).position.x = 0.132;
  // A recessed lock. Its four spokes and the dial turn together, then the iron leaf folds away.
  door.name = 'vault door';
  door.position.set(0, 0.108, 0.117);
  block(door, f.iron, 0, -0.004, -0.117, 0.205, 0.009, 0.23);
  for (const side of [-1, 1]) {
    block(door, f.brass, side * 0.095, 0.001, -0.117, 0.005, 0.003, 0.216);
    block(door, f.brass, 0, 0.001, -0.117 + side * 0.106, 0.19, 0.003, 0.005);
    for (const end of [-1, 1]) round(door, f.gold, 0, 0.006, 0.008).position.set(
      side * 0.081, 0.003, -0.117 + end * 0.092);
  }
  round(door, f.bronze, 0.002, 0.078, 0.003).position.z = -0.117;
  round(door, f.ebony, 0.004, 0.071, 0.002).position.z = -0.117;
  for (let i = 0; i < 32; i++) {
    const a = i * Math.PI / 16;
    block(door, f.gold, 0.065 * Math.sin(a), 0.006, 0.065 * Math.cos(a) - 0.117,
      0.002, 0.002, i % 4 ? 0.005 : 0.012).rotation.y = a;
  }
  wheel.position.set(0, 0.01, -0.117);
  const rim = new Mesh(shapes.torus(0.048, 0.005, 8, 40), f.brass);
  rim.rotation.x = Math.PI / 2;
  wheel.add(rim);
  for (let i = 0; i < 2; i++) block(wheel, f.brass, 0, 0, 0, 0.008, 0.007, 0.096).rotation.y = i * Math.PI / 2;
  round(wheel, f.gold, 0, 0.018, 0.014);
  round(wheel, f.sapphire, 0.008, 0.011, 0.004);
  block(wheel, f.gold, 0, 0.003, 0.049, 0.005, 0.005, 0.02);
  round(post, f.brass, -0.102, 0.011, 0.19);
  round(post, f.gold, -0.009, 0.029, 0.009);
  round(post, f.velvetRed, -0.003, 0.027, 0.006);
  for (const part of [base, cover, door, wheel, post]) joinParts(part, []);
  door.add(wheel);
  root.add(base, cover, door, post);
  root.traverse(n => { n.userData.noBake = n.userData.noMerge = true; });
  return { root, cover, door, wheel, post };
}

/** The desk is a fixed stage even when the conversation began beside a shelf. Suspend the rounds and keep
 *  their poses and carried props intact, including a book he was partway through shelving. */
export function buildVault(desk: Node, book: Node, gift: Node, props: Node[]) {
  const { root, cover, door, wheel, post } = ledger(desk);
  const point = (x: number, y: number, z: number) => desk.localToWorld(new Vec3(x, y, z));
  let play: ((dt: number, lines: number) => void) | null = null;
  function begin(s: Scholar, clock: () => number) {
    const was = { ...s.act, presenting: s.act.presenting }, pos = s.root.position.clone(), turn = s.root.quaternion.clone();
    const hidden = [book, ...props].filter(n => n.visible);
    for (const n of hidden) n.visible = false;
    s.root.position.set(0, 0, -0.03);
    s.root.rotation.set(0, 0, 0);
    const left = s.root.getObjectByName('scholar handL')!, right = s.root.getObjectByName('scholar handR')!;
    const palm = (hand: Node) => hand.localToWorld(new Vec3(0, -0.08, -0.026));
    root.visible = gift.visible = true;
    const forward = new Vec3(0, 0, 1).transformDirection(desk.matrixWorld);
    Object.assign(s.act, { sit: 1, presenting: true, walk: 0, grip: 0.15, reachL: 1, reachR: 1,
      flatL: null, flatR: null, pinchL: null, pinchR: null });
    play = (dt, lines) => {
      const t = clock();
      cover.rotation.z = 2.86 * ease(t, 2.4, 1.3);
      wheel.rotation.y = 2.7 * ease(t, 3.9, 0.8) - 1.1 * ease(t, 4.7, 0.5);
      door.rotation.x = 2.8 * ease(t, 5.3, 1.2);
      post.position.y = REST + (RAISED - REST) * (ease(t, 6.5, 1) - ease(t, 10.2, 1));
      // He closes both hands under the rim, either side of the small velvet pad, then lifts.
      const reach = ease(t, 7, 1.6), take = ease(t, 9, 1.9);
      const x = 0.23 - 0.171 * reach, y = 0.92 + 0.046 * reach + 0.154 * take;
      const z = 0.245 + 0.225 * reach + 0.016 * take;
      // Hold the book between his hands. The left hand passes over the seal to wake it.
      const seal = ease(t, 3.3, 0.85) - ease(t, 4.8, 0.6);
      const roll = Math.PI * ease(t, 6.45, 1.1);
      const palmWay = (side: number) => new Vec3(-side * Math.sin(roll), -Math.cos(roll), 0)
        .transformDirection(desk.matrixWorld);
      s.act.handL = { at: point(x - seal * 0.17, y + seal * 0.066, z + seal * 0.2), palm: palmWay(1), fingers: forward };
      s.act.handR = { at: point(-x, y, z - 0.07 * (1 - reach)), palm: palmWay(-1), fingers: forward };
      // The scholar aims at eye height above his visitor's feet.
      const down = ease(t, 1.6, 0.7) - ease(t, 9.1, 2.2);
      s.update(dt, point(0.18 * (1 - down), 1.34 - 0.5 * down - 1.55, 1.38 - 0.83 * down), true, lines);
      s.page.visible = false;
      s.root.updateWorldMatrix(true, true);
      const a = palm(left), b = palm(right);
      const hands = desk.worldToLocal(a.clone().lerp(b, 0.5).setY(Math.max(a.y, b.y)));
      gift.position.set(0, BOOK.y + post.position.y, BOOK.z);
      if (t >= 9) gift.position.lerp(hands, ease(t, 9, 0.45));
    };
    play(0, 0);
    return () => {
      play = null;
      root.visible = gift.visible = false;
      for (const n of hidden) n.visible = true;
      s.root.position.copy(pos);
      s.root.quaternion.copy(turn);
      Object.assign(s.act, was);
    };
  }
  return { begin, point, root, get play() { return play; } };
}
