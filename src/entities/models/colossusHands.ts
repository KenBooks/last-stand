// Molten Grip and Faultbreaker share the Warrior's own hand rig. The plates are
// rigid in the local space of each phalanx, all sixteen bones in one draw.
import { floats, Geometry, Mat4, Quat, Skeleton, SkinnedMesh, type Material } from '../../engine/api/index.ts';
import { canvasOf, ctx2d, textureFromCanvas } from '../../core/textures';
import { clamp, smooth } from '../../util';
import { shut, strainHand, type Hand } from './hands';

// Across the top, the back of the gauntlet and the palm unwrap in one turn.
// The bottom strip supplies the bevels, copper collars and exposed hot joints.
function paint() {
  const canvas = canvasOf(512, 256), ctx = ctx2d(canvas);
  const grad = ctx.createLinearGradient(0, 0, 0, 224);
  for (const [v, c] of [[0, '#170918'], [0.22, '#32192e'], [0.44, '#110a19'],
    [0.69, '#241329'], [0.93, '#63200e'], [1, '#ff7407']] as const) grad.addColorStop(v, c);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 224);
  // A hot Y-shaped split in the palm and forks across the backs of the knuckles.
  for (const x of [128, 384]) {
    const hot = ctx.createRadialGradient(x, 133, 2, x, 133, x === 384 ? 104 : 70);
    hot.addColorStop(0, '#ff9d15'); hot.addColorStop(0.38, x === 384 ? '#ff480080' : '#ff480038'); hot.addColorStop(1, '#d2190000');
    ctx.fillStyle = hot;
    ctx.fillRect(x - 112, 0, 224, 224);
    for (const [width, colour] of [[23, '#ff440036'], [11, '#ff4b0070'], [5, '#ff7007'], [2, '#ffcf55']] as const) {
      ctx.lineWidth = width;
      ctx.strokeStyle = colour;
      ctx.beginPath();
      ctx.moveTo(x - 17, 225); ctx.lineTo(x - 9, 169); ctx.lineTo(x, 133);
      ctx.lineTo(x - 34, 95); ctx.lineTo(x - 36, 62); ctx.lineTo(x - 78, 24);
      ctx.moveTo(x, 133); ctx.lineTo(x + 12, 116); ctx.lineTo(x + 56, 98); ctx.lineTo(x + 81, 46);
      ctx.moveTo(x + 12, 116); ctx.lineTo(x + 10, 86); ctx.lineTo(x + 28, 56);
      ctx.moveTo(x - 9, 169); ctx.lineTo(x + 39, 175); ctx.lineTo(x + 72, 210);
      ctx.stroke();
    }
  }
  const heat = ctx.createLinearGradient(0, 0, 512, 0);
  for (const [u, c] of [[0, '#0d0514'], [0.15, '#231431'], [0.23, '#543766'], [0.28, '#9b789a'], [0.32, '#6a290e'],
    [0.5, '#bc6312'], [0.64, '#b71e00'], [0.81, '#ff5902'], [1, '#ffdf74']] as const) heat.addColorStop(u, c);
  ctx.fillStyle = heat;
  ctx.fillRect(0, 224, 512, 32);
  return textureFromCanvas(canvas);
}

let skin: ReturnType<typeof paint> | undefined;
export const gauntletSkin = () => skin ??= paint();

