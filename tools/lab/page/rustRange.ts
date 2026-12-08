// `lab rustcheck`'s draw range: a mesh whose draw range alone is changed is drawn as its range says, read off the
// engine's frame by the triangles it drew (#1275). The bridge wrote a mesh's draws again only as its geometry's
// version, its material or its flags moved, never for its range alone: the stash's coins, set to none under the shut
// lid, were drawn every one, 56,448 triangles, wherever the chest was in view. Its canary writes a range's numbers
// without a word to the geometry, as every range was told before: the engine must still draw it as it was.
import { LitMaterial, Mesh, Vec3, shapes } from './sceneApi.ts';
import type { Lab } from './lab';
import { G } from '../../../src/state';
import { RUST } from '../../../src/engine';
import { type Checked, failed, passed } from './rustPixels';

/** the sphere drawn: its radius (m), how far before the camera it stands (m), its segments round and down */
const BALL = { radius: 1, ahead: 6, round: 48, down: 24 };
/** the share of its triangles the range keeps */
const KEPT_SHARE = 1 / 3;
/** how many triangles the frame's count may wander between two frames of the same view */
const WANDER = 64;

/** The triangles the engine drew in the frame stepped now. */
async function trianglesNow(lab: Lab): Promise<number> {
  await lab.step(2);
  const stats = RUST.bridge?.stats;
  if (!stats) throw new Error('lab: rustcheck: the engine is not drawing');
  return stats.triangles;
}

/** A ball of its own colour before the camera, shown in the world, casting nothing. */
function ballBeforeTheCamera(): Mesh {
  const geometry = shapes.sphere(BALL.radius, BALL.round, BALL.down);
  const ball = new Mesh(geometry, new LitMaterial({ color: 0xff00ff }));
  const ahead = new Vec3();
  G.camera.getWorldDirection(ahead);
  ball.position.copy(G.camera.getWorldPosition(new Vec3())).addScaledVector(ahead, BALL.ahead);
  ball.castShadow = false;
  ball.frustumCulled = false;
  G.scene.add(ball);
  return ball;
}

/** What the frame drew of `ball` past `without`, the frame without it. */
async function drawnOf(lab: Lab, without: number): Promise<number> {
  return (await trianglesNow(lab)) - without;
}

/**
 * A draw range set alone reaches the engine: a ball drawn whole, at a third, at none and whole again, each read off
 * the frame's triangles; then its range's numbers written with no word to it, which must not.
 */
export async function rangeReachesTheEngine(lab: Lab): Promise<Checked> {
  const without = await trianglesNow(lab);
  const ball = ballBeforeTheCamera();
  const geometry = ball.geometry;
  const indices = geometry.index!.count;
  const whole = indices / 3;
  const keptIndices = Math.round(whole * KEPT_SHARE) * 3;
  try {
    const drawnWhole = await drawnOf(lab, without);
    geometry.setDrawRange(0, keptIndices);
    const drawnKept = await drawnOf(lab, without);
    geometry.setDrawRange(0, 0);
    const drawnNone = await drawnOf(lab, without);
    geometry.setDrawRange(0, Infinity);
    const drawnAgain = await drawnOf(lab, without);
    // (the canary: the range's numbers written as a field, the geometry told nothing)
    geometry.drawRange.count = keptIndices;
    const drawnUntold = await drawnOf(lab, without);
    const near = (drawn: number, asked: number): boolean => Math.abs(drawn - asked) <= WANDER;
    const line = `a ball of ${whole} triangles drawn by its range alone: whole ${drawnWhole}, `
      + `a third ${drawnKept}, none ${drawnNone}, whole again ${drawnAgain}; `
      + `the canary, its range written untold: ${drawnUntold}`;
    if (!near(drawnWhole, whole)) return failed(`${line}: drawn whole it isn't counted, the check reads nothing`);
    const asked = keptIndices / 3;
    if (!near(drawnKept, asked) || !near(drawnNone, 0) || !near(drawnAgain, whole)) {
      return failed(`${line}: a range set alone never reached the engine`);
    }
    if (near(drawnUntold, asked)) return failed(`${line}: the canary, a range never told, was drawn as told`);
    return passed(line);
  } finally {
    G.scene.remove(ball);
    geometry.dispose();
    (ball.material as LitMaterial).dispose();
  }
}
