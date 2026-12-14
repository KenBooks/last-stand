// Odo's face builds on the ranger's worker sculpt. Keep the eye sockets on their pivots and the ears on the skull.
import { Geometry, Mesh, Vec3, mergeGeometries } from '../../engine/api/index.ts';
import { clamp, mulberry, smooth } from '../../util';
import { hairCard, HEAD_MM, toGroup, type Head } from './head';

const fall = (d: number, r: number) => Math.exp(-((d / r) ** 2));

/** Broader cheeks, a rounded nose, smile at the corners of his mouth. Move the beard and its rooted tufts with it. */
function shape(part: Mesh): void {
  const g = part.geometry.clone();
  g.userData = { ...g.userData, shared: false };
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / HEAD_MM, y = p.getY(i) / HEAD_MM, z = p.getZ(i) / HEAD_MM;
    if (y >= 105 || z < 10) continue;
    const front = smooth(clamp((z - 10) / 45, 0, 1)) * smooth(clamp((105 - y) / 16, 0, 1));
    const cheek = fall(Math.abs(x) - 44, 23) * fall(y - 75, 32);
    const nose = fall(x, 14) * fall(y - 83, 14) * smooth(clamp((z - 80) / 16, 0, 1));
    const smile = fall(Math.abs(x) - 24, 13) * fall(y - 44, 12);
    p.setXYZ(i, HEAD_MM * x * (1 + front * (0.12 * cheek + 0.26 * nose + 0.07 * smile)),
      HEAD_MM * (y + front * (4.8 * smile - 2 * nose)), HEAD_MM * (z + front * (5 * cheek + 4 * nose)));
  }
  g.computeVertexNormals();
  if (g.boundingBox) g.computeBoundingBox();
  g.computeBoundingSphere();
  part.geometry = g;
}

/** Brush out from the part under his nose and curl back up over each cheek. The lighter locks are interleaved
 * with dark ones so a silver whisker breaks the outline without a solid stripe through the beard. */
export function* groomOdo(head: Head): Generator<void> {
  for (const part of [head.face, ...head.beards]) {
    shape(part);
    yield;
  }
  const rng = mulberry(8123);
  const locks: Geometry[] = [];
  const centre = toGroup(0, 60, 12);
  for (const s of [-1, 1]) {
    const at = (x: number, y: number, z: number) => toGroup(s * x, y, z);
    for (let i = 0; i < 46; i++) {
      const t = rng(), d = rng() * 3, lift = rng() * 5, reach = rng() * 7;
      const points = [
        at(1 + 4 * t, 61 - t * 4, 96),
        at(5 + 6 * t, 60 - t * 5, 105 + d),
        at(14 + 5 * t, 56 - t * 6, 109 + d),
        at(24, 52 - t * 6, 107 + d),
        at(34 + reach, 50 - t * 7, 99 + d),
        at(45 + reach, 52 + lift - t * 5, 87 + d),
        at(49 + reach, 60 + lift - t * 4, 80 + d),
      ];
      const shade = (i % 9 === 0 ? 13 : 3) + rng() * 3;
      const width = i % 9 === 0 ? 0.0014 : 0.0032;
      locks.push(hairCard(points, u => width * Math.sin(Math.PI * u) ** 0.65, centre, 12, s * 0.3,
        u => shade * (0.65 + u), (_, n) => n.set(0, 0, 1)));
    }
    yield;
    // Short, wavy locks following the jaw down into a rounded, two-lobed chin.
    for (let i = 0; i < 108; i++) {
      const k = rng(), a = k * 1.44, x = 66 * Math.sin(a), z = 34 + 69 * Math.cos(a);
      const y = 22 + 41 * k + rng() * 9, end = -29 + 52 * k ** 2 + rng() * 8;
      const wave = rng() * 6 - 3, depth = rng() * 5;
      const points = [
        at(x * 0.9, y, z - 8),
        at(x + wave, y * 0.67, z + depth),
        at(x + 2, y * 0.35, z + depth + 3),
        at(0.87 * x + 3 - wave, end + 10, z + depth - 2),
        at(0.69 * x + 6, end, z - 8 + depth),
      ];
      const shade = (i % 8 === 0 ? 16 : 2) + rng() * 3;
      const width = i % 8 === 0 ? 0.002 : 0.006;
      locks.push(hairCard(points, u => width * (1 - 0.96 * u) * Math.min(1, 4 * u), centre, 6, wave * 0.23,
        u => shade * (0.5 + u * 0.8)));
    }
    yield;
    // Raised outer brows. The roots run from the bridge towards the temples.
    for (let i = 0; i < 24; i++) {
      const y = 130 + rng() * 5, r = rng() * 3;
      const points = [at(10, y - 3, 84), at(21, y + 1, 93 + r), at(36, y + 3 + s, 89 + r),
        at(48, y + 1, 80 + r), at(57, y - 3, 64)];
      locks.push(hairCard(points, u => 0.005 * (1 - u * u), centre, 6, 0.2, () => i % 8 ? 1.7 : 9));
    }
    yield;
  }
  const hair = new Mesh(mergeGeometries(locks), head.beards[1].material);
  hair.name = 'odo whiskers';
  head.group.add(hair);
}
