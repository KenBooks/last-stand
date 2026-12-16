// npm run lab -- heropick --silhouettes --boot high --screen 1920x1080@1
// Render the actual hall models flat in the studio, then follow every boundary of the resulting
// masks (including gaps between arms and torso). Keep the projection relative to the plinth.
import { hallHeroes, hallPlinth, hallReady, hallShot } from '../../../src/game/hall';
import { CLASS_IDS } from '../../../src/data/classes';
import { PerspectiveCamera, World } from './sceneApi';
import { maskOf, type Mask } from './hoodOpening';
import { realWait, type Lab, type Report } from './lab';

type Point = [number, number];

/** Keep deviations of at least one output pixel, dropping the raster's stairsteps. */
function simplify(points: Point[], start: number, end: number, out: Point[]): void {
  const [x, y] = points[start], dx = points[end][0] - x, dy = points[end][1] - y;
  let furthest = start, distance = 1;
  for (let i = start + 1; i < end; i++) {
    const a = points[i][0] - x, b = points[i][1] - y;
    const t = Math.max(0, Math.min(1, (a * dx + b * dy) / (dx * dx + dy * dy || 1)));
    const d = (a - t * dx) ** 2 + (b - t * dy) ** 2;
    if (d > distance) { distance = d; furthest = i; }
  }
  if (furthest === start) out.push(points[start]);
  else {
    simplify(points, start, furthest, out);
    simplify(points, furthest, end, out);
  }
}

function trace({ covered, width, height }: Mask, foot: number, scale: number): string {
  const stride = width + 1;
  const edges = new Map<number, number[]>();
  const add = (from: number, to: number) => {
    const next = edges.get(from);
    if (next) next.push(to); else edges.set(from, [to]);
  };
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (!covered(x, y)) continue;
    if (!x || !y || x === width - 1 || y === height - 1) throw new Error('lab: clipped hero mask');
    const p = y * stride + x;
    if (!covered(x, y - 1)) add(p, p + 1);
    if (!covered(x + 1, y)) add(p + 1, p + 1 + stride);
    if (!covered(x, y + 1)) add(p + 1 + stride, p + stride);
    if (!covered(x - 1, y)) add(p + stride, p);
  }
  let path = '';
  for (const start of edges.keys()) {
    let i = start;
    const ring: Point[] = [], kept: Point[] = [];
    do {
      ring.push([Math.round((i % stride - width / 2) * scale), Math.round((Math.floor(i / stride) - foot) * scale)]);
      const exits = edges.get(i)!;
      const next = exits.pop()!;
      if (!exits.length) edges.delete(i);
      i = next;
    } while (i !== start);
    if (ring.length < 16) continue;
    ring.push(ring[0]);
    simplify(ring, 0, ring.length - 1, kept);
    if (kept.length >= 3) path += 'M' + kept.map(([x, y]) => x + ' ' + y).join(' ') + 'Z';
  }
  return path;
}

/** Compare the simplified path, filled as the game fills it, against the engine's source pixels. */
function overlap(mask: Mask, path: string, foot: number, scale: number, canary: boolean): number {
  const { width, height, covered } = mask;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const c = canvas.getContext('2d')!;
  c.translate(width * (canary ? 0.7 : 0.5), foot);
  c.scale(1 / scale, 1 / scale);
  c.fill(new Path2D(path), 'evenodd');
  const pixels = c.getImageData(0, 0, width, height).data;
  let both = 0, either = 0;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const original = covered(x, y), copy = pixels[(y * width + x) * 4 + 3] >= 128;
    if (original || copy) either++;
    if (original && copy) both++;
  }
  if (either < width * height * 0.04) throw new Error('lab: empty hero mask');
  return both / either;
}

export async function traceHeroes(lab: Lab, canary: boolean): Promise<Report & { contours: string }> {
  for (let i = 0; i < 900 && !hallReady(); i++) { await lab.step(1); await realWait(4); }
  if (hallHeroes().length !== CLASS_IDS.length) throw new Error('lab: incomplete row for hero contours');
  const lines: string[] = [], problems: string[] = [], shapes: string[] = [];
  const shot = hallShot();
  for (const [i, { id, player }] of hallHeroes().entries()) {
    const scene = new World(), camera = new PerspectiveCamera(shot.fov + 5, 1, 0.01, 50);
    const base = hallPlinth(i);
    const shift = base.clone().sub(hallPlinth(0));
    camera.position.copy(shot.pos).add(shift);
    camera.lookAt(shot.look.clone().add(shift));
    camera.updateMatrixWorld();
    const parent = player.obj.parent!;
    player.heroAsOne.pause();
    scene.add(player.obj);
    try {
      const mask = await maskOf(lab, scene, camera, () => true, []);
      const y = (up: number) => (1 - base.clone().setY(base.y + up).project(camera).y) * mask.height / 2;
      const foot = y(0), scale = 512 / (foot - y(2));
      const path = trace(mask, foot, scale);
      const score = overlap(mask, path, foot, scale, canary);
      const line = id + ' silhouette overlap ' + (100 * score).toFixed(2) + '%, ' + path.length + ' characters';
      lines.push(line);
      if ((score < 0.96) !== canary) problems.push(line);
      shapes.push('  ' + id + ": '" + path + "',");
    } finally {
      parent.add(player.obj);
      player.heroAsOne.resume();
    }
  }
  const contours = [
    '// First-visit plinth poses, 512 units per two metres, origin at the feet.',
    '// npm run lab -- heropick --silhouettes --boot high --screen 1920x1080@1',
    'export const HERO_CONTOURS: Record<string, string> = {', ...shapes, '};', '',
  ].join('\n');
  return { text: lines.join('\n'), problems, contours };
}
