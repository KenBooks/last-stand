// Limited Vision. Layer cool mist over the engine's sight fog, tested against the world's depth.
// From above we look through a hole in a blanket. Close to the ground we look through banks of mist.
import { BackSide, Mesh, Node, UnlitMaterial } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { latticeFbm, smoothstep } from '../core/patterns';
import { canvasOf, ctx2d, textureFromCanvas } from '../core/textures';
import { viewMode } from '../core/renderer';
import { onWholeView, wholeView } from '../core/wholeView';
import { seenWithin } from '../core/sight';
import { mistCentre, mistEdge, mistTurn, mistWisps } from '../core/mist';
import { G } from '../state';
import { outlineShooters } from './overlay/outline';

// Keep the edges past the corners of the widest overhead view even as the layers rotate.
const SPAN = 14;

// Two small maps, made once.
function mistMap(round: boolean, ground = false) {
  const size = round && !ground ? 512 : 256, height = round ? size : 96;
  const canvas = canvasOf(size, height), ctx = ctx2d(canvas);
  const pixels = ctx.createImageData(size, height), noise = latticeFbm(18, round ? 18 : 14, 397);
  for (let j = 0; j < height; j++) for (let i = 0; i < size; i++) {
    const u = i / size, v = j / height, p = (j * size + i) * 4;
    const d = round ? Math.hypot(u - 0.5, v - 0.5) * (ground ? 4 : SPAN) / mistEdge(Math.atan2(v - 0.5, u - 0.5)) : 0;
    const cloud = noise(u, v) - 0.5;
    const light = 99 + 94 * cloud + (round ? 0 : 28 * (0.5 - v));
    pixels.data[p] = light * 0.79;
    pixels.data[p + 1] = light;
    pixels.data[p + 2] = light * 1.13;
    const alpha = round ? smoothstep(0.56, 1.08, d + 0.41 * cloud) : 0.92 + 0.16 * cloud;
    pixels.data[p + 3] = 255 * alpha * (ground ? 1 - smoothstep(0.94, 1.43, d) : 1);
  }
  ctx.putImageData(pixels, 0, 0);
  return textureFromCanvas(canvas);
}

function build() {
  const root = new Node(), low = new Node(), high = new Node();
  root.name = 'Limited Vision';
  root.add(low, high);
  const bank = mistMap(false), blanket = mistMap(true);
  const wall = shapes.cylinder(1, 1, 1, 192, 1, true);
  const p = wall.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), scale = mistEdge(Math.atan2(z, x));
    p.setXYZ(i, x * scale, p.getY(i), z * scale);
  }
  const plane = shapes.plane(SPAN, SPAN).rotateX(-Math.PI / 2);
  for (const [radius, opacity] of [[1.04, 1], [0.88, 0.42], [0.68, 0.16]]) {
    const m = new UnlitMaterial({ map: bank, transparent: true, fog: false, depthWrite: false, opacity, side: BackSide });
    const layer = new Mesh(wall, m);
    layer.scale.set(radius, 36, radius);
    layer.renderOrder = -Math.round(radius * 10);
    low.add(layer);
  }
  for (const [y, opacity] of [[0.48, 0.92], [1.55, 0.72], [3, 0.37]]) {
    const layer = new Mesh(plane, new UnlitMaterial({ map: blanket, transparent: true, fog: false, depthWrite: false, opacity }));
    layer.position.y = y;
    high.add(layer);
  }
  // Feather the foot of the banks. A full plane would run through the scenery at the horizon.
  const foot = new Mesh(plane, new UnlitMaterial({
    map: mistMap(true, true), transparent: true, fog: false, depthWrite: false, opacity: 0.7,
  }));
  foot.position.y = 0.48;
  foot.scale.set(4 / SPAN, 1, 4 / SPAN);
  foot.renderOrder = -12;
  low.add(foot);
  G.scene.add(root);
  return { root, low, high };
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
  const { root, low, high } = mist ??= build();
  root.visible = !wholeView();
  const centre = mistCentre(), wisps = mistWisps();
  root.position.set(centre.x, 0, centre.z);
  root.scale.set(radius, 1, radius);
  root.rotation.y = mistTurn();
  high.visible = viewMode() === 'top';
  low.visible = !high.visible;
  const layers = (high.visible ? high : low).children;
  // The opaque bank stays on the visibility boundary. Offset the translucent layers in
  // the rotating bank's local space so each passes a patch of ground at a different time.
  const dx = (wisps.x - centre.x) / radius, dz = (wisps.z - centre.z) / radius;
  const c = Math.cos(mistTurn()), s = Math.sin(mistTurn());
  for (let i = 1; i < layers.length; i++) {
    const share = i === 1 ? 0.55 : i === 2 ? 1 : 0.35;
    layers[i].position.x = (dx * c - dz * s) * share;
    layers[i].position.z = (dx * s + dz * c) * share;
    layers[i].rotation.y = 0.16 * Math.sin(0.4 * G.time + i * 3);
  }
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
