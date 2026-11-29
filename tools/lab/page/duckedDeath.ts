// A Sporecaller killed as it's ducked into the ground (tools/lab `evade`, its last lines; entities/corpse.ts): from
// play, "mushroom shooter flying up when it goes underground... and player shoots it... it will fly high up, it should
// not (he's not a charged spring)". The same blow kills one standing and one ducked all the way down, each body
// followed as it falls: the ducked one's highest point may rise no higher over the floor than the standing one's
// does. `--canary` lets the ducked body fall limp from under the floor as it did (`DUCKED_DEATH.limpUpTo` raised),
// which must be caught. A tree without it (main) measures as it is.
import * as THREE from 'three';
import type { Lab } from './lab';
import type { Enemy } from '../../../src/entities/enemy';
import { G } from '../../../src/state';
import { EVADE_HOW } from '../../../src/entities/evade';
import { groundHeight } from '../../../src/world/ground';
import { RAGDOLL_POINTS } from '../../../src/entities/ragdoll';
import * as balance from '../../../src/data/balance';

/** How deep under the floor a ducked foe's body may be and still fall limp, where the tree has it. */
interface DuckedDeath { limpUpTo: number }
const duckedDeath = (balance as { DUCKED_DEATH?: DuckedDeath }).DUCKED_DEATH;

/** what the measure found: its lines and its problems */
export interface DuckedFound { lines: string[]; problems: string[] }

/** how far before the hero the foe stands (m) */
const AHEAD = 6;
const RISE_FRAMES = 120;
/** frames given the duck to go all the way down, and the body to fall */
const DOWN_FRAMES = 40;
const FALL_FRAMES = 90;
/** the blow's damage past the foe's life, as a share of its most life (an arrow's overkill on a weakened foe) */
const OVERKILL = 0.5;
/** how much higher than the standing body's the ducked one's highest point may go (m) */
const SLACK = 0.1;

/** How high a killed body went: its highest point over the floor while it fell, and its parts' at the start. */
interface Fall { peak: number; deepest: number }

/** The highest a point of `foe`'s body is over the floor under it now (m), and its lowest. */
function heightsOf(foe: Enemy): { high: number; low: number } {
  const ragdoll = foe.corpse?.ragdoll;
  const floor = groundHeight(foe.pos.x, foe.pos.z);
  if (!ragdoll) {
    const box = new THREE.Box3().setFromObject(foe.obj);
    return { high: box.max.y - floor, low: box.min.y - floor };
  }
  let high = -Infinity;
  let low = Infinity;
  for (let i = 0; i < RAGDOLL_POINTS.length; i++) {
    const y = ragdoll.point(i, _point).y - floor;
    high = Math.max(high, y);
    low = Math.min(low, y);
  }
  return { high, low };
}
const _point = new THREE.Vector3();

/** A Sporecaller before the hero, risen; ducked all the way down if `ducked`; then killed by a blow from him. */
async function killedOne(lab: Lab, ducked: boolean): Promise<Fall> {
  const hero = G.player;
  const forward = new THREE.Vector3(Math.sin(hero.facing), 0, Math.cos(hero.facing));
  const spot = hero.pos.clone().addScaledVector(forward, AHEAD);
  const foe = lab.spawnFoe('sporecaller', spot);
  await lab.until(() => foe.spawning <= 0, RISE_FRAMES, 'the sporecaller never rose');
  foe.cd = 99;
  if (ducked) {
    foe.evade(EVADE_HOW.duck, hero.pos.x, hero.pos.z);
    await lab.step(DOWN_FRAMES, undefined, () => { foe.cd = 99; });
    if (foe.duckedTop === null) throw new Error('lab: the sporecaller came up before it was killed');
  }
  const deepest = heightsOf(foe).low;
  foe.takeDamage(foe.life + foe.maxLife * OVERKILL, { type: 'physical', from: hero.pos.clone(), by: hero });
  let peak = -Infinity;
  for (let frame = 0; frame < FALL_FRAMES && foe.corpse; frame++) {
    await lab.step(1);
    peak = Math.max(peak, heightsOf(foe).high);
  }
  return { peak, deepest };
}

/** The standing and the ducked kill, each set up afresh; `canary`: the ducked body let fall limp from the floor. */
export async function duckedDeathOf(lab: Lab, setUp: () => Promise<void>, canary: boolean): Promise<DuckedFound> {
  await setUp();
  const standing = await killedOne(lab, false);
  await setUp();
  const kept = duckedDeath?.limpUpTo;
  if (canary && duckedDeath) duckedDeath.limpUpTo = Infinity;
  let ducked: Fall;
  try {
    ducked = await killedOne(lab, true);
  } finally {
    if (duckedDeath && kept !== undefined) duckedDeath.limpUpTo = kept;
  }
  const line = `a Sporecaller killed: standing, its body's highest ${standing.peak.toFixed(2)} m over the floor; `
    + `ducked (its lowest ${ducked.deepest.toFixed(2)} m), ${ducked.peak.toFixed(2)} m`;
  const flew = ducked.peak > standing.peak + SLACK;
  const said = `a Sporecaller killed ducked went ${ducked.peak.toFixed(2)} m up, standing ${standing.peak.toFixed(2)}`;
  if (!canary) return { lines: [line], problems: flew ? [said] : [] };
  return {
    lines: [line, `canary, the ducked body let fall limp from under the floor: ${flew ? 'caught' : 'missed'}`],
    problems: flew ? [] : ['the canary\'s ducked body let fall limp went unseen'],
  };
}
