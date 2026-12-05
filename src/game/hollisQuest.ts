// Hollis's lost-parchment quest (issue #929): the village's first side quest.
// Talk to Brother Hollis in the library once any hero has reached wave 10 anywhere:
// ten parchments lie round the village and its houses' rooms, invisible until the hunt
// starts. All ten found, the hunt waits on its hand-in: back to Hollis, who gives the circlet (`claimReward`, his
// talk's `reward` act), and only then is it done (the circlet on its stand, +2% pace). Each game sees its own hero's hunt alone (co-op: nothing is sent, a partner's
// copies never move), progress kept in the hero's profile so an unfinished hunt saves.
import { G } from '../state';
import { emit } from '../events';
import { CLASS_IDS } from '../data/classes/index';
import { PARCHMENTS, type ParchmentSpot } from '../data/quests/hollis';
import { peekProfile, saveProfile } from '../loot/profile';
import { saveSlot } from '../loot/saveSlots';
import type { VillageObject } from '../data/village';
import { placedInScene } from '../data/houses';
import { villageUse } from './villageUses';
import { parchmentSounds } from '../core/sounds/parchment';

declare module '../data/village' {
  interface VillageUses { parchment: true }
}

/** the quest's own bus lines (emitted here, read by ui/questTracker.ts) */
declare module '../events' {
  interface GameEvents {
    questChanged: [];
    questCompleted: [];
    parchmentTaken: [id: string];
    /** every page found: the hunt waits on its hand-in to Hollis */
    questFound: [];
  }
}

export interface HollisQuestState { started: boolean; collected: string[]; done: boolean }

/** the hunt's API as the lab reads it where the game has it (branch only: main has no such field) */
export interface HollisQuestApi {
  spots: readonly ParchmentSpot[];
  questAvailable: () => boolean;
  questStarted: () => boolean;
  questDone: () => boolean;
  /** every page found, not yet handed in */
  questFound: () => boolean;
  questCount: () => number;
  questNeed: () => number;
  parchmentShown: (id: string) => boolean;
}

const fresh = (): HollisQuestState => ({ started: false, collected: [], done: false });

/** this hero's hunt as kept (never undefined: a profile from before the quest reads fresh) */
export function questOf(): HollisQuestState {
  const q = (G.profile as { questHollis?: HollisQuestState }).questHollis;
  if (q && Array.isArray(q.collected)) return q;
  const nq = fresh();
  (G.profile as { questHollis?: HollisQuestState }).questHollis = nq;
  return nq;
}

/** wave 10 reached anywhere: this hero's best, or any class's in this slot (cleared,
 *  banked or merely reached: deaths and training never bank, so bestReached counts too) */
export function questAvailable(): boolean {
  const rec = G.profile.records;
  if (rec.bestWave >= 10) return true;
  for (const vals of [rec.bestBanked, rec.bestReached]) {
    for (const w of Object.values(vals ?? {})) if ((w ?? 0) >= 10) return true;
  }
  try {
    const slot = saveSlot();
    for (const id of CLASS_IDS) {
      if (id === G.profile.classId) continue;
      const p = peekProfile(id, slot);
      if (!p) continue;
      if (p.records.bestWave >= 10) return true;
      for (const vals of [p.records.bestBanked, p.records.bestReached]) {
        for (const w of Object.values(vals ?? {})) if ((w ?? 0) >= 10) return true;
      }
      const q = (p as { questHollis?: HollisQuestState }).questHollis;
      if (q?.done) return true;
    }
  } catch { /* storage unavailable: this hero's records still count */ }
  return questOf().started;
}

export const questStarted = (): boolean => questOf().started;
export const questDone = (): boolean => questOf().done;
export const questCount = (): number => questOf().collected.length;
/** every page found and the circlet not yet given: the hunt waits on Hollis (an old save done at its tenth page reads done) */
export const questFound = (): boolean => {
  const q = questOf();
  return q.started && !q.done && q.collected.length >= PARCHMENTS.length;
};
export const questNeed = (): number => PARCHMENTS.length;
export const questRemaining = (): string[] =>
  PARCHMENTS.map((p) => p.id).filter((id) => !questOf().collected.includes(id));

