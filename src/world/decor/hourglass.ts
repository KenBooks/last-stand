// The Brass Hourglass, shared by the War Table and Odo's curios.
import { relief } from '../decorRelief';
import { Attribute, DynamicDrawUsage, Node } from '../../engine/api/index.ts';
import { fineMats, line, part, ring, turned } from '../decorKit';
import { keepApart, type Mats } from '../rooms';

const FOOT = 0.03, GAP = 0.19;

function frame(g: Node, reversible: boolean): void {
  const F = fineMats();
  const low = FOOT + 0.014, high = low + GAP;
  const waist = (low + high) / 2;
  // (the foot: a stepped round of walnut with a brass band, the lower plate on it)
  part(g, turned([[0, 0], [0.1, 0], [0.104, 0.005], [0.098, 0.012], [0.085, 0.02], [0.082, FOOT], [0, FOOT]], 36), F.walnut);
  ring(g, 0.099, 0.0026, F.brass, [0, 0.008]);
  part(g, turned([[0, FOOT], [0.085, FOOT], [0.085, low - 0.004], [0.08, low], [0, low]], 32), F.walnut);
  part(g, turned([[0, high], [0.08, high], [0.085, high + 0.004], [0.085, high + 0.014], [0, high + 0.014]], 32), F.walnut);
  ring(g, 0.083, 0.0024, F.brass, [0, low - 0.002]);
  ring(g, 0.083, 0.0024, F.brass, [0, high + 0.002]);
  if (reversible) {
    // A flat, gold-trimmed second foot. Its pair of gold rings identifies this end after a turn.
    part(g, turned([[0, high + 0.014], [0.082, high + 0.014], [0.085, high + 0.024], [0.098, high + 0.032],
      [0.104, high + 0.039], [0.1, high + 0.044], [0, high + 0.044]], 36), F.walnut);
    for (const y of [0.031, 0.037]) ring(g, 0.099, 0.0025, F.gold, [0, high + y]);
    ring(g, 0.077, 0.0017, F.gold, [0, high + 0.044]);
  } else part(g, turned([[0, high + 0.014], [0.03, high + 0.014], [0.026, high + 0.022], [0.012, high + 0.03], [0, high + 0.032]], 18), F.walnut);
  // Three turned pillars with flared sockets and knops. Leave the neck clear from the map.
  const post = turned([[0, 0], [0.011, 0], [0.011, 0.006], [0.008, 0.008], [0.006, 0.017],
    [0.009, 0.022], [0.006, 0.027], [0.004, 0.052], [0.004, GAP - 0.052],
    [0.006, GAP - 0.027], [0.009, GAP - 0.022], [0.006, GAP - 0.017],
    [0.008, GAP - 0.008], [0.011, GAP - 0.006], [0.011, GAP], [0, GAP]], 12);
  for (let k = 0; k < 3; k++) {
    const a = Math.PI - 0.4 + k * Math.PI * 2 / 3;
    const x = Math.sin(a) * 0.069, z = Math.cos(a) * 0.069;
    part(g, post, F.brass, [x, low, z]);
    for (const y of [low + 0.01, high - 0.01]) ring(g, 0.008, 0.0016, F.gold, [x, y, z], [0, 0], 12);
  }
  if (!reversible) ring(g, 0.07, 0.002, F.gold, [0, high + 0.014]);
  if (!reversible) ring(g, 0.034, 0.002, F.brass, [0, high + 0.014]);

  // Mirror a single long taper through the throat. The glass nests into both end plates.
  const bulb = [[0, 0], [0.033, 0], [0.041, 0.003], [0.048, 0.009], [0.052, 0.017],
    [0.053, 0.026], [0.051, 0.036], [0.046, 0.046], [0.037, 0.056],
    [0.016, 0.074], [0.01, 0.081], [0.0065, 0.088]] as const;
  const profile: [number, number][] = bulb.map(([r, y]) => [r, low + y]);
  profile.push([0.0055, waist]);
  for (const [r, y] of [...bulb].reverse()) profile.push([r, high - y]);
  part(g, turned(profile, 32), F.glass).castShadow = false;
  for (const y of [low + 0.002, high - 0.002]) ring(g, 0.04, 0.003, F.brass, [0, y]);
}

