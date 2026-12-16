// Pip, the Ember & Oak's hearthfinch, above the barrel beside the party board.
// Local +z looks out through the door of the cage, +x follows the perch.
import { Color, floats, LitMaterial, Node, Vec3 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { hearthfinch } from '../core/sounds/hearthfinch';
import { G } from '../state';
import { mulberry } from '../util';
import { line, part, turned } from './decorKit';
import type { Updater } from './props';
import { box, keepApart, type Mats } from './rooms';

const R = 0.31, PERCH = 0.249;
const PI = Math.PI;

function joint(parent: Node, name: string, x = 0, y = 0, z = 0): Node {
  const node = new Node();
  node.name = name;
  node.position.set(x, y, z);
  parent.add(node);
  return node;
}

function birdhouse(east: Node, M: Mats, along: number): Node {
  // Mortised lantern bracket, ring and a short chain.
  box(east, 0.108, 0.4, 0.058, along, 2.02, 0.029, M.timber);
  box(east, 0.077, 0.062, 0.56, along, 2.33, 0.32, M.oak);
  line(east, [along, 2.06, 0.044], [along, 2.335, 0.344], 0.023, M.brass, 8);
  for (let i = 0; i < 4; i++) {
    part(east, shapes.torus(0.026, 0.005, 6, 14), M.brass, [along, 2.313 - i * 0.04, 0.45],
      [0, i % 2 * PI / 2, 0]);
  }
  const cage = joint(east, 'Hearthfinch cage', along, 1.24, 0.45);
  cage.rotation.y = -0.73;
  part(cage, turned([[0, 0], [0.268, 0], [0.317, 0.023], [0.317, 0.067],
    [0.295, 0.076], [0.283, 0.063], [0, 0.063]], 48), M.panel);
  for (const h of [0.024, 0.066, 0.143, 0.576, 0.601]) {
    part(cage, shapes.torus(R, 0.008, 6, 48), M.brass, [0, h, 0], [PI / 2, 0, 0]);
  }
  // A clear sightline between the first two uprights. Curved ribs meet at the crown.
  const bars = 16, step = PI * 2 / bars;
  for (let i = 0; i < bars; i++) {
    const a = (i + 0.5) * step;
    const rib = joint(cage, '', 0, 0, 0);
    rib.rotation.y = a;
    const wire = i % 4 === 1 ? M.brass : M.pewter;
    const pts = [[R, 0.061], [R, 0.6], [0.298, 0.681], [0.25, 0.76],
      [0.169, 0.824], [0.085, 0.86], [0.036, 0.9]];
    for (let k = 1; k < pts.length; k++) {
      const [z, y] = pts[k - 1], [toZ, toY] = pts[k];
      line(rib, [0, y, z], [0, toY, toZ], 0.0042, wire, 6);
    }
    for (const s of [-1, 1]) line(rib, [0, 0.139, R], [s * 0.06, 0.068, 0.304], 0.0037, M.brass);
    part(rib, shapes.sphere(0.012, 8, 5), M.brass, [0, 0.589, R]);
  }
  part(cage, turned([[0, 0.869], [0.063, 0.882], [0.057, 0.902], [0.027, 0.917],
    [0.029, 0.943], [0, 0.949]]), M.brass);
  line(cage, [-R, PERCH, 0], [R, PERCH, 0], 0.014, M.oak, 12);
  for (const s of [-1, 1]) {
    line(cage, [s * 0.297, PERCH, -0.062], [s * 0.297, PERCH, 0.062], 0.009, M.brass, 8);
    part(cage, turned([[0, 0], [0.042, 0], [0.058, 0.046], [0.05, 0.05], [0.046, 0.037], [0, 0.037]], 16),
      s < 0 ? M.pewter : M.oak, [s * 0.173, 0.063, 0.094]);
  }
  return cage;
}

type Triple = [number, number, number];

/** A single feather material, coloured per vertex so each moving joint merges to one draw. */
function plumage(cage: Node) {
  const paint = new LitMaterial({ vertexColors: true, roughness: 0.78 });
  const ink = 0x102440, sea = 0x159fa8, sky = 0x53ebce, cream = 0xffe5a5, gold = 0xff9019;
  function oval(node: Node, hex: number, at: Triple, radii: Triple, turn: Triple = [0, 0, 0]): void {
    const skin = shapes.sphere(1, 12, 8);
    const c = new Color(hex);
    const colors = floats(skin.getAttribute('position').count * 3, 3);
    for (let i = 0; i < colors.count; i++) colors.setXYZ(i, c.r, c.g, c.b);
    skin.setAttribute('color', colors);
    const feather = part(node, skin, paint, at, turn);
    feather.scale.set(...radii);
    feather.castShadow = false; // The room's static shadows would leave a second bird behind.
  }
  const feet = joint(cage, 'Pip', 0, PERCH + 0.014);
  const body = joint(feet, 'finch breast', 0, 0.038);
  const head = joint(body, 'finch head', 0, 0.115, 0.046);
  const eyes = joint(head, 'finch eyes', 0, 0.016, 0.026);
  const bill = joint(head, 'finch bill', 0, -0.008, 0.048);
  const tail = joint(body, 'finch tail', 0, 0.047, -0.076);
  oval(body, sea, [0, 0.058, -0.012], [0.066, 0.073, 0.108], [-0.34, 0, 0]);
  oval(body, gold, [0, 0.06, 0.034], [0.063, 0.069, 0.071]);
  oval(body, cream, [0, 0.028, 0.033], [0.049, 0.042, 0.058]);
  oval(head, sea, [0, 0.009, 0], [0.062, 0.062, 0.062]);
  oval(head, ink, [0, 0.006, 0.026], [0.061, 0.03, 0.044]);
  oval(head, 0xffb532, [0, 0.002, 0.072], [0.018, 0.011, 0.023], [0.19, 0, 0]);
  oval(bill, 0xf67b23, [0, 0, 0.024], [0.014, 0.006, 0.019]);
  oval(head, gold, [0, 0.075, -0.039], [0.014, 0.053, 0.013], [-0.78, 0, 0]);
  const wings = [-1, 1].map(s => {
    const wing = joint(body, 'finch wing', s * 0.053, 0.084);
    oval(wing, ink, [0, -0.028, -0.044], [0.023, 0.042, 0.087], [-0.37, 0, 0]);
    for (let i = 0; i < 4; i++) {
      oval(wing, [sea, sky, sea, 0x246493][i], [s * 0.017, -0.004 - 0.012 * i, -0.036 - i * 0.008],
        [0.009, 0.011, 0.055], [-0.44 + i * 0.06, 0, 0]);
    }
    oval(tail, ink, [s * 0.018, 0, -0.077], [0.016, 0.009, 0.095], [0, -s * 0.1, 0]);
    oval(tail, sky, [s * 0.022, 0.003, -0.13], [0.012, 0.008, 0.028]);
    oval(head, sky, [s * 0.022, 0.064, -0.043], [0.012, 0.045, 0.013], [-0.98, 0, -s * 0.23]);
    oval(head, cream, [s * 0.043, -0.012, 0.023], [0.015, 0.014, 0.029], [0.34, 0, 0]);
    oval(eyes, 0x080d17, [s * 0.048, 0, 0.026], [0.012, 0.013, 0.012]);
    oval(eyes, 0xffffff, [s * 0.051, 0.004, 0.036], [0.0037, 0.0037, 0.0037]);
    oval(feet, 0xc07332, [s * 0.025, 0.021, 0], [0.005, 0.026, 0.005], [-0.17, 0, 0]);
    for (const toe of [-1, 1]) oval(feet, 0xffaf52, [s * 0.025 + toe * 0.006, 0, 0.004],
      [0.004, 0.004, 0.019], [0.27, toe * 0.25, 0]);
    return wing;
  });
  for (const node of [feet, body, head, eyes, bill, tail, ...wings]) keepApart(node, true);
  return { feet, body, head, eyes, bill, tail, wings };
}

/** A phrase is two or three short whistles. The bill and sound share one clock,
 * so a momentary stall can't leave a loop singing after the hero walks away. */
export function perchFinch(east: Node, M: Mats, along: number, quiet: () => boolean): Updater {
  const cage = birdhouse(east, M, along);
  const { feet, body, head, eyes, bill, tail, wings } = plumage(cage);
  const rng = mulberry(6924);
  const source = new Vec3();
  let t = 0, lookAt = 0, yaw = 0, tilt = 0, blink = 2.3, hop = 4.5, side = -1;
  let call = 3.2, notes = 0, pitch = 0, open = 0, span = 0.16;
  const travel = 0.32;
  // Distance from the listener, independent of zoom. The ears follow the camera
  // as it orbits. The perch itself is under a wall frame in room coordinates.
  function sound(kind: 'wings' | 'feet' | 'chirp', bend = 1): void {
    if (G.arena.room !== 'tavern' || !G.player || document.hidden || quiet()) return;
    feet.getWorldPosition(source);
    const dx = source.x - G.player.pos.x, dz = source.z - G.player.pos.z;
    const m = G.camera.matrixWorld.elements;
    hearthfinch.sing(kind, Math.hypot(dx, dz), dx * m[0] + dz * m[2], pitch, span, bend);
  }
  return dt => {
    t += dt;
    if (t >= lookAt) {
      lookAt = t + 1.1 + rng() * 2.8;
      yaw = (rng() - 0.5) * 1.35;
      tilt = (rng() - 0.5) * 0.43;
    }
    if (t > blink + 0.135) blink = t + 2.3 + rng() * 5;
    eyes.scale.y = t < blink ? 1 : Math.max(0.055, Math.abs(Math.cos((t - blink) * PI / 0.135)));
    head.rotation.y += (yaw - head.rotation.y) * (1 - Math.exp(-12 * dt));
    head.rotation.z += (tilt - head.rotation.z) * (1 - Math.exp(-9 * dt));

    // A soft shuffle between two footholds, with an anticipatory dip and a tail flick.
    if (t >= hop && t - dt < hop) sound('wings');
    if (t >= hop + travel) {
      side *= -1;
      hop = t + 12 + rng() * 14;
      sound('feet');
    }
    const flight = Math.max(0, Math.min(1, (t - hop) / travel));
    const lift = Math.sin(PI * flight);
    feet.position.x = 0.139 * side * Math.cos(PI * flight);
    feet.rotation.y = 0.32 * side * Math.cos(PI * flight);
    feet.position.y = PERCH + 0.014 + lift * 0.066;
    body.position.y = 0.038 + 0.002 * Math.sin(4.2 * t) - 0.012 * Math.max(0, 1 - Math.abs(t - hop) * 7);
    body.rotation.x = 0.035 * Math.sin(2.4 * t) - 0.18 * lift;
    tail.rotation.x = -0.32 + 0.11 * Math.sin(3.3 * t) + 0.22 * lift;
    for (let i = 0; i < wings.length; i++) {
      const stroke = Math.sin(6 * PI * flight);
      wings[i].rotation.z = (2 * i - 1) * lift * (1.18 + 0.47 * stroke);
      wings[i].rotation.y = (1 - 2 * i) * lift * 0.93;
    }

    if (t >= call && (notes > 0 || hop - t > 1.1)) {
      if (notes === 0) {
        notes = rng() < 0.66 ? 2 : 3;
        pitch = 1350 + 300 * rng();
      }
      span = 0.11 + rng() * 0.086;
      open = t;
      sound('chirp', notes % 2 ? 0.76 + rng() * 0.11 : 1.23 + rng() * 0.24);
      pitch *= 1.04 + rng() * 0.11;
      call = t + (--notes ? span + 0.064 + rng() * 0.085 : 27 + rng() * 24);
    }
    const singing = open > 0 && t < open + span ? Math.sin(PI * (t - open) / span) : 0;
    bill.rotation.x = 0.54 * singing;
    head.rotation.x = 0.08 * Math.sin(t * 2) - 0.19 * singing;
  };
}
