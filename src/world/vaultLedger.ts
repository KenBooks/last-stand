// The hollow ledger. Work in millimetres in each moving part's own frame. +z faces the visitor.
import { Material, Mesh, Node, Vec3 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { fineMats, setStone, turned } from './decorKit';
import { joinParts } from './stool';
import { finish } from './vaultArt';

const sides = [-1, 1];
const flat = Math.PI / 2;

function block(node: Node, mat: Material, x: number, y: number, z: number, w: number, h: number, d: number) {
  const mesh = new Mesh(shapes.box(w, h, d), mat);
  mesh.position.set(x, y, z);
  node.add(mesh);
  return mesh;
}
function round(node: Node, mat: Material, x: number, y: number, z: number, r: number, h: number, n = 24) {
  const mesh = new Mesh(shapes.cylinder(r, r, h, n), mat);
  mesh.position.set(x, y, z);
  node.add(mesh);
  return mesh;
}
function wire(node: Node, mat: Material, x: number, y: number, z: number, r: number, gauge: number) {
  const mesh = new Mesh(shapes.torus(r, gauge, 6, 48), mat);
  mesh.rotation.x = flat;
  mesh.position.set(x, y, z);
  node.add(mesh);
}
function sheet(node: Node, mat: Material, x: number, y: number, z: number, w: number, d: number, side = 1) {
  const mesh = new Mesh(shapes.plane(w, d), mat);
  mesh.rotation.x = -side * flat;
  mesh.position.set(x, y, z);
  node.add(mesh);
}
function screw(node: Node, x: number, y: number, z: number) {
  const f = fineMats();
  round(node, f.bronze, x, y, z, 6, 2, 8);
  round(node, f.gold, x, y + 1, z, 4, 3, 12);
  block(node, f.ebony, x, y + 2.6, z, 6, 0.4, 1.3).rotation.y = (x + z) * 0.1;
}

function binding(base: Node, cover: Node) {
  const f = fineMats();
  block(base, f.velvetGreen, 0, 6, 0, 264, 12, 302);
  block(base, f.ebony, 0, 15, 0, 234, 6, 260);
  sheet(base, finish('lining'), 0, 18.2, 0, 216, 240);
  for (const side of sides) {
    // The cut leaves and gilt edges enclose a stepped, steel-lined mortise.
    block(base, f.parchment, side * 117, 69, 0, 16, 114, 284);
    block(base, f.parchment, 0, 69, side * 134, 218, 114, 16);
    for (let i = 1; i < 21; i++) {
      const y = 12 + i * 5.35;
      const h = i % 4 ? 0.65 : 1.7;
      block(base, f.bronze, 0, y, side * 142, 248, h, 1);
      block(base, f.bronze, 125, y, side * 71, 1, h, 142);
    }
    // Each reveal has its own ledge. The bronze and brass used to share the top at 127 mm,
    // and the slate and bronze shared the inside wall over 13 mm of height.
    for (const [r, y, w, h, mat] of [
      [108, 61.5, 10, 91, f.slate], [104, 37, 4, 6, f.brass], [104, 83, 4, 5, f.brass],
      [108, 116, 10, 18, f.bronze], [112, 126.5, 18, 3, f.brass],
    ] as const) {
      block(base, mat, side * r, y, 0, w, h, 2 * (r + 14) + w);
      block(base, mat, 0, y, side * (r + 14), 2 * r - w, h, w);
    }
    // Stop the gilt lines at the four 18 mm brass lands. The washer tops and
    // the lines both finish at 130 mm, so they must never cross.
    block(base, f.gold, side * 115, 129, 0, 3, 2, 234);
    block(base, f.gold, 0, 129, side * 129, 206, 2, 3);
    for (const end of sides) {
      block(base, f.brass, side * 100, 63, end * 111, 6, 88, 6);
      screw(base, side * 112, 129, end * 126);
    }
    for (const z of [-54, 54]) {
      block(base, f.steel, side * 106, 113, z, 10, 22, 26);
      block(base, f.ebony, side * 100, 113, z, 2, 13, 15);
    }
  }
  const spine = round(base, f.velvetGreen, -124, 71, 0, 18, 300);
  spine.rotation.x = flat;
  spine.scale.z = 3.45;
  for (const z of [-138, -94, -43, 43, 94, 138]) {
    for (const band of [-5, 0, 5]) {
      const rib = round(base, band ? f.brass : f.leather, -124, 71, z + band, 20, band ? 2 : 8);
      rib.rotation.x = flat;
      rib.scale.z = 3.15;
    }
  }

  // A sprung catch by the fore-edge, just outside the arc of the cover.
  block(base, f.bronze, 134, 98, -104, 18, 58, 28);
  round(base, f.brass, 144, 126, -104, 14, 6);
  round(base, f.gold, 144, 131, -104, 10, 5);
  cover.position.set(-132, 131, 0);
  block(cover, f.velvetGreen, 132, 6, 0, 264, 12, 302);
  sheet(cover, finish('binding'), 132, 12.2, 0, 264, 302);
  sheet(cover, finish('lining'), 132, -0.2, 0, 254, 292, -1);
  for (const side of sides) {
    for (const end of sides) {
      const x = 132 + side * 129, z = end * 148;
      block(cover, f.brass, x - side * 16, 7, z, 39, 15, 7);
      block(cover, f.brass, x, 7, z - end * 19.5, 7, 15, 32);
      block(cover, f.gold, x - side * 12, 14, z - end * 12, 34, 4, 5).rotation.y = side * end * Math.PI / 4;
      screw(cover, x - side * 11, 16, z - end * 11);
    }
    round(cover, f.brass, 0, 3, side * 82, 7, 50).rotation.x = flat;
    for (const delta of [-19, 0, 19]) round(cover, f.gold, 0, 3, side * 82 + delta, 8, 4).rotation.x = flat;
  }
  for (const r of [22, 70, 88]) wire(cover, f.brass, 132, 13, 0, r, 1.6);
  round(cover, f.bronze, 132, 14, 0, 21, 5, 16);
  wire(cover, f.gold, 132, 17, 0, 17, 2);
  setStone(cover, 13, new Vec3(132, 18, 0), new Vec3(0, 1, 0), f.garnet, f.gold);
}

function lock(base: Node, door: Node, wheel: Node) {
  const f = fineMats();
  door.name = 'vault door';
  door.position.set(0, 122, 117);
  const plate = new Node();
  plate.position.set(0, -14, -117);
  door.add(plate);
  block(plate, f.slate, 0, -6, 0, 202, 12, 228);
  sheet(plate, finish('lock'), 0, 0.2, 0, 202, 228);
  // Plain back of the lock with the four guides, through-bolts and the end of the spindle.
  round(plate, f.bronze, 0, -13, 0, 37, 4, 32);
  round(plate, f.steel, 0, -16, 0, 21, 4, 12);
  round(plate, f.brass, 0, -19, 0, 12, 4, 6);
  for (const side of sides) {
    round(base, f.bronze, side * 51, 122, 117, 8, 64).rotation.z = flat;
    round(door, f.gold, side * 51, 0, 0, 9, 39).rotation.z = flat;
    block(door, f.brass, side * 51, -6, -5, 33, 16, 10);
    block(door, f.brass, side * 51, -12, -17, 33, 5, 34);
    for (const end of sides) {
      block(plate, f.bronze, side * 50, -14, end * 34, 108, 4, 10).rotation.y = -side * end * 0.6;
      round(plate, f.brass, side * 89, -17, end * 61, 7, 4, 8);
      screw(plate, side * 82, 2, end * 92);
      screw(plate, side * 59, 5, 92 * end);
      if (end < 0) block(plate, f.brass, side * 59, 2, -97, 15, 5, 24);
      block(plate, f.bronze, side * 85, 3, end * 54, 23, 6, 23);
      for (const dx of [-7, 7]) block(plate, f.brass, side * 85 + dx, 7, end * 54, 5, 12, 18);
    }
  }
  wire(plate, f.gold, 0, 2, 0, 80, 2);
  wire(plate, f.steel, 0, 3, 0, 56, 3);
  wire(plate, f.gold, 0, -15, 0, 34, 2);
  // A finger pull over the back edge nearest Hollis. His right hand lifts it from underneath.
  for (const x of [-99, 11]) {
    block(door, f.brass, x, -5, -220, 7, 19, 9);
    block(door, f.brass, x, 5, -253, 7, 4, 66);
  }
  round(door, f.gold, -44, 4, -285, 4.5, 118).rotation.z = flat;
  wheel.name = 'vault wheel';
  wheel.position.set(0, -2, -117);
  const hub = new Mesh(turned([[0, -12], [27, -12], [27, -7], [21, -4], [21, 4], [18, 6], [0, 6]], 32), f.brass);
  wheel.add(hub);
  wire(wheel, f.gold, 0, 0, 0, 46, 5);
  wire(wheel, f.gold, 0, 5, 0, 16, 2);
  setStone(wheel, 10, new Vec3(0, 6, 0), new Vec3(0, 1, 0), f.sapphire, f.gold);
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3, x = 45 * Math.sin(a), z = 45 * Math.cos(a);
    block(wheel, f.brass, x * 0.7, 0, z * 0.7, 9, 7, 32).rotation.y = a;
    screw(wheel, x, 3, z);
  }
  block(wheel, f.gold, 0, 0, -59, 6, 6, 29);
  block(wheel, f.gold, 0, 0, -72, 9, 6, 9).rotation.y = Math.PI / 4;
}