/** The still curio on Odo's shelf. */
export function model(g: Node, _M: Mats): void {
  frame(g, false);
  const F = fineMats(), low = FOOT + 0.014, waist = low + GAP / 2;
  // The upper sand follows the glass to the throat with a shallow funnel in its surface.
  // The stream meets the peak of the lower pile, entirely inside the glass.
  part(g, turned([[0, waist], [0.003, waist], [0.0045, waist + 0.007], [0.008, waist + 0.014],
    [0.014, waist + 0.021], [0.035, waist + 0.039], [0.041, waist + 0.046],
    [0.016, waist + 0.046], [0.006, waist + 0.044], [0, waist + 0.041]], 28), F.turquoise);
  part(g, turned([[0, low + 0.001], [0.032, low + 0.001], [0.04, low + 0.005],
    [0.047, low + 0.011], [0.05, low + 0.019], [0.051, low + 0.027],
    [0.046, low + 0.031], [0.008, low + 0.056], [0, low + 0.059]], 28), F.turquoise);
  line(g, [0, waist + 0.002, 0], [0, low + 0.056, 0], 0.0016, F.turquoise, 8);

  // Gothic tracery on the cage, and a sundial on the cap.
  const clock = relief(g);
  clock.around(4, 70, 139, arch => {
    for (const s of [-1, 1]) {
      arch.wire(F.brass, 2, [0, s * 95, 0], [-18, s * 79, -2], [-28, s * 55, -5]);
      if (s > 0) arch.wire(F.brass, 2, [-28, 55, -5], [-28, -55, -5]);
      arch.leaf(F.cobalt, [-28, s * 55, -5], 5, 13, 4);
    }
  }, Math.PI / 4);
  clock.around(12, 55, 248, (tick, i) => {
    tick.leaf(i % 3 ? F.brass : F.gold, [0, 1, 0], 5, 2, 12);
  });
  clock.hoop(F.brass, [0, 265, 0], 15, 3);

  clock.around(3, 69, 139, post => {
    const coil: [number, number, number][] = [];
    for (let i = 0; i <= 24; i++) {
      const a = i * Math.PI / 4;
      coil.push([6 * Math.cos(a), (i - 12) * 6, 6 * Math.sin(a)]);
    }
    post.scroll(F.gold, 1.65, ...coil);
    for (const y of [-48, 0, 48]) post.hoop(F.cobalt, [0, y, 0], 6, 2.6, true);
  }, Math.PI - 0.4);
  clock.around(6, 49, 249, star => {
    star.leaf(F.turquoise, [0, 1, 0], 5, 3, 12);
    star.leaf(F.turquoise, [0, 1, 0], 9, 3, 4);
  }, Math.PI / 12);
  clock.bead(F.moonstone, [0, 265, 0], 11, 11, 8);
}

// Distances from the throat, radii a little inside the glass. A heap has a flat
// hollow at the throat and a peak when receiving the stream at the other end.
const WALL = [[0, 0.0035], [0.007, 0.0045], [0.014, 0.008], [0.021, 0.014], [0.039, 0.035],
  [0.049, 0.044], [0.059, 0.049], [0.069, 0.051], [0.078, 0.05], [0.086, 0.046],
  [0.092, 0.039], [0.094, 0.032]];
function innerRadius(y: number): number {
  for (let i = 1; i < WALL.length; i++) {
    const [end, r] = WALL[i], [start, a] = WALL[i - 1];
    if (y <= end) return a + (r - a) * (y - start) / (end - start);
  }
  return 0.032;
}

