// Follow one actual Rift Witch projectile from the wind-up to the end of its flight.
import type { Lab } from './lab';
import type { BoltTake } from './commands/boltswat';
import { Vec3 } from './sceneApi.ts';
import { G } from '../../../src/state';
import { render, showPanels, showOverlays } from '../../../src/core/renderer';
import { canvasOf, readOpaque } from './pixels';

function shot(lab: Lab, close: boolean): string {
  const c = G.camera, pos = c.position.clone(), q = c.quaternion.clone(), fov = c.fov;
  const drawing = lab.drawing;
  try {
    lab.drawing = true;
    c.position.set(close ? -4.4 : 0, close ? 2.15 : 4.1, close ? 5.6 : 11.4);
    c.fov = close ? 52 : 37;
    c.updateProjectionMatrix();
    c.lookAt(new Vec3(close ? -1.95 : 0, 1, 3));
    c.updateMatrixWorld(true);
    showPanels(false);
    showOverlays(false);
    render();
    return canvasOf(readOpaque({ left: 0, top: 0, width: innerWidth, height: innerHeight })).toDataURL('image/jpeg', 0.94);
  } finally {
    c.position.copy(pos);
    c.quaternion.copy(q);
    c.fov = fov;
    c.updateProjectionMatrix();
    c.updateMatrixWorld(true);
    lab.drawing = drawing;
    showPanels(true);
    showOverlays(true);
  }
}

export async function recordBolt(lab: Lab, options: BoltTake) {
  await lab.setup({ gear: options.canary ? 'oneHanded' : 'bare', at: [-3.8, 3], facing: Math.PI / 2 });
  window.__labSeed(982);
  const caster = lab.spawnFoe('witch', new Vec3(3.8, 0, 3));
  caster.cd = 0;
  await lab.until(() => !caster.spawning, 120, 'witch never appeared');
  const life = caster.life, start = G.time;
  let bolt: (typeof G.projectiles)[number] | undefined;
  let cast = -1, turn = -1, hit = -1;
  const frames: string[] = [], problems: string[] = [];
  for (let i = 0; i < 175; i++) {
    await lab.step(1);
    if (!bolt) {
      bolt = G.projectiles.find(p => p.shooter === caster && p.hostile);
      if (bolt) cast = i;
    }
    if (bolt && !bolt.hostile && turn < 0) turn = i;
    if (caster.life < life && hit < 0) hit = i;
    frames.push(options.film || i === 20 || i === cast || i === turn || i === hit ? shot(lab, options.close) : '');
  }
  if (!bolt) problems.push('no hostile bolt');
  if (options.canary ? turn >= 0 || hit >= 0 : turn <= cast || hit <= turn) problems.push('unexpected return or impact');
  const text = JSON.stringify({ cast, turn, hit, life, remaining: caster.life, frenzy: lab.player.frenzy,
    seconds: G.time - start, frames: frames.length });
  return { text, frames, problems };
}
