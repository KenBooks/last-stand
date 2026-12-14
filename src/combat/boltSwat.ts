// Only a released Savage Fists punch checks for a bolt, on the same beat as its melee hit (#982).
// Co-op replays that cast on each game, where it can meet that game's copy of the incoming bolt.
// The owner deals the returned shot's damage through hitEnemy.
import { Vec3 } from '../engine/api/index.ts';
import { G } from '../state';
import { hitEnemy } from './damage';
import { gainFrenzy } from './frenzy';
import { burst } from '../fx/particles';
import { flashFree } from '../fx/lights';
import { addShake } from '../core/renderer';
import { sfx } from '../core/audio';
import { FRENZY, PUNCH_WIDE } from '../data/balance';
import { emptyHanded } from '../loot/loadoutFit';
import type { Projectile } from './projectiles';
import type { Enemy } from '../entities/enemy';
import type { Player } from '../entities/player';
import type { SkillDef } from '../types';

/** Minimum interval between returns (s), damage, minimum speed (m/s), Frenzy gained and unarmed pace bonus. */
export const BOLT_SWAT = { every: 0.5, damage: 140, speed: 20, frenzy: 1, pace: 0.1 } as const;

/** what a bolt turned back strikes as, for the battle log and his damage stats (no key, no book: it's his fists') */
const KNOCKED_BACK: SkillDef = {
  key: '4', impl: 'boltSwat', name: 'Knocked back', desc: 'A foe\'s bolt swatted back by your fists.',
  tags: ['physical'], cost: 0, cooldown: 0, castTime: 0, color: 0x9cf070, icon: { glyph: '↩', color: '#8cf05a' },
};

/** how long a bolt turned back flies at the most (s), and the least it's given to reach its foe */
const FLIGHT = { most: 2.5, least: 0.6 };

/** when each hero last swatted a bolt (game time) */
const swatted = new WeakMap<Player, number>();
const _way = new Vec3();

/** Empty hands give the Warrior his pace bonus even between punches. */
export const bareWarrior = (p: Player): boolean => p.cls.id === 'warrior' && emptyHanded(p.gear);

/** Closest incoming bolt touching the punch line. Look ahead only for the arm pose.
 *  A steering spell without a shooter (the Twins' skulls) would turn back towards him again. */
export function incomingBolt(player: Player, dir: { x: number; z: number }, reach: number, aheadBy = 0): Projectile | undefined {
  if (!player.active || !bareWarrior(player)) return;
  if (G.time - (swatted.get(player) ?? -Infinity) < BOLT_SWAT.every) return;
  let nearest: Projectile | undefined, best = Infinity;
  for (const proj of G.projectiles) {
    if (!proj.alive || !proj.hostile || !proj.shooter) continue;
    const dx = proj.pos.x - player.pos.x + proj.vel.x * aheadBy;
    const dz = proj.pos.z - player.pos.z + proj.vel.z * aheadBy;
    if (dx * proj.vel.x + dz * proj.vel.z >= 0) continue;
    const ahead = dx * dir.x + dz * dir.z;
    if (ahead <= 0 || ahead >= best) continue;
    const across = dx * dir.z - dz * dir.x;
    if (across ** 2 + Math.max(0, ahead - reach) ** 2 > (proj.radius + PUNCH_WIDE) ** 2) continue;
    const height = proj.pos.y - player.obj.position.y;
    if (height < -proj.radius || height > player.model.height + proj.radius) continue;
    nearest = proj;
    best = ahead;
  }
  return nearest;
}

/** Only the actual contact at the instant of impact can turn a shot. */
export function swatBolt(player: Player, dir: { x: number; z: number }, reach: number, heat: number): void {
  const bolt = incomingBolt(player, dir, reach);
  if (!bolt) return;
  knockBack(player, bolt, heat);
  swatted.set(player, G.time);
}

/** Knock `proj` back: at its shooter where it still stands, else on along his facing. */
function knockBack(player: Player, proj: Projectile, heat: number): void {
  const foe = proj.shooter;
  const aimed = !!foe && foe.alive;
  if (aimed) _way.set(foe.pos.x - proj.pos.x, 0, foe.pos.z - proj.pos.z);
  if (!aimed || _way.lengthSq() < 1e-4) _way.set(Math.sin(player.facing), 0, Math.cos(player.facing));
  _way.normalize();
  const speed = Math.max(BOLT_SWAT.speed, proj.speed * 1.3);
  const far = aimed ? Math.hypot(foe.pos.x - proj.pos.x, foe.pos.z - proj.pos.z) : 0;
  const life = Math.min(FLIGHT.most, Math.max(FLIGHT.least, far / speed + 0.5));
  const color = proj.color;
  proj.turnBack(player, _way, speed, life, (target, shot) => {
    const e = target as Enemy;   // a hero's shot strikes foes alone
    hitEnemy(e, BOLT_SWAT.damage, {
      by: player, skill: KNOCKED_BACK, tags: KNOCKED_BACK.tags, type: 'physical', knock: 1.5, from: shot.pos, at: shot.pos,
      flight: shot.vel, blow: { dir: { x: shot.vel.x, z: shot.vel.z }, lift: 0.3, on: { x: shot.pos.x, z: shot.pos.z } },
    });
    burst(shot.pos, { count: 16, color, speed: 4.5, life: 0.4, size: 0.3 });
    flashFree({ color, intensity: 10, distance: 5, life: 0.15, pos: shot.pos });
  });
  // (the swat itself: dust off his knuckles and the bolt's own light thrown off it, and the smack of the blow)
  burst(proj.pos, { count: 14, color, speed: 5, life: 0.3, size: 0.24 });
  burst(proj.pos, { count: 8, color: heat, intensity: 1.2, speed: 3, life: 0.25, size: 0.12, gravity: 9 });
  flashFree({ color, intensity: 14, distance: 5, life: 0.12, pos: proj.pos });
  const side = Math.sin(player.facing) * (proj.pos.z - player.pos.z) - Math.cos(player.facing) * (proj.pos.x - player.pos.x);
  sfx.punchLand(side > 0 ? 1 : -1, player.frenzy / FRENZY.cap);
  if (player.local) addShake(0.12);
  gainFrenzy(player, BOLT_SWAT.frenzy);
}