/** A velvet salver. Its lower face sits on the rails, then on Hollis's palms. The disc's back
 *  lies flush with the cushion. The longer dimension leaves room for its bale and pearl. */
function salver(gift: Node) {
  const tray = new Node(), f = fineMats();
  tray.name = 'velvet salver';
  const depth = 19;
  const rim = new Mesh(turned([[0, -depth], [82, -depth], [89, -14], [93, -7], [93, -4], [0, -4]], 64), f.bronze);
  tray.add(rim);
  wire(tray, f.gold, 0, -5, 0, 92, 2);
  wire(tray, f.brass, 0, -14, 0, 88, 1.4);
  round(tray, f.velvetRed, 0, -2.2, 0, 89, 4, 64);
  const pad = new Mesh(shapes.circle(89, 64), finish('velvet'));
  pad.rotation.x = -flat;
  tray.add(pad);
  joinParts(tray, []);
  tray.scale.set(0.001, 0.001, 0.00113).multiplyScalar(1 / gift.scale.x);
  tray.traverse(n => { n.userData.noBake = n.userData.noMerge = true; });
  gift.add(tray);
  return depth * 0.001;
}

/** The ledger as laid (in a worker or here): its parts and how deep its salver is. */
export interface Ledger {
  root: Node; cover: Node; door: Node; wheel: Node; rails: Node; bolts: Node[]; arms: Node[]; trayDepth: number;
}

