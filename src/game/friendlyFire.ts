// Friendly fire between heroes in a co-op run (`HERO_FIRE`; from the owner: "lets add friendly fire for players
// too... on by default... possible to turn off in host settings before creating a room", "a slider.... default to
// 50%... min 0 (no damage), max 100%"). Each game stands a stand-in for each partner among its foes (a `Rival` as an
// ally, entities/rival.ts), so its own hero's skills meet him as they meet a duel's rival, with nothing of a skill's
// own changed; nothing that counts, aims at or goes round the foes takes him for one (`Enemy.ally`). What a skill
// deals him is told to his own game (`ffh`, straight to it), which takes the room's share of it (`heroFire.share`,
// the host's, told with the welcome) through his armour, block and ward: damage alone, no daze, freeze or shove.
// Vines are the one hold that reaches him (`snareAlly`, the ranger's Snarebloom Arrow; from the owner: "dont forget
// to root other players in coop too, length proportional to friendly fire %... and increase damage taken from foes
// as a fraction of 25%"): told to his game (`ffr`), which roots him for the room's share of the time.
import { Vec3 } from '../engine/api/index.ts';
import { G } from '../state';
import { HERO_FIRE, PVP, ROOTED } from '../data/balance';
import { DAMAGE_TYPES, hurtByRival } from '../combat/damage';
import { Rival, type RivalHit } from '../entities/rival';
import type { Player } from '../entities/player';
import type { Enemy } from '../entities/enemy';
import { coilRound } from '../entities/throws';
import { onMessages } from '../net/messages';
import { role } from '../net/role';
import { floatText } from '../ui/floaters';

/** The room's friendly fire: the share of a partner's hit a hero takes (0: none), its host's choice. */
export const heroFire = { share: HERO_FIRE.share };

/** The share kept to its range and steps, whatever a host or a welcome says. */
export function fireShare(asked: unknown): number {
  if (typeof asked !== 'number' || !Number.isFinite(asked)) return HERO_FIRE.share;
  const held = Math.max(HERO_FIRE.least, Math.min(HERO_FIRE.most, asked));
  return Math.round(held / HERO_FIRE.step) * HERO_FIRE.step;
}

/** How a game's hits on a partner reach his own game (set by net/session.ts as the room opens). */
export interface HeroFireNet { hits(to: Player, rows: number[][]): void; roots(to: Player, rows: number[][]): void }
let net: HeroFireNet | null = null;
export function setHeroFireNet(n: HeroFireNet | null): void { net = n; }

/** Whether this game's run is one where partners strike each other: a co-op run's waves, not a duel or the training
 *  grounds, with friendly fire on, on a game with a hero of its own in the party (the fight's server has none, and
 *  stood its party's copies as stand-ins: `src/headless`). */
const fireOn = (): boolean => {
  const run = G.run;
  if (role.current === 'solo' || G.mode !== 'run' || !run || run.duel || run.training) return false;
  return heroFire.share > 0 && G.players.includes(G.player);
};

/** The share of a hero's vines' time a partner they catch is held for here (0: none, friendly fire off or no run). */
export const snareShare = (): number => (fireOn() ? heroFire.share : 0);

/** Whether partner `p` is in the run with the local hero, to be struck. */
const struckNow = (p: Player): boolean => fireOn() && G.players.includes(p) && p.active && G.player.inRun;

/** The local hero's hits on each partner since they were last sent, by the partner's slot. */
const outgoing = new Map<number, { to: Player; rows: number[][] }>();
const r2 = (v: number): number => Math.round(v * 100) / 100;

/** A skill of the local hero's met a partner: told to his game with where he stood here as it struck. */
function dealt(to: Player, hit: RivalHit): void {
  if (hit.amount <= 0) return;
  let out = outgoing.get(to.slot);
  if (!out) outgoing.set(to.slot, (out = { to, rows: [] }));
  const from = hit.from ?? G.player.pos;
  const type = DAMAGE_TYPES.indexOf(hit.type);
  out.rows.push([r2(hit.amount), type, hit.crit ? 1 : 0, r2(from.x), r2(from.z), r2(to.pos.x), r2(to.pos.z)]);
}

/** The local hero's vines on each partner since they were last sent, by the partner's slot: [seconds, where he
 *  stood here x, z]. */
const rooting = new Map<number, { to: Player; rows: number[][] }>();

/** Vines of the local hero's caught `foe` for `seconds`: a partner's stand-in, whose game is told (true); any other
 *  body is no partner (false). */
