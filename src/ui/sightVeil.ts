// Limited Vision. The clearing moves through the mist. The clouds themselves move with the wind.
import { Attribute, Mesh, Node, RepeatWrapping, UnlitMaterial } from '../engine/api/index.ts';
import { plane } from '../engine/api/shapes/index.ts';
import { latticeFbm } from '../core/patterns';
import { canvasOf, ctx2d, textureFromCanvas } from '../core/textures';
import { viewMode } from '../core/renderer';
import { onWholeView, wholeView } from '../core/wholeView';
import { seenWithin } from '../core/sight';
import { mistCentre, mistRim, mistWisps, WIND } from '../core/mist';
import { G } from '../state';
import { outlineShooters } from './overlay/outline';

// One seamless tile. The vertex alpha supplies the clearing, so the map never has to follow him.
function mistMap() {
  const size = 256, canvas = canvasOf(size, size), ctx = ctx2d(canvas);
  const pixels = ctx.createImageData(size, size), noise = latticeFbm(6, 6, 397, 5);
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const p = (j * size + i) * 4;
    const cloud = noise(i / size, j / size) - 0.5;
    const light = 92 + 107 * cloud;
    pixels.data[p] = light * 0.79;
    pixels.data[p + 1] = light;
    pixels.data[p + 2] = light * 1.15;
    pixels.data[p + 3] = 230 + 115 * cloud;
  }
  ctx.putImageData(pixels, 0, 0);
  const map = textureFromCanvas(canvas);
  map.wrapS = map.wrapT = RepeatWrapping;
  return map;
}

// Across each bank, from the outside in. Its last wisps reach into the clearing.
type Row = [radius: number, alpha: number, height?: number];
const blanket: Row[] = [[8, 1], [1.07, 1], [0.91, 0.68], [0.74, 0.19], [0.59, 0]];
const foot: Row[] = [[1.48, 0], [1.08, 1], [0.9, 0.67], [0.69, 0.14], [0.56, 0]];
const wall = (reach: number): Row[] => [[reach, 1, 18], [reach, 1, -18]];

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
    const color = new Attribute(new Float32Array(position.count * 4).fill(1), 4);
    geo.setAttribute('color', color);
    const mesh = new Mesh(geo, new UnlitMaterial({
      map, transparent: true, fog: false, depthWrite: false, vertexColors: true, opacity,
    }));
    mesh.position.y = y;
    mesh.frustumCulled = false;
    mesh.renderOrder = -Math.round(10 * opacity);
    root.add(mesh);
    for (let row = 0; row < rows.length; row++) {
      for (let i = 0; i <= count; i++) color.setW(row * (count + 1) + i, rows[row][1]);
    }

    return (visible: boolean, radius: number) => {
      mesh.visible = visible;
      if (!visible) return;
      const centre = mistCentre(), wisps = mistWisps();
      const ox = centre.x + wake * (wisps.x - centre.x), oz = centre.z + wake * (wisps.z - centre.z);
      mesh.position.x = ox;
      mesh.position.z = oz;
      const span = wind ? 13 : 24;
      const offsetX = ox - G.time * WIND[wind].x, offsetZ = oz - G.time * WIND[wind].z;
      for (let row = 0; row < rows.length; row++) {
        const height = rows[row][2] ?? 0;
        for (let i = 0; i <= count; i++) {
          const index = row * (count + 1) + i;
          const ray = mistRim[i % count], distance = radius * ray.reach * rows[row][0];
          const x = ray.x * distance, z = ray.z * distance;
          position.setXYZ(index, x, height, z);
          uv.setXY(index, (offsetX + x + height) / span, (offsetZ + z + (wind ? -height : height)) / span);
        }
      }
      position.needsUpdate = true;
    };
  }
  const base = layer(blanket, 0.48, 1, 0, 0);
  const haze = layer(blanket, 1.8, 0.63, 1, 0.65);
  const ground = layer(foot, 0.48, 0.7, 1, 0.35);
  const bank = layer(wall(1.04), 0, 1, 0, 0);
  const veil = layer(wall(0.87), 0, 0.46, 1, 0.55);
  const thin = layer(wall(0.69), 0, 0.16, 0, 1);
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