/** whether parchment object `id` (`parchment-<spot>`) shows now: the hunt under way, this hero's page still out */
export function parchmentShown(id: string): boolean {
  const q = questOf();
  const spot = id.replace('parchment-', '');
  return q.started && !q.done && !q.collected.includes(spot);
}

/** +2% pace once any hero in this slot has brought every page home (all heroes, forever) */
export function hollisMoveBonus(): number {
  if (questOf().done) return 0.02;
  try {
    const slot = saveSlot();
    for (const id of CLASS_IDS) {
      if (id === G.profile.classId) continue;
      const q = (peekProfile(id, slot) as ({ questHollis?: HollisQuestState } | null));
      if (q?.questHollis?.done) return 0.02;
    }
  } catch { /* ignore */ }
  return 0;
}

function save(): void {
  saveProfile(G.profile);
  emit('questChanged');
}

/** take up the hunt (Hollis's quest reply) */
export function acceptQuest(): void {
  const q = questOf();
  if (q.started || !questAvailable()) return;
  q.started = true;
  save();
}

/** pick up parchment `id` (its village object): true when it counted */
export function collectParchment(id: string): boolean {
  const q = questOf();
  if (!q.started || q.done || q.collected.includes(id)) return false;
  if (!PARCHMENTS.some((p) => p.id === id)) return false;
  q.collected.push(id);
  save();
  if (q.collected.length >= PARCHMENTS.length) emit('questFound');
  return true;
}

/** the circlet taken from Hollis's hand (his talk's `reward` act): the hunt done, every hero's pace up. True when it
 *  counted (every page found, not given before). */
export function claimReward(): boolean {
  if (!questFound()) return false;
  completeQuest();
  return true;
}

function completeQuest(): void {
  const q = questOf();
  q.done = true;
  save();
  // (every hero, forever: the circlet's pace is slot-wide, so mark each played hero done too)
  try {
    const slot = saveSlot();
    for (const id of CLASS_IDS) {
      if (id === G.profile.classId) continue;
      const p = peekProfile(id, slot);
      if (!p) continue;
      const pq = ((p as { questHollis?: HollisQuestState }).questHollis ??= fresh());
      if (pq.done) continue;
      pq.done = true;
      pq.started = true;
      for (const s of PARCHMENTS) if (!pq.collected.includes(s.id)) pq.collected.push(s.id);
      saveProfile(p, slot);
    }
  } catch { /* this hero's completion still stands */ }
  // (the pace now: his stats recomputed with the circlet's share, no re-equip asked)
  try { G.player?.recomputeStats(G.player.equipped); } catch { /* reload recomputes him anyway */ }
  emit('questCompleted');
}

/** every parchment as a village object (built by world/parchments.ts, worked here), a room's placed in its scene */
export function parchmentObjects(): VillageObject[] {
  return PARCHMENTS.map((p) => placedInScene({
    id: `parchment-${p.id}`, use: 'parchment', room: p.room, at: [...p.at] as [number, number],
    reach: 2.2, stand: p.stand ? [...p.stand] as [number, number] : [p.at[0], p.at[1] + 0.6], label: 1.1, tall: 1.2,
    name: 'Lost parchment', verb: 'Take the parchment',
  }));
}

// (taking one by E, the touch Use button, or a click/tap from anywhere: game/village.ts)
villageUse('parchment', {
  use(o) {
    const id = o.id.replace('parchment-', '');
    if (!questStarted() || questDone()) return;
    if (!collectParchment(id)) return;
    parchmentSounds.pickup();
    emit('parchmentTaken', id);
  },
  leave() { /* nothing opens */ },
  shows: () => false,
});

/** the hunt's API where the lab (and any late reader) finds it: `G.hollisQuest` where the game has it (`undefined`
 *  on a tree without the hunt, which the lab reads as "not in this tree") */
(G as unknown as { hollisQuest?: HollisQuestApi }).hollisQuest = {
  spots: PARCHMENTS,
  questAvailable,
  questStarted,
  questDone,
  questFound,
  questCount,
  questNeed: questNeed,
  parchmentShown,
};
