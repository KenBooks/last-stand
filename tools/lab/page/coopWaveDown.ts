// `lab coop --scenarios wave-down`'s page side (node/coopWaveDown.mjs drives it): a hero down as his party wins the
// wave gets up by himself while his clock still runs, with his choice and the bag he began the wave with, that wave's
// spoils left behind; one whose clock ran out stays fallen; and one down between waves gets up as the last partner
// standing banks, his bag whole (from play: "when wave completed, it should auto revive you if no one revived... if
// timer is left"; from review: "Should not be awarded gear for this last wave where they fell"). Its canaries: the
// old rule, every hero down as the wave ends falling for good, and the risen hero given gear anyway.
import { G } from '../../../src/state';
import { bankRun, gainLoot } from '../../../src/game/run';
import { rollDrop } from '../../../src/loot/items';
import { hurtPlayer } from '../../../src/combat/damage';
import type { Lab } from './lab';

/** What this game shows of the heroes for the scenario: its own and its partner's state, its bag and the run's. */
export interface WaveDownSeen {
  /** this game's hero down, waiting to be raised */
  downed: boolean;
  /** this game's hero standing in the run */
  standing: boolean;
  /** this game's hero out of the run ('banked', 'dead'), or '' */
  out: string;
  /** the partner's copy down */
  partnerDowned: boolean;
  /** the partner's copy standing */
  partnerStanding: boolean;
  /** the partner out of the run as this game has it, or '' */
  partnerOut: string;
  /** the items in this game's hero's bag */
  bag: number;
  /** the run's phase here */
  phase: string;
  /** this game's hero's Health, as a share of his most */
  life: number;
}

/** What this game shows now. */
export function coopWaveDownSeen(): WaveDownSeen {
  const me = G.player;
  const partner = G.players.find((player) => !player.local);
  return {
    downed: me.downed,
    standing: me.active,
    out: me.out ?? '',
    partnerDowned: !!partner?.downed,
    partnerStanding: !!partner?.active,
    partnerOut: partner?.out ?? '',
    bag: G.run?.bag.length ?? 0,
    phase: G.run?.phase ?? '',
    life: me.stats.maxLife > 0 ? Math.round((me.life / me.stats.maxLife) * 100) / 100 : 0,
  };
}

/** `count` items put in this game's hero's bag, as the fight's finds are, so a bag lost shows. Returns its size. */
export function coopWaveDownFill(lab: Lab, { count }: { count: number }): number {
  const run = G.run;
  if (!run) throw new Error('lab: coop: no run to fill a bag in');
  for (let index = 0; index < count; index++) gainLoot(rollDrop(G.player.cls, run.wave));
  return run.bag.length;
}

/** This game's hero struck dead as `coopFall` strikes him, saying why where he still stands. */
export function coopWaveDownFall(): void {
  const me = G.player;
  me.guardUntil = 0;
  me.life = 1;
  hurtPlayer(me, me.stats.maxLife * 10);
  if (me.alive) {
    const why = { active: me.active, away: me.away, out: me.out, flying: me.flying, training: G.run?.training };
    throw new Error(`lab: coop: a deadly blow, and the hero still stands: ${JSON.stringify(why)}`);
  }
}

/** This game's hero banks out of the run, where he's still in it at the choice. Returns whether he did. */
export function coopWaveDownBank(): boolean {
  if (G.run?.phase !== 'cleared' || !G.player.active) return false;
  bankRun();
  return true;
}

/** The host's word that the partner's clock has run out (bleed 0), as it would at the wave's last moment. */
export function coopWaveDownBledOut(): boolean {
  const partner = G.players.find((player) => !player.local && player.downed);
  if (!partner) return false;
  partner.bleed = 0;
  return true;
}

/** the gear canary's hook, kept to be taken off */
let gearAnyway: (() => void) | null = null;

/**
 * The gear canary, on the game of the hero who falls: the frame he stands again after lying down as the wave was won,
 * he's given an item, as the wave's reward would have given him (from review: "Should not be awarded gear for this
 * last wave where they fell").
 */
export function coopWaveDownGearAnyway(lab: Lab, { on }: { on: boolean }): void {
  if (gearAnyway) lab.beforeFrame.splice(lab.beforeFrame.indexOf(gearAnyway), 1);
  gearAnyway = null;
  if (!on) return;
  let wasDown = false;
  gearAnyway = (): void => {
    const run = G.run;
    if (!run) return;
    if (G.player.downed) wasDown = true;
    else if (wasDown && run.phase === 'cleared' && G.player.active) {
      wasDown = false;
      gainLoot(rollDrop(G.player.cls, run.wave));
    }
  };
  lab.beforeFrame.push(gearAnyway);
}

/** the old rule canary's hook, kept to be taken off */
let oldRule: (() => void) | null = null;

/**
 * The canary: the old rule on the host. Every frame of a fight with nothing left to come or standing (the frame the
 * wave is won), a downed hero's clock is run out, so he falls for good as the wave ends, as every hero down did.
 */
export function coopWaveDownOldRule(lab: Lab, { on }: { on: boolean }): void {
  if (oldRule) lab.beforeFrame.splice(lab.beforeFrame.indexOf(oldRule), 1);
  oldRule = null;
  if (!on) return;
  oldRule = (): void => {
    const run = G.run;
    if (run?.phase !== 'fighting' || run.queue.length || run.boss || run.pending) return;
    if (G.enemies.some((enemy) => enemy.alive && !enemy.ally)) return;
    for (const player of G.players) if (player.downed) player.bleed = 0;
  };
  lab.beforeFrame.push(oldRule);
}

