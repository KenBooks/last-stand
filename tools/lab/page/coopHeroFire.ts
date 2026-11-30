// `lab coop --scenarios hero-fire`'s page side: a hit of a known size dealt to a partner's stand-in (game/
// friendlyFire.ts) by this game's own hero, as a skill's `hitEnemy` hands it on (its roll left out, so the size is
// known), and what the partner's game took of it. Held in the run's countdown, where no foe stands to hurt either hero.
import * as THREE from 'three';
import { G } from '../../../src/state';
import { mine } from '../../../src/game/stats';
import { BODY_THICK, strikesBody, type Struck } from '../../../src/combat/strikes';
import type { Enemy } from '../../../src/entities/enemy';
import type { Player } from '../../../src/entities/player';
import type { Lab } from './lab';

/** The friendly fire module as the tree has it (main has none: the scenario then says so). */
interface HeroFire { heroFire: { share: number } }
const modules = import.meta.glob<HeroFire>('../../../src/game/friendlyFire.ts', { eager: true });
const heroFire = Object.values(modules)[0]?.heroFire ?? null;

/** The run's countdown held, so no wave comes while the hits are read (the host's: the guests follow its word). */
export function coopHeroFireHold(): { held: boolean; share: number | null } {
  const run = G.run;
  if (run) run.timer = 1e6;
  return { held: run?.phase === 'countdown', share: heroFire?.share ?? null };
}

/** The room's share as this game has it, set (the canary's: the whole of a hit taken, as with no share at all). */
export function coopHeroFireShare(_lab: Lab, set: { share: number }): void {
  if (heroFire) heroFire.share = set.share;
}

/** A non-critical arcane hit of `amount` on the partner's stand-in, dealt by this game's own hero; and the foes the
 *  run counts meanwhile (the stand-in must be none of them). */
export function coopHeroFireDeal(_lab: Lab, set: { amount: number }): { dealt: boolean; counted: number } {
  const ally = G.enemies.find((foe) => foe.ally && foe.alive && !foe.invulnerable);
  const counted = G.enemies.filter((foe) => foe.alive && !foe.ally).length;
  if (!ally) return { dealt: false, counted };
  ally.takeDamage(set.amount, { type: 'arcane', by: G.player });
  return { dealt: true, counted };
}

/** What this game's hero took since the run began (to his life, and stopped by a block), and what bears on a hit's
 *  share of it. */
export function coopHeroFireTaken(): Taken {
  const hero = G.player;
  if (hero.ward) throw new Error('lab: a ward on the hero would take the friendly hit');
  const { taken, mitigated: blocked } = mine;
  return { taken, blocked, maxLife: hero.stats.maxLife, resist: hero.stats.resist, alive: hero.alive };
}

/** What `coopHeroFireTaken` reads. */
interface Taken { taken: number; blocked: number; maxLife: number; resist: number; alive: boolean }

/** how far before the partner a test shot starts, and past him it ends (m), and how far over his head's joint his
 *  drawn skull's middle stands (m) */
const SHOT_FROM = 3;
const SHOT_PAST = 1;
const SKULL_UP = 0.1;

/** What a level shot meets on the partner's stand-in, aimed at a joint of his drawn body: met at all, on his head. */
function shotAt(ally: Enemy, joint: THREE.Object3D, up: number): { met: boolean; head: boolean } {
  const at = joint.getWorldPosition(new THREE.Vector3());
  at.y += up;
  const from = at.clone().add(new THREE.Vector3(SHOT_FROM, 0, 0));
  const to = at.clone().add(new THREE.Vector3(-SHOT_PAST, 0, 0));
  const struck: Struck = { head: false };
  const met = strikesBody(ally, from, to, BODY_THICK, struck) >= 0;
  return { met, head: met && struck.head };
}

/** A shot at the partner's drawn head and one at his chest, as an arrow's strike reads them (`strikesBody`: from
 *  play, "ranger's headshots dont work for friendly fire, they should work"). `canary` takes his stand-in's head
 *  away, as main's had none. */
export function coopHeroFireHead(_lab: Lab, { canary }: { canary: boolean }): HeadShots | null {
  const ally = G.enemies.find((foe) => foe.ally && foe.alive);
  const joints = (ally as { player?: Player } | undefined)?.player?.model.joints;
  if (!ally || !joints) return null;
  const head = ally.model.head;
  if (canary) ally.model.head = undefined;
  const shots = { head: shotAt(ally, joints.head, SKULL_UP), chest: shotAt(ally, joints.chest, 0) };
  ally.model.head = head;
  return shots;
}

/** A shot at the head and one at the chest: met, and on the head. */
export interface HeadShots {
  head: { met: boolean; head: boolean };
  chest: { met: boolean; head: boolean };
}

/** The HUD's target frame as it shows with the cursor rested on the partner (from play: "in coop sometimes another
 *  player appears as enemy with its enemy health bar. to other players"): shown, and the name on it. `canary` lets
 *  his stand-in pass for a foe for the frame, as it did. */
export async function coopHeroFireFramed(lab: Lab, { canary }: { canary: boolean }): Promise<Framed | null> {
  const ally = G.enemies.find((foe) => foe.ally && foe.alive);
  if (!ally) return null;
  if (canary) Object.defineProperty(ally, 'ally', { get: () => false, configurable: true });
  const over = new THREE.Vector3(ally.pos.x, 0, ally.pos.z);
  await lab.step(1, () => ({ aim: over }));
  if (canary) delete (ally as { ally?: boolean }).ally;
  const box = document.getElementById('target');
  const shown = !!box && !box.classList.contains('hidden');
  return { shown, name: shown ? box.querySelector('.t-name')?.textContent ?? '' : '' };
}

/** The target frame: shown, and its name. */
export interface Framed { shown: boolean; name: string }
