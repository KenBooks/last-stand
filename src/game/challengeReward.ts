// The first challenge unlocks Hollis's gift. The boards are the source of its charge across the save slot,
// including clears earned before picking it up. Only the hand-over itself needs a flag.
import { G } from '../state';
import { emit } from '../events';
import { CLASS_IDS } from '../data/classes/index';
import { BIOME_IDS } from '../data/biomes';
import { CHALLENGE_IDS, type ChallengeId } from '../data/challenges';
import { CHALLENGE_REWARD } from '../data/quests/challenges';
import { readTrialRecords, trialKey } from '../data/trials';
import { questFound } from './hollisQuest';
import { peekProfile, saveProfile } from '../loot/profile';
import { saveSlot } from '../loot/saveSlots';
import type { Profile } from '../types';

/** the reward's own bus line (emitted here as it's taken) */
declare module '../events' {
  interface GameEvents {
    challengeRewardTaken: [];
  }
}

/** the reward as the lab reads it where the game has it (`G.challengeReward`; a tree without it has none) */
export interface ChallengeRewardApi {
  cleared: () => readonly ChallengeId[];
  need: () => number;
  ready: () => boolean;
  done: () => boolean;
}

/** how long a reading of the boards and the slot's heroes is kept (ms): the markers and the minimap ask every frame,
 *  and each asks every board of every battleground of every hero */
const KEPT_FOR = 500;
let kept: { at: number; profile: Profile; trials: Profile['records']['trials']; cleared: ChallengeId[]; done: boolean } | null = null;

/** whether `p` has taken the reward */
const tookIt = (p: Profile | null | undefined): boolean => !!p?.questChallenges?.done;

/** The boards and the slot read afresh, or as kept a moment ago (the hero switched reads afresh). */
function reading(): { cleared: ChallengeId[]; done: boolean } {
  const now = performance.now();
  const trials = G.profile?.records.trials;
  if (kept && kept.profile === G.profile && kept.trials === trials && now - kept.at < KEPT_FOR) return kept;
  const slot = saveSlot();
  const heroes = CLASS_IDS.map((id) => id === G.profile?.classId ? G.profile : peekProfile(id, slot));
  const boards = heroes.map((p) => readTrialRecords(p?.records.trials));
  const cleared = CHALLENGE_IDS.filter((id) => BIOME_IDS.some((biome) =>
    boards.some((board) => board[trialKey(id, biome)]?.length)));
  const done = heroes.some(tookIt);
  kept = { at: now, profile: G.profile, trials, cleared, done };
  return kept;
}

/** The challenges cleared once by the slot's heroes, on any battleground. */
export const challengesCleared = (): readonly ChallengeId[] => reading().cleared;
/** How many challenges there are to clear. */
export const challengesNeed = (): number => CHALLENGE_IDS.length;
/** Whether the slot has taken the reward: every hero's, forever. */
export const challengeRewardDone = (): boolean => reading().done;
/** Once any challenge is cleared, the medallion waits on Hollis until claimed. */
export const challengeRewardReady = (): boolean => {
  const r = reading();
  return !r.done && r.cleared.length > 0;
};

/** Maximum energy bonus as a fraction, shared by the slot's heroes. */
export function challengeEnergyBonus(): number {
  const r = reading();
  return r.done ? r.cleared.length * CHALLENGE_REWARD.energyPerClear / 100 : 0;
}

/** Hollis has something to hand over: the parchments' circlet or the challenges' medallion (the markers that lead to
 *  him, ui/houseMarks.ts and ui/minimapGpu.ts). */
export const hollisHasGift = (): boolean => questFound() || challengeRewardReady();
/** The marker over Hollis himself in the library: the hunt's hand-in first, while it waits too. */
export const hollisTalkMark = (): string =>
  (questFound() ? 'Talk to Hollis · hand in the quest ▼' : 'Talk to Hollis · collect your reward ▼');

/** The medallion taken from Hollis's hand (his hand-over, ui/screens/artifact/handOver.ts): every hero of the slot
 *  marked done, the hero's stats recomputed with its energy. True when it counted (ready, not taken before). */
export function claimChallengeReward(): boolean {
  if (!challengeRewardReady()) return false;
  G.profile.questChallenges = { done: true };
  saveProfile(G.profile);
  // (every hero, forever: the energy is slot-wide, so mark each played hero done too)
  try {
    const slot = saveSlot();
    for (const id of CLASS_IDS) {
      if (id === G.profile.classId) continue;
      const p = peekProfile(id, slot);
      if (!p || tookIt(p)) continue;
      p.questChallenges = { done: true };
      saveProfile(p, slot);
    }
  } catch { /* this hero's own still stands */ }
  kept = null;
  // (the energy now: his stats recomputed with the medallion's share, no re-equip asked)
  G.player.recomputeStats(G.player.equipped);
  emit('challengeRewardTaken');
  return true;
}

/** the reward where the lab (and any late reader) finds it */
(G as unknown as { challengeReward?: ChallengeRewardApi }).challengeReward = {
  cleared: challengesCleared,
  need: challengesNeed,
  ready: challengeRewardReady,
  done: challengeRewardDone,
};
