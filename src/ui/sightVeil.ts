// Limited Vision. The clearing moves through the mist. The clouds themselves move with the wind.
import { Attribute, Mesh, Node, RepeatWrapping, UnlitMaterial } from '../engine/api/index.ts';
import { plane } from '../engine/api/shapes/index.ts';
import { latticeFbm, smoothstep } from '../core/patterns';
import { canvasOf, ctx2d, textureFromCanvas } from '../core/textures';
import { viewMode } from '../core/renderer';
import { onWholeView, wholeView } from '../core/wholeView';
import { seenWithin } from '../core/sight';
import { mistCentre, mistRim, mistWisps, WIND } from '../core/mist';
import { G } from '../state';
import { outlineShooters } from './overlay/outline';

// Bend the noise back on itself in broad folds. The thick parts catch more light and the
// thin parts leave gaps for the bank below. All fields wrap, including the displacement.
function mistMap() {
  const size = 256, canvas = canvasOf(size, size), ctx = ctx2d(canvas);
  const pixels = ctx.createImageData(size, size), noise = latticeFbm(5, 6, 397, 5);
  const flowX = latticeFbm(3, 3, 410, 3), flowZ = latticeFbm(3, 3, 420, 3);
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const p = (j * size + i) * 4, u = i / size, v = j / size;
    const x = u + 0.24 * (flowX(u, v) - 0.5), z = v + 0.24 * (flowZ(u, v) - 0.5);
    const cloud = noise(x, z);
    const density = smoothstep(0.32, 0.72, cloud);
    const light = 49 + 75 * density + 54 * (cloud - noise(x + 0.024, z + 0.032));
    pixels.data[p] = light * 0.82;
    pixels.data[p + 1] = light;
    pixels.data[p + 2] = light * 1.12;
    pixels.data[p + 3] = 55 + 200 * smoothstep(0.29, 0.63, cloud);
  }
  ctx.putImageData(pixels, 0, 0);
  const map = textureFromCanvas(canvas);
  map.wrapS = map.wrapT = RepeatWrapping;
  return map;
}

// The engine darkens everything beyond sight. Keep the mist dimmer on the clear side
// or its lit edge traces a bright loop. Low banks roll further in than the higher veil.
type Row = [radius: number, alpha: number, light?: number, roll?: number, height?: number];
const blanket: Row[] = [
  [8, 1, 1.65], [1.3, 1, 1.65], [1.07, 0.92, 0.42], [0.71, 0.57, 0.38, 1], [0.38, 0, 0.38, 0.42],
];
const upper: Row[] = [
  [8, 1, 1.8], [3.1, 1, 1.8], [2.5, 1, 1.8], [1.95, 1, 1.8], [1.5, 1, 1.8],
  [1.12, 0.77, 0.46], [0.84, 0.49, 0.42, 0.65], [0.58, 0.21, 0.4, 0.9], [0.37, 0, 0.4, 0.3],
];
const foot: Row[] = [[1.55, 0], [1.1, 1], [0.8, 0.55, 1, 0.9], [0.43, 0, 1, 0.4]];
const wall = (reach: number, roll = 0): Row[] => [[reach, 1, 1, roll, 18], [reach, 1, 1, roll, -18]];

