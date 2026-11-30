// `lab coop --scenarios raised`'s page side (node/coopRaised.mjs drives it): a hero down between waves, raised by his
// partner, and the wave waiting for his own choice (from play: "when player is res'ed between waves... next wave
// automatically starts, it should not"). The host stands at the guest to raise him; the canary counts a downed
// partner's vote as given, as the old rule passed him over.
import { G } from '../../../src/state';
import type { Lab } from './lab';

/** how near the host stands to the downed guest to raise him (m: inside the revive's reach) */
const BESIDE = 1.2;

/** This game's hero stood beside its partner, to raise him (its revive key is the node's to hold). */
export function coopStandByPartner(): boolean {
  const partner = G.players.find((player) => !player.local);
  if (!partner) return false;
  G.player.pos.set(partner.pos.x + BESIDE, G.player.pos.y, partner.pos.z);
  G.player.obj.position.x = G.player.pos.x;
  G.player.obj.position.z = G.player.pos.z;
  return true;
}

/** What this game shows of the heroes: its own down or up, the partner's copy down, and the votes the run holds. */
export function coopRaisedSeen(): { downed: boolean; partnerDowned: boolean; votes: number } {
  const partner = G.players.find((player) => !player.local);
  return { downed: G.player.downed, partnerDowned: !!partner?.downed, votes: G.run?.votes.size ?? 0 };
}

/** the canary's hook, kept to be taken off */
let counting: (() => void) | null = null;

/** The canary: every frame a downed hero's vote counts as given, as the wave passed him over before. */
export function coopVoteForDowned(lab: Lab, { on }: { on: boolean }): void {
  if (counting) lab.beforeFrame.splice(lab.beforeFrame.indexOf(counting), 1);
  counting = null;
  if (!on) return;
  counting = (): void => {
    const run = G.run;
    if (run?.phase !== 'cleared') return;
    for (const player of G.players) if (player.downed) run.votes.add(player.slot);
  };
  lab.beforeFrame.push(counting);
}
