// The falling water must scroll on screen while its meshes and camera stay in place.
import { Vec3, Mesh, Material } from './sceneApi';
import { G } from '../../../src/state';
import { lookOf } from '../../../src/engine/custom';
import { heldHour, holdHour } from '../../../src/game/clock';
import { holdAdaptation } from '../../../src/core/renderer';
import { canvasSize, drawFrame, type Canvas, type CanvasBox } from './light';
import { tileOf } from './hallGlow';
import type { Lab, Pictured } from './lab';
import type { LightsChecked } from './villageLights';

const PHASE_STEP = 0.29;
const LEAST_VISIBLE = 20;
// The grade varies by up to 0.025 with time even in a still scene. Leave room for 8-bit rounding too.
const ABOVE_GRAIN = 8 / 255;

function changedPixels(first: Canvas, next: Canvas): number {
  let changed = 0;
  for (let at = 0; at < first.pixels.length; at += 4) {
    if (Math.max(Math.abs(first.pixels[at] - next.pixels[at]),
      Math.abs(first.pixels[at + 1] - next.pixels[at + 1]),
      Math.abs(first.pixels[at + 2] - next.pixels[at + 2])) > ABOVE_GRAIN) changed++;
  }
  return changed;
}

/** Reads the curtains and the jets separately so motion in one cannot hide a frozen texture in the other. */
export async function fountainWaterFlows(lab: Lab, canary: boolean, film = false): Promise<LightsChecked> {
  const fountain = G.scene.getObjectByName('fountain');
  if (!fountain?.parent) throw new Error('lab: village: the fountain was not found');
  const falls = fountain.children.filter((node): node is Mesh => node instanceof Mesh
    && node.material instanceof Material && lookOf(node.material)?.shader.name === 'fountain-falling');
  if (falls.length !== 2) throw new Error('lab: village: expected the fountain curtain and jet meshes');

  const hour = heldHour();
  holdHour(12);
  await lab.step(2);
  const time = G.time;
  const camera = G.camera;
  const eye = camera.position.clone(), turn = camera.quaternion.clone();
  const hidden = [...fountain.parent.children.filter((node) => node !== fountain), ...fountain.children]
    .filter((node) => node.visible);
  const { width, height } = canvasSize();
  const box: CanvasBox = {
    left: Math.floor(width * 0.35), bottom: Math.floor(height * 0.3),
    width: Math.floor(width * 0.3), height: Math.floor(height * 0.4),
  };
  const lines: string[] = [];
  const problems: string[] = [];
  const moments: Pictured[] = [];
  holdAdaptation(true);
  try {
    if (film) {
      // Two full cycles of both scrolls (1.6 and 2.4 tiles/s) at 20 fps.
      camera.position.set(2.3, 3.9, 7.55);
      camera.lookAt(new Vec3(0, 1.3, 0));
      camera.updateMatrixWorld(true);
      for (let frame = 0; frame < 50; frame++) {
        G.time = time + frame / 20;
        G.arena.update(0, G.time);
        const tiles = [tileOf('fountain', drawFrame(lab))];
        moments.push({ label: `flow-${frame}`, tiles, notes: [] });
      }
    }
    camera.position.set(3.5, 2.4, 4.2);
    camera.lookAt(new Vec3(0, 1.25, 0));
    camera.updateMatrixWorld(true);
    for (const node of hidden) node.visible = false;
    for (const [index, mesh] of falls.entries()) {
      G.time = time;
      G.arena.update(0, G.time);
      drawFrame(lab, box);
      const withoutWater = drawFrame(lab, box);
      mesh.visible = true;
      const first = drawFrame(lab, box);
      G.time = canary ? time : time + PHASE_STEP;
      G.arena.update(0, G.time);
      const next = drawFrame(lab, box);
      mesh.visible = false;
      const visible = changedPixels(withoutWater, first);
      const changed = changedPixels(first, next);
      const label = index === 0 ? 'curtains' : 'jets';
      lines.push(`fountain ${label}: ${visible} visible pixels, ${changed} changed as time advanced`);
      if (visible < LEAST_VISIBLE) throw new Error(`lab: village: fountain ${label} were out of view`);
      if (changed < Math.max(4, visible * 0.01)) problems.push(`fountain ${label}: the water stood still`);
    }
  } finally {
    for (const node of hidden) node.visible = true;
    holdHour(hour);
    G.time = time;
    G.arena.update(0, G.time);
    camera.position.copy(eye);
    camera.quaternion.copy(turn);
    camera.updateMatrixWorld(true);
    holdAdaptation(false);
  }
  return { lines, problems: canary ? [] : problems, caught: canary ? problems.length === falls.length : null, moments };
}
