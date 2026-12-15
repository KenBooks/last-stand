// The Gold Pocket Watch (data/decor.ts): a gold hunter's watch hung from a little brass watch stand, its face to the
// room. Roman numerals, small seconds and two pierced hands under a domed crystal, a winding crown and bow,
// and a chain looped over its own peg down to the foot.
// (it lay on a round velvet cushion tilted on a stem, and beside the rings on their cushions it read as one more round
// thing on a cushion, from Victor's review of #1076: "try not to have similarly looking items")
import { relief } from '../decorRelief';
import { CatmullRom3, LitMaterial, Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { lettered } from '../../core/lettered';
import { canvasOf, ctx2d, textureFromCanvas } from '../../core/textures';
import { fineMats, line, part, ring, turned } from '../decorKit';
import type { Mats } from '../rooms';

/** Enamel under the hands. The minute track and the small seconds are fine enough to paint in one pass. */
function enamel(): LitMaterial {
  if (dial) return dial;
  const canvas = canvasOf(512), cx = ctx2d(canvas);
  cx.translate(256, 256);
  const face = cx.createRadialGradient(-30, -40, 0, 0, 0, 256);
  face.addColorStop(0, '#203859');
  face.addColorStop(0.85, '#0d1c32');
  face.addColorStop(1, '#263851');
  cx.fillStyle = face;
  cx.fillRect(-256, -256, 512, 512);
  const ink = '#fff1b8';
  function circle(r: number, colour: string, width: number): void {
    cx.beginPath();
    cx.arc(0, 0, r, 0, Math.PI * 2);
    cx.strokeStyle = colour;
    cx.lineWidth = width;
    cx.stroke();
  }
  function track(r: number, length: number): void {
    circle(r, ink, 2);
    circle(r - length, ink, 1.5);
    cx.fillStyle = ink;
    for (let i = 0; i < 60; i++) {
      const wide = i % 5 ? length / 6 : length / 2;
      cx.fillRect(-wide / 2, -r, wide, length);
      cx.rotate(Math.PI / 30);
    }
  }
  track(236, 13);
  cx.font = 'bold 51px Georgia, serif';
  cx.textAlign = 'center';
  cx.textBaseline = 'middle';
  for (const hour of ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']) {
    cx.fillStyle = hour === 'XII' ? '#ff9266' : ink;
    cx.fillText(hour, 0, -185, 87);
    cx.rotate(Math.PI / 6);
  }
  circle(150, '#af884c', 3);
  circle(143, '#af884c', 1);
  // A small compass rose above the arbor.
  cx.fillStyle = '#977034';
  cx.translate(0, -80);
  for (let i = 0; i < 8; i++) {
    cx.beginPath();
    cx.moveTo(-5, 0);
    cx.lineTo(0, i % 2 ? -18 : -31);
    cx.lineTo(5, 0);
    cx.fill();
    cx.rotate(Math.PI / 4);
  }
  cx.translate(0, 164);
  circle(53, '#a67d3a', 5);
  track(46, 7);
  cx.rotate(-0.9);
  cx.fillStyle = '#8a2114';
  cx.fillRect(-2, -42, 4, 54);
  circle(4, ink, 4);
  return dial = lettered(new LitMaterial({ map: textureFromCanvas(canvas), roughness: 0.48 }));
}
let dial: LitMaterial | undefined;

/** An ivory hand with a pierced eye, poised above the dial. Local +z points to XII, +x to IX. */
function hand(w: Node, angle: number, y: number, length: number, width: number): void {
  const arm = new Node();
  arm.position.y = y;
  arm.rotation.y = angle;
  w.add(arm);
  const eye = length * 0.69;
  const stem = (start: number, end: number, base: number, tip: number) => {
    const section = shapes.cylinder(tip, base, end - start, 8).scale(1, 1, 0.24).rotateX(Math.PI / 2);
    part(arm, section, fineMats().ivory, [0, 0, (start + end) / 2]);
  };
  stem(-0.007, eye - width, width, width * 0.52);
  ring(arm, width * 1.35, width * 0.4, fineMats().ivory, [0, 0, eye], [0, 0], 18);
  stem(eye + width, length, width * 0.65, 0.00015);
}

/** the case's radius in the watch's own frame, and the watch's scale */
const CASE = 0.07;
const SCALE = 0.87;
/** the stand: its foot's radius and height, the post's place behind the watch and its height, the hook's height (m) */
const STAND = { foot: 0.07, base: 0.018, postZ: -0.026, high: 0.3, hook: 0.286 };
/** where the bow's ring is over the case's middle, in the watch's own frame (m) */
const BOW = CASE + 0.03;

/** The watch in its own frame (`w`): lying face up (+y), its bow toward +z. */
function watchIn(w: Node): void {
  const F = fineMats();
  part(w, turned([[0, 0], [CASE, 0], [CASE + 0.003, 0.003], [CASE + 0.003, 0.012], [CASE - 0.002, 0.016], [0, 0.016]], 40), F.gold);
  ring(w, CASE + 0.003, 0.0024, F.gold, [0, 0.008]);
  // Local -x is the viewer's right. Raise the crystal clear of both hands and seat its rim on the bezel.
  const plate = shapes.circle(CASE - 0.006, 64).rotateX(-Math.PI / 2).rotateY(Math.PI);
  part(w, plate, enamel(), [0, 0.0164, 0]);
  ring(w, CASE - 0.006, 0.002, F.gold, [0, 0.017], [0, 0], 64);
  hand(w, Math.PI * 55 / 180, 0.0182, 0.036, 0.0033);
  hand(w, -Math.PI / 3, 0.0202, 0.056, 0.0026);
  part(w, shapes.cylinder(0.0036, 0.0046, 0.005, 20), F.gold, [0, 0.0192, 0]);
  part(w, shapes.sphere(0.0022, 12, 8).scale(1, 0.6, 1), F.ruby, [0, 0.0218, 0]);
  const dome = shapes.sphere(0.08, 48, 12, 0, Math.PI * 2, 0, Math.asin(0.064 / 0.08)).scale(1, 0.25, 1);
  part(w, dome, F.glass, [0, 0.006, 0]);
  // (the crown and the bow at the top: a fluted winding crown and a loop with a ring through it)
  part(w, shapes.cylinder(0.008, 0.008, 0.012, 12).rotateX(Math.PI / 2), F.gold, [0, 0.008, CASE + 0.008]);
  part(w, turned([[0, 0], [0.007, 0.0], [0.007, 0.012], [0, 0.012]], 12), F.gold, [0, 0.008, CASE + 0.016], [Math.PI / 2, 0, 0]);
  part(w, shapes.torus(0.014, 0.002, 6, 18).rotateX(Math.PI / 2), F.gold, [0, 0.008, BOW]);
}

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  // (the stand: a moulded walnut foot, a brass post rising behind the watch, an arm out over it to a hook)
  part(g, turned([[0, 0], [STAND.foot, 0], [STAND.foot + 0.003, 0.005], [STAND.foot - 0.004, 0.012], [0.02, STAND.base],
    [0, STAND.base]], 32), F.walnut);
  part(g, shapes.cylinder(0.004, 0.0055, STAND.high - STAND.base, 12), F.brass,
    [0, STAND.base + (STAND.high - STAND.base) / 2 - 0.002, STAND.postZ]);
  part(g, shapes.sphere(0.0065, 12, 8), F.brass, [0, STAND.high, STAND.postZ]);
  part(g, turned([[0, 0], [0.012, 0], [0.008, 0.008], [0, 0.009]], 14), F.brass, [0, STAND.base - 0.001, STAND.postZ]);
  line(g, [0, STAND.high - 0.008, STAND.postZ], [0, STAND.hook + 0.006, 0.004], 0.0028, F.brass, 8);
  line(g, [0, STAND.hook + 0.006, 0.004], [0, STAND.hook - 0.004, 0.004], 0.0022, F.brass, 6);
  // (the watch hung from the hook by its bow's ring, its face to the room: lying face up with its bow at +z in its own
  // frame, stood up and turned so the face looks out and the bow is at the top)
  const flipped = new Node();
  flipped.rotation.z = Math.PI;
  flipped.scale.setScalar(SCALE);
  g.add(flipped);
  const watch = new Node();
  watch.rotation.x = Math.PI / 2;
  flipped.add(watch);
  watchIn(watch);
  // (the bow's ring, its own frame's (0, 0.008, BOW), hangs round the hook's foot)
  const ringAt = new Vec3(0, 0.008, BOW).applyAxisAngle(new Vec3(1, 0, 0), Math.PI / 2)
    .applyAxisAngle(new Vec3(0, 0, 1), Math.PI).multiplyScalar(SCALE);
  const hang = new Vec3(0, STAND.hook - 0.004 - 0.014 * SCALE, 0.004).sub(ringAt);
  flipped.position.copy(hang);
  chain(g);

  // A skeleton escapement mounted on the otherwise bare lower column.
  const gears = relief(g, [0, 75, -18]);
  gears.wire(F.brass, 3, [0, 0, -10], [0, 0, 5]);
  for (const [x, y, r, teeth] of [[0, 0, 26, 20], [35, -24, 13, 10]]) {
    const wheel = relief(gears.g, [x, y, 0]);
    wheel.hoop(F.brass, [0, 0, 0], r, 2);
    wheel.bead(F.ruby, [0, 0, 1], 4);
    for (let i = 0; i < teeth; i++) {
      const tooth = relief(wheel.g, [0, 0, 0], [0, 0, i * 2 * Math.PI / teeth]);
      tooth.leaf(F.gold, [0, r + 1, 0], 3, 4, 2);
      if (i % (teeth / 5) === 0) tooth.wire(F.brass, 1.5, [0, 0, 0], [0, r, 0]);
    }
  }
  gears.wire(F.brass, 2.5, [0, -48, -8], [35, -24, -3], [35, -24, 0]);

  const trim = relief(watch);
  trim.around(48, 69, 15, (stud, i) => {
    if (i % 4) stud.bead(F.brass, [0, 1, 0], 2, 1.8, 2);
    else stud.leaf(F.garnet, [0, 1, 0], 4, 3, 5);
  });
  const stand = relief(g);
  for (const s of [-1, 1]) {
    stand.scroll(F.brass, 3, [0, 283, -26], [s * 43, 270, -26], [s * 72, 232, -26],
      [s * 78, 157, -26], [s * 46, 111, -26], [0, 104, -26]);
    stand.scroll(F.brass, 2.7, [s * 43, 270, -26], [s * 25, 273, -26],
      [s * 21, 254, -26], [s * 32, 255, -26]);
    stand.leaf(F.garnet, [s * 77, 192, -26], 9, 19, 6);
  }
}

