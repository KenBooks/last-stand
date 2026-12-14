// Follow one actual Rift Witch projectile from the wind-up to the end of its flight.
import type { Lab } from './lab';
import type { BoltTake } from './commands/boltswat';
import { Vec3 } from './sceneApi.ts';
import { G } from '../../../src/state';
import { enemyById } from '../../../src/entities/enemyAI';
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
  const { timing, film, close } = options;
  const equipped = timing === 'equipped', charged = timing === 'charged';
  const succeeds = timing === 'timed' || charged;
  await lab.setup({ gear: equipped ? 'oneHanded' : 'bare', at: [-3.8, 3], facing: Math.PI / 2 });
  window.__labSeed(982);
  const caster = lab.spawnFoe('witch', new Vec3(3.8, 0, 3));
  // setup resets the clock. Two casts on the same frame with one foe otherwise share
  // enemyById's cached shooter from the previous case. Read the new one at spawn.
  if (enemyById(caster.id) !== caster) throw new Error('Witch missing from the bolt shooter lookup');
  caster.cd = 0;
  await lab.until(() => !caster.spawning, 120, 'witch never appeared');
  const hero = lab.player, life = caster.life;
  const aim = timing === 'away' ? new Vec3(-10, 0, 3) : caster.pos.clone();
  let bolt: (typeof G.projectiles)[number] | undefined;
  let cast = -1, press = -1, release = -1, turn = -1, hit = -1, hurt = -1;
  let drew = false, flurry = false;
  const frames: string[] = [], problems: string[] = [];
  for (let i = 0; i < 175; i++) {
    // A tap has a short wind-up. A charged punch only needs time for the fist to travel after release.
    const gap = bolt ? bolt.pos.distanceTo(hero.pos) : Infinity;
    const at = timing === 'early' ? 5.8 : timing === 'late' ? 2 : 3.7;
    if (press < 0 && timing !== 'idle' && (charged || gap <= at)) press = i;
    const down = press >= 0 && (timing === 'held' || (charged ? release < 0 && gap > 2.25 : i === press));
    const right = timing === 'rampage' && press >= 0 && i < press + 30;
    await lab.step(1, () => ({ aim, m0: down && timing !== 'rampage', m2: right }));
    if (hero.casting?.skill.def.impl === 'savageFists') {
      drew = true;
      if (hero.casting.fired && release < 0) release = i;
    }
    if (hero.channel?.skill.def.impl === 'rampage') flurry = true;
    if (!bolt) {
      bolt = G.projectiles.find(p => p.shooter === caster && p.hostile);
      if (bolt) cast = i;
    }
    if (bolt && !bolt.hostile && turn < 0) turn = i;
    if (caster.life < life && hit < 0) hit = i;
    if (hero.hitT > 0 && hurt < 0) hurt = i;
    if (film) frames.push(shot(lab, close));
  }
  if (!bolt) problems.push(timing + ': no hostile bolt');
  if (timing === 'rampage' && !flurry) problems.push('Rampage never started');
  if (!equipped && timing !== 'idle' && timing !== 'rampage' && (!drew || (timing === 'held' ? release >= 0 : release < 0))) {
    problems.push(timing + ': missing punch or wrong release');
  }
  if (succeeds ? turn <= release || turn <= cast || hit <= turn || hurt >= 0 || hero.frenzy < 1
    : turn >= 0 || hit >= 0 || hurt < 0) problems.push(timing + ': unexpected return or impact');
  const text = JSON.stringify({ timing, cast, press, release, turn, hit, hurt, remaining: caster.life, frenzy: hero.frenzy });
  return { text, frames, problems };
}