export function snareAlly(foe: Enemy, seconds: number): boolean {
  if (!(foe instanceof Rival) || !foe.ally) return false;
  const to = foe.player;
  if (!struckNow(to) || seconds <= 0) return true;
  let out = rooting.get(to.slot);
  if (!out) rooting.set(to.slot, (out = { to, rows: [] }));
  out.rows.push([r2(seconds), r2(to.pos.x), r2(to.pos.z)]);
  return true;
}

/** A stand-in for each partner in the run, made as it's first needed; each goes by itself once it no longer stands
 *  (its `update`), and every frame's hits on them are sent. Called every frame of a run, on every game. */
export function standAllies(): void {
  if (fireOn()) {
    for (const p of G.players) {
      if (p.local || G.enemies.some((e) => e instanceof Rival && e.player === p)) continue;
      G.enemies.push(new Rival(p, p.tag || 'Partner', {
        stands: (rival) => fireOn() && G.players.includes(rival.player),
        open: () => struckNow(p),
        // (only this game's own hero's shots meet him: a partner's replayed here are its game's to judge)
        friend: (_rival, by) => !by.local,
        dealt,
        ally: true,
      }));
    }
  }
  for (const { to, rows } of outgoing.values()) if (rows.length) net?.hits(to, rows);
  outgoing.clear();
  for (const { to, rows } of rooting.values()) if (rows.length) net?.roots(to, rows);
  rooting.clear();
}

/** what each partner's hits took of the local hero's life within the second running, by the partner's slot */
const taken = new Map<number, { since: number; share: number }>();

/** One row of a partner's hits, its numbers checked. */
type Row = [amount: number, type: number, crit: number, fromX: number, fromZ: number, atX: number, atZ: number];
const rowOf = (row: unknown): Row | null =>
  Array.isArray(row) && row.length >= 7 && row.every((v) => typeof v === 'number' && Number.isFinite(v)) ? row as Row : null;

/** What of `amount` the local hero may take from `by` now: a hit's most, and a second's twice that. */
function heldOf(by: Player, amount: number): number {
  const most = G.player.stats.maxLife * PVP.hitMost;
  let budget = taken.get(by.slot);
  if (!budget || G.time - budget.since >= 1) taken.set(by.slot, (budget = { since: G.time, share: 0 }));
  const held = Math.max(0, Math.min(amount, most, most * 2 - budget.share));
  budget.share += held;
  return held;
}

/**
 * A partner's hits on the local hero, as its game judged them (rows as `dealt` makes them), worked out here: the
 * room's share of each, none out of a run with friendly fire on, none where he no longer stands on his own screen
 * (he blinked or dashed away: `PVP.dodged`), each held to what a hit and a second of hits may take.
 */
export function heroFireHits(by: Player, rows: unknown): void {
  const me = G.player;
  if (!fireOn() || by.local || !Array.isArray(rows)) return;
  for (const raw of rows as unknown[]) {
    if (!me.active) return;
    const row = rowOf(raw);
    if (!row) continue;
    const [amount, type, crit, fromX, fromZ, atX, atZ] = row;
    if (Math.hypot(atX - me.pos.x, atZ - me.pos.z) > PVP.dodged) continue;
    const held = heldOf(by, Math.max(0, amount) * heroFire.share);
    if (held <= 0) continue;
    if (!hurtByRival(me, held, DAMAGE_TYPES[type] ?? 'physical', new Vec3(fromX, 0, fromZ))) continue;
    if (crit) floatText(me.pos.x, 2.9, me.pos.z, 'Critical', 'info', '#ffd27a');
  }
}

/**
 * A partner's vines on the local hero, as its game saw them catch him (rows as `snareAlly` makes them): rooted for
 * the room's share of their time, and taking that share of `ROOTED.taken` more from the foes while they hold
 * (`Player.snare`); none out of a run with friendly fire on, none where he no longer stands on his own screen.
 */
export function heroFireRoots(by: Player, rows: unknown): void {
  const me = G.player;
  if (!fireOn() || by.local || !Array.isArray(rows)) return;
  for (const row of rows as unknown[]) {
    if (!Array.isArray(row) || row.length < 3 || !row.every((v) => typeof v === 'number' && Number.isFinite(v))) continue;
    const [seconds, atX, atZ] = row as number[];
    if (Math.hypot(atX - me.pos.x, atZ - me.pos.z) > PVP.dodged) continue;
    const held = Math.min(Math.max(0, seconds), ROOTED.longest) * heroFire.share;
    if (held > 0 && me.snare(held, ROOTED.taken * heroFire.share)) coilRound(me, held, () => false);
  }
}

// (a partner's hits and vines on our hero, straight from its game)
onMessages(['ffh'], (m, _from, by) => { if (by) heroFireHits(by, m.rows); });
onMessages(['ffr'], (m, _from, by) => { if (by) heroFireRoots(by, m.rows); });