/** A drape caught over a second peg, clear of the bezel, dropping to an eye screwed into the foot.
 *  Space the links along the curve by length and alternate their planes about the local tangent. */
function chain(g: Node): void {
  const F = fineMats();
  const peg = new Vec3(0.069, 0.273, 0.004);
  line(g, [0, STAND.high - 0.008, STAND.postZ], [peg.x, peg.y, STAND.postZ], 0.0024, F.brass, 10);
  line(g, [peg.x, peg.y, STAND.postZ], [peg.x, peg.y, 0.01], 0.002, F.brass, 10);
  part(g, shapes.sphere(0.004, 12, 8), F.brass, [peg.x, peg.y, 0.011]);
  const foot = new Vec3(0.054, 0.017, 0.023);
  part(g, shapes.torus(0.005, 0.0014, 6, 16), F.brass, [foot.x, foot.y, foot.z]);
  const path = new CatmullRom3([
    new Vec3(0.0108, 0.271, 0.004), new Vec3(0.036, 0.263, 0.004),
    new Vec3(0.06, 0.272, 0.004), new Vec3(0.069, 0.277, 0.004), new Vec3(0.074, 0.272, 0.004),
    new Vec3(0.074, 0.257, 0.005), new Vec3(0.069, 0.134, 0.014), new Vec3(0.054, 0.022, 0.023),
  ]);
  const up = new Vec3(0, -1, 0);
  const count = Math.round(path.getLength() / 0.0063);
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const at = path.getPointAt(t);
    const link = shapes.torus(0.00265, 0.00074, 6, 12).scale(1, 1.58, 1).rotateY(i % 2 ? 0.42 : 0.42 - Math.PI / 2);
    const mesh = part(g, link, F.gold, [at.x, at.y, at.z]);
    mesh.quaternion.setFromUnitVectors(up, path.getTangentAt(t));
  }
}