/** The ledger's lift and bolts worked by its parts: unlocked a share `unlock`, lifted `lift`; its rails' height. */
export function mechanismOf(ledger: Ledger): (unlock: number, lift: number) => number {
  const { rails, bolts, arms } = ledger;
  return (unlock, lift) => {
    const height = 44 + 150 * lift;
    rails.position.y = height;
    const angle = Math.asin((height - 5 - 23) / 178);
    sides.forEach((side, i) => {
      bolts[i].position.x = -side * 9 * unlock;
      arms[i].rotation.x = side * angle;
      arms[i].position.y = (height - 5 + 23) / 2;
    });
    return height * 0.001;
  };
}

export function buildLedger(desk: Node, gift: Node): Ledger {
  const f = fineMats();
  const root = new Node(), base = new Node(), cover = new Node(), door = new Node(), wheel = new Node();
  root.name = 'Hollis vault';
  root.visible = false;
  root.scale.setScalar(0.001);
  desk.add(root);
  binding(base, cover);
  lock(base, door, wheel);
  const trayDepth = salver(gift);
  const bolts = sides.map(side => {
    const slide = new Node();
    for (const z of [-54, 54]) {
      round(slide, f.steel, side * 89, -6, z - 117, 5, 34).rotation.z = flat;
    }
    joinParts(slide, []);
    return slide;
  });
  // Two crossing pairs run in slots down the centre, leaving both sides open for the hands.
  const rails = new Node();
  rails.name = 'vault rails';
  for (const side of sides) {
    block(base, f.bronze, side * 14, 23, 0, 12, 10, 196);
    block(rails, f.brass, side * 14, -5, 0, 12, 10, 184);
    block(rails, f.bronze, 0, -5, side * 63, 16, 10, 12);
  }
  const arms = sides.map(side => {
    const arm = new Node();
    for (const x of [-14, 14]) {
      block(arm, f.brass, x + side * 3, 0, 0, 6, 10, 178);
      if (side > 0) round(arm, f.gold, x, 0, 0, 7, 16, 12).rotation.z = flat;
    }
    joinParts(arm, []);
    return arm;
  });
  for (const part of [base, cover, door, wheel, rails]) joinParts(part, []);
  door.add(wheel, ...bolts);
  root.add(base, cover, door, rails, ...arms);
  root.traverse(n => { n.userData.noBake = n.userData.noMerge = true; });
  return { root, cover, door, wheel, rails, bolts, arms, trayDepth };
}