// One small, reusable mesh per bulb. Sweep the cross sections towards the low
// wall as the frame tips. In the horizontal hold both heaps rest on the same side.
function sandHeap(parent: Node) {
  const steps = 16, sides = 20;
  const profile: [number, number][] = WALL.map(([y, r]) => [r, y]);
  while (profile.length < steps + 3) profile.push([0, 0.094]);
  const geo = turned(profile, sides), mesh = part(parent, geo, fineMats().sand);
  keepApart(mesh);
  geo.computeBoundingSphere();
  geo.boundingSphere!.radius = 0.11;
  const pos = geo.attributes.position as Attribute;
  pos.setUsage(DynamicDrawUsage);
  const points = pos.array as Float32Array;
  const circle = Array.from({ length: sides + 1 }, (_, i) => {
    const a = Math.PI * 2 * i / sides;
    return { x: Math.sin(a), z: Math.cos(a) };
  });
  return (fraction: number, base: number, tilt: number) => {
    mesh.visible = fraction > 0;
    if (!mesh.visible) return GAP / 2;
    mesh.rotation.z = base;
    const angle = base + tilt;
    const tip = Math.sin(angle), down = (1 - Math.cos(angle)) / 2;
    const size = Math.cbrt(fraction);
    const side = tip * tip;
    const neck = 0.065 * size, floor = 0.094 - 0.032 * size * size;
    const peak = floor - 0.029 * size;
    for (let j = 0; j < profile.length; j++) {
      const u = Math.max(0, Math.min(1, (j - 1) / steps));
      const cap = j === 0 || j === steps + 2;
      const a = j === steps + 2 ? neck * 0.91 : neck * u;
      const b = j === 0 ? peak : floor + (0.094 - floor) * u;
      const upright = a + (b - a) * down;
      const resting = 0.064 + (u - 0.5) * 0.060 * size;
      const y = upright + (resting - upright) * side;
      const wall = innerRadius(y);
      const radius = cap ? 0 : wall * (1 - (1 - size) * down);
      const width = radius * (1 - side + side * 0.57 * Math.sqrt(4 * u * (1 - u)));
      const x = -(wall - width) * tip;
      const depth = Math.sqrt(width * radius);
      for (let i = 0; i <= sides; i++) {
        const k = (i * profile.length + j) * 3;
        points[k] = x + circle[i].x * width;
        points[k + 1] = y;
        points[k + 2] = circle[i].z * depth;
      }
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return peak;
  };
}

/** One charge takes a minute in the room. Keep the sand in its own bulb even through a partial turn. */
const GLASS_SECONDS = 60;
export function runningGlass(base: Node) {
  const F = fineMats(), waist = FOOT + 0.014 + GAP / 2;
  const pivot = new Node(), casework = new Node(), grip = new Node();
  pivot.name = 'turning hourglass';
  base.add(pivot);
  pivot.add(casework, grip);
  casework.position.y = -waist;
  // The post facing the living room lies on the turn axis, between thumb and fingers.
  grip.position.z = -0.069;
  casework.rotation.y = 0.4;
  frame(casework, true);
  keepApart(casework, true);

  const upper = sandHeap(pivot), lower = sandHeap(pivot);
  const stream = line(pivot, [0, 0, 0], [0, 1, 0], 0.0014, F.sand, 8);
  const grains = [0, 1, 2, 3].map(() => part(pivot, turned([[0, -0.002], [0.0019, 0], [0, 0.002]], 5), F.sand));
  for (const mesh of [stream, ...grains]) keepApart(mesh);
  pivot.traverse(o => { o.userData.noBake = true; });
  let left = 0.65, inverted = false, phase = 0, moving = false;
  let lastFill = -1, length = 0;
  function pour(force = false) {
    const sign = inverted ? -1 : 1;
    // A change of a tenth of a second is already smaller than one grain.
    if (force || left === 0 || Math.abs(lastFill - left) >= 0.1 / GLASS_SECONDS) {
      lastFill = left;
      const base = inverted ? Math.PI : 0;
      upper(left, base, pivot.rotation.z);
      length = lower(1 - left, base + Math.PI, pivot.rotation.z);
    }
    stream.visible = !moving && left > 0;
    stream.scale.y = length;
    stream.position.y = -sign * length / 2;
    grains.forEach((g, i) => {
      g.visible = stream.visible;
      g.position.set(0.0013 * Math.sin(phase * 6 + i * 7), -sign * length * ((phase + i / grains.length) % 1), 0);
    });
  }
  function advance(dt: number) {
    if (moving || left <= 0 || dt <= 0) return;
    left = Math.max(0, left - dt / GLASS_SECONDS);
    phase = (phase + dt * 6) % 1;
    pour();
  }
  // Roll about the post's midpoint, lifting both plates clear of the ledge.
  function turn(progress: number, lift: number, across = 0) {
    const wasMoving = moving;
    moving = progress > 0 && progress < 1;
    pivot.rotation.z = ((inverted ? 1 : 0) + progress) * Math.PI;
    pivot.position.set(across, waist + lift * 0.28, -lift * 0.065);
    if (progress === 1) { inverted = !inverted; left = 1 - left; }
    if (moving || wasMoving || progress === 1 || lastFill < 0) pour(true);
  }
  turn(0, 0);
  return { advance, turn, grip, pivot, get left() { return left; }, get inverted() { return inverted; } };
}