function build() {
  const root = new Node(), map = mistMap();
  root.name = 'Limited Vision';
  G.scene.add(root);

  // Bend a strip round the opening. From above its rows run out across the floor. In close views
  // they run up the banks. Keep the projected texture continuous across the join in either view.
  function layer(rows: Row[], y: number, opacity: number, wind: 0 | 1, wake: number) {
    const count = mistRim.length;
    const geo = plane(1, 1, count, rows.length - 1);
    const { position, uv } = geo.attributes;
    const color = new Attribute(new Float32Array(position.count * 4), 4);
    geo.setAttribute('color', color);
    const mesh = new Mesh(geo, new UnlitMaterial({
      map, transparent: true, fog: false, depthWrite: false, vertexColors: true, opacity,
    }));
    mesh.position.y = y;
    mesh.frustumCulled = false;
    mesh.renderOrder = -Math.round(10 * opacity);
    root.add(mesh);
    for (let row = 0; row < rows.length; row++) {
      const [, alpha, light = 1] = rows[row];
      for (let i = 0; i <= count; i++) color.setXYZW(row * (count + 1) + i, light, light, light, alpha);
    }

    return (visible: boolean, radius: number) => {
      mesh.visible = visible;
      if (!visible) return;
      const centre = mistCentre(), wisps = mistWisps();
      const ox = centre.x + wake * (wisps.x - centre.x), oz = centre.z + wake * (wisps.z - centre.z);
      mesh.position.x = ox;
      mesh.position.z = oz;
      const span = wind ? 14 : 26;
      const offsetX = ox - G.time * WIND[wind].x, offsetZ = oz - G.time * WIND[wind].z;
      for (let i = 0; i <= count; i++) {
        const ray = mistRim[i % count], reach = radius * ray.reach;
        // Two crossing swells arrive at each part of the bank at different times. Only the
        // translucent front moves in and out. The dense bank stays on the gameplay boundary.
        const px = centre.x + radius * ray.x, pz = centre.z + radius * ray.z;
        const swell = 0.11 * Math.sin(0.46 * px + 0.23 * pz - G.time * 1.34 + wind * 0.95)
          + 0.06 * Math.sin(0.28 * px - 0.71 * pz + G.time * 1.83 - wind * 0.6);
        for (let row = 0; row < rows.length; row++) {
          const index = row * (count + 1) + i;
          const [scale, , , roll = 0, height = 0] = rows[row];
          const drift = reach * roll * swell, distance = reach * scale + drift;
          position.setXYZ(index, ray.x * distance, height, ray.z * distance);
          // Carry some of the cloud with the fold while the wind continues across it.
          const x = ray.x * (distance - 0.65 * drift), z = ray.z * (distance - 0.65 * drift);
          const u = offsetX + x + height, v = offsetZ + z + (wind ? -height : height);
          if (wind) {
            // The faster wisps curl across the slower bank. Shear them in world space so
            // each fold rolls on after he stops, without turning with him or the camera.
            const curl = 0.47 * Math.sin(0.48 * (ox + x) - G.time * 0.69);
            const lift = 0.35 * Math.sin(0.41 * (oz + z) + G.time * 0.56);
            uv.setXY(index, 0.37 - (v + curl) / span, 0.24 + (u + lift) / span);
          } else uv.setXY(index, u / span, v / span);
        }
      }
      position.needsUpdate = true;
    };
  }
  const base = layer(blanket, 0.48, 1, 0, 0);
  const haze = layer(upper, 1.8, 0.8, 1, 0.65);
  const ground = layer(foot, 0.48, 0.7, 1, 0.35);
  const bank = layer(wall(1.04), 0, 1, 0, 0);
  const veil = layer(wall(0.87, 0.45), 0, 0.46, 1, 0.55);
  const thin = layer(wall(0.69, 0.75), 0, 0.16, 0, 1);
  function place(top: boolean, radius: number) {
    base(top, radius);
    haze(top, radius);
    ground(!top, radius);
    bank(!top, radius);
    veil(!top, radius);
    thin(!top, radius);
  }
  return { root, place };
}

let mist: ReturnType<typeof build> | undefined;
const shooters: Node[] = [];

/** Also called when photo mode takes or returns a frozen view. */
export function placeMist(): void {
  const radius = seenWithin();
  if (radius === null || !G.player) {
    if (mist) mist.root.visible = false;
    if (shooters.length) {
      shooters.length = 0;
      outlineShooters(shooters);
    }
    return;
  }
  const { root, place } = mist ??= build();
  root.visible = !wholeView();
  if (root.visible) place(viewMode() === 'top', radius);
  shooters.length = 0;
  for (const foe of G.enemies) {
    if (foe.ally || !foe.hasRig) continue;
    const beyond = root.visible && foe.inMist;
    foe.obj.visible = !beyond || foe.revealedShooter;
    if (beyond && foe.revealedShooter) shooters.push(foe.obj);
  }
  outlineShooters(shooters);
}

onWholeView(placeMist);