type Row = [down: number, width: number, depth: number, heat?: number | 'knuckle'];
const shapes = new Map<number, Geometry>();
function shape(hand: Hand): Geometry {
  const cached = shapes.get(hand.s);
  if (cached) return cached;
  const points: number[] = [], uv: number[] = [], bones: number[] = [], weights: number[] = [];
  // Dimensions in millimetres. Each folded lip dips over the next joint.
  function plate(bone: number, rows: Row[], dip: number, tip = 0) {
    const n = bone ? 8 : 12;
    const bottom = rows[rows.length - 1][0];
    for (let i = 1; i < rows.length; i++) {
      const heat = rows[i][3];
      for (let j = 0; j < n; j++) {
        const facet = Math.cos((j + 0.5) * 2 * Math.PI / n);
        const vertex = (r: number, k: number) => {
          const [down, w, d] = rows[r], angle = k * Math.PI * 2 / n;
          const z = Math.sin(angle), x = Math.cos(angle), t = Math.max(0, down / bottom);
          const y = -down - dip * Math.abs(z) ** 5 * t;
          points.push(w * x / 1000, y / 1000, (d * z - tip * t * t) / 1000);
          if (heat === undefined) uv.push(k / n, 0.98 - 0.84 * t);
          else if (heat === 'knuckle') {
            // Hairline splits crossing the knuckle, shifted between neighbouring fingers.
            const across = j < n / 2 ? k : n - k;
            uv.push(across / n * 0.57 + 0.07 + (bone % 4) * 0.026, r === i ? 0.37 : 0.79);
          } else uv.push(clamp(heat + 0.075 * facet + (r === i ? 0.04 : -0.04), 0.01, 0.99), 0.06);
          bones.push(bone, 0, 0, 0);
          weights.push(1, 0, 0, 0);
        };
        vertex(i - 1, j); vertex(i - 1, j + 1); vertex(i, j);
        vertex(i, j); vertex(i - 1, j + 1); vertex(i, j + 1);
      }
    }
  }
  plate(0, [[-8, 0, 0], [-6, 44, 34, 0.25], [25, 56, 38], [58, 63, 40], [83, 59, 34],
    [90, 57, 31, 0.42], [96, 52, 25, 0.84], [101, 0, 0, 0.68]], 6);
  plate(0, [[-23, 0, 0], [-22, 68, 58, 0.26], [-16, 73, 63, 0.44],
    [5, 67, 53], [10, 68, 54, 0.44], [13, 64, 49, 0.74], [16, 48, 36, 0.88]], 23);
  for (const [digit, finger] of [...hand.f, hand.thumb].entries()) {
    for (let part = 0; part < 3; part++) {
      const bone = 1 + digit * 3 + part, len = finger.len[part] * 1000;
      const w = (digit === 4 ? 17.4 : digit === 3 ? 11.8 : 13.4) * (1 - part * 0.065);
      const d = w * (part === 0 ? 1.55 : 1.28);
      const end = part === 2;
      plate(bone, [[-10, 0, 0], [-7, w * 0.8, d * 0.74, 0.74], [-4, w, d, 0.38],
        [len * 0.1, w * 1.04, d * 1.12, 0.2], [len * 0.57, w * 0.92, d * 0.89, 'knuckle'],
        [len * 0.7, w, d * 0.97, 0.18], [len * 0.75, w * 0.98, d * 0.91, 0.44],
        [len * 0.83, w * 0.87, d * 0.76, 0.85], [len, w * 0.77, d * 0.68, end ? 0.19 : 0.57],
        [len + (end ? 13 : 7), 0, 0, end ? 0.14 : 0.83]], part === 0 ? 8 : 5, end ? 12 : 0);
    }
  }
  const g = new Geometry();
  g.setAttribute('position', floats(points, 3));
  g.setAttribute('uv', floats(uv, 2));
  g.setAttribute('skinIndex', floats(bones, 4));
  g.setAttribute('skinWeight', floats(weights, 4));
  g.computeVertexNormals();
  shapes.set(hand.s, g);
  return g;
}

export function gauntlet(hand: Hand, material: Material): SkinnedMesh {
  const mesh = new SkinnedMesh(shape(hand), material);
  // The hand's skin is bound in a sculpted pose. These plates already have
  // joint-local coordinates so their inverse binds are identities.
  const bones = hand.skin.skeleton.bones;
  mesh.bind(new Skeleton(bones, bones.map(() => new Mat4())), new Mat4());
  mesh.name = 'Colossus gauntlet';
  mesh.userData.shared = mesh.userData.drawsAlone = true;
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  mesh.visible = false;
  hand.vis.add(mesh);
  return mesh;
}

// The right fist opens on the reach, closes on contact, then lets go on the
// throw. Keep the wrist roll that the existing punch chose in both views.
const closed = Array.from({ length: 16 }, () => new Quat());
export function reachForGrip(hand: Hand, phase: number, eyes: boolean): void {
  const peak = (at: number, width: number) => smooth(clamp(1 - Math.abs(phase - at) / width, 0, 1));
  const spread = peak(0.26, 0.15) + peak(0.8, 0.16);
  if (spread <= 0) return;
  const bones = hand.skin.skeleton.bones;
  for (let i = 0; i < bones.length; i++) closed[i].copy(bones[i].quaternion);
  // The closed sculpt fills the space between curled fingers. It must come
  // out as they spread or that filler sticks through the molten palm.
  shut(hand, false);
  strainHand(hand, 0.83, 0.75);
  hand.thumb.j[0].rotation.z += 0.3;
  hand.thumb.j[1].rotation.x += 0.5;
  hand.thumb.j[2].rotation.x += 0.55;
  hand.f[0].j[1].rotation.x += 0.4;
  hand.f[0].j[2].rotation.x += 0.3;
  hand.vis.quaternion.copy(closed[0]);
  if (!eyes) hand.vis.rotateX(-0.78 * spread);
  for (let i = 1; i < bones.length; i++) bones[i].quaternion.slerp(closed[i], 1 - spread);
}
