// The war table's challenges (#995 at the table, #981's list: "Add Challenge Modifiers to Game Mode"): a gauntlet run
// (data/trials.ts, waves 1 to `TRIAL.gauntlet.waves` back to back against the clock) under one rule that makes it harder,
// each with its own board of fastest clears on every battleground. #981's twelfth, the Survival Challenge, is the
// table's Survival mode; its third, random gear, is left for later (a run's gear is the hero's own, kept and saved).
// What each rule does is read where it acts: the foes' size, life, speed and armour (entities/enemy.ts), the hero's
// start, healing and skills (game/run.ts, entities/player.ts), a wave's time (game/run.ts) and what the screen shows
// (ui/sightVeil.ts). game/warTable.ts holds the one picked; ui/warTable.ts offers them.

/** A challenge's id. Not one of data/trials.ts `TRIAL_IDS`: a board is kept under either. */
export type ChallengeId =
  | 'weak' | 'noheal' | 'giants' | 'swift' | 'basic' | 'timed' | 'glass' | 'unseen' | 'armoured' | 'sight';
export const CHALLENGE_IDS: readonly ChallengeId[] = ['weak', 'noheal', 'giants', 'swift', 'basic', 'timed', 'glass', 'unseen', 'armoured', 'sight'];

/** What a challenge changes, each unset where it leaves the run as the gauntlet has it. */
export interface ChallengeRules {
  /** the share of his Health each hero begins the run with */
  startLife?: number;
  /** no Health comes back: heals, potions and regeneration give nothing (a partner raised still rises) */
  noHeal?: true;
  /** the foes' size, Health, speed, damage multiplier and flat protection per hit */
  size?: number;
  life?: number;
  speed?: number;
  taken?: number;
  armour?: { block: number; cap: number };
  /** only the basic attack (the left mouse button's skill) can be used */
  basicOnly?: true;
  /** each wave must be cleared within this many seconds: wave `w`'s is `base + per * w`, a boss wave's `boss` more */
  waveLimit?: { base: number; per: number; boss: number };
  /** the share of a foe's blow the heroes take (Glass Cannon: theirs land as much harder as the foes take of the heroes',
   *  `taken`) */
  hurt?: number;
  /** foes wear a shimmering cloak */
  unseen?: true;
  /** how far the hero sees through the mist (m) */
  sight?: number;
}

export interface ChallengeDef {
  name: string;
  /** a line under its name on its chip */
  line: string;
  /** what it changes, a line each, shown before the gauntlet's own lines */
  how: readonly string[];
  rules: ChallengeRules;
}

// A volley of light hits loses more to armour than one heavy strike of the same total.
const ARMOUR = { block: 80, cap: 0.6 };
const SIGHT = 6;
export const REVEAL_SECONDS = 1;
/** Seconds for Invisible Threat to fade into view, then back to a shimmer after the reveal ends. */
export const CLOAK_FADE = { appear: 0.24, vanish: 0.48 };

export const CHALLENGES: Record<ChallengeId, ChallengeDef> = {
  weak: {
    name: 'Weak Start', line: 'Begin at half Health',
    how: ['Every hero begins the run at half their Health.'],
    rules: { startLife: 0.5 },
  },
  noheal: {
    name: 'No Healing', line: 'No Health comes back',
    how: ['Heals, potions and regeneration give nothing. A fallen partner can still be raised.'],
    rules: { noHeal: true },
  },
  giants: {
    name: 'Giant Foes', line: 'Twice the Health',
    how: ['Foes are 50% larger and have twice their usual Health.'],
    rules: { size: 1.5, life: 2 },
  },
  swift: {
    name: 'Fast Foes', line: 'Foes move 50% faster',
    how: ['All foes move 50% faster.'],
    rules: { speed: 1.5 },
  },
  basic: {
    name: 'No Abilities', line: 'Basic attacks only',
    how: ['Use your basic attack. All other skills are locked.'],
    rules: { basicOnly: true },
  },
  timed: {
    name: 'Time Limit', line: 'Race the clock',
    how: ['Each wave has its own time limit, shown over the field. Run out and the challenge ends.'],
    rules: { waveLimit: { base: 50, per: 10, boss: 60 } },
  },
  // (in Darkness's place: from play, "Limited vision is the one, darkness useless though, replace with something else")
  glass: {
    name: 'Glass Cannon', line: '2× damage both ways',
    how: ['You deal and take twice the usual damage.'],
    rules: { taken: 2, hurt: 2 },
  },
  unseen: {
    name: 'Invisible Threat', line: 'Watch for a shimmer',
    how: [`Foes appear while aiming and for ${REVEAL_SECONDS} second after firing, dealing damage or taking damage.`],
    rules: { unseen: true },
  },
  armoured: {
    name: 'Armoured Foes', line: 'Favour heavy hits',
    how: [`Armour absorbs ${ARMOUR.cap * 100}% of each hit, up to ${ARMOUR.block} damage. Heavy hits break through.`],
    rules: { armour: ARMOUR },
  },
  sight: {
    name: 'Limited Vision', line: `Fog beyond ~${SIGHT} m`,
    how: [`Fog hides foes beyond about ${SIGHT} m. Shooters appear as they aim and for ${REVEAL_SECONDS} second after firing.`],
    rules: { sight: SIGHT },
  },
};

/** Wave `wave`'s time limit under `rules` (s), or none. */
export function waveLimitOf(rules: ChallengeRules | null, wave: number, boss: boolean): number | null {
  const l = rules?.waveLimit;
  return l ? l.base + l.per * wave + (boss ? l.boss : 0) : null;
}

/** Whether `id` names a challenge (as told over the link, or kept on a profile). */
export const isChallenge = (id: unknown): id is ChallengeId => CHALLENGE_IDS.includes(id as ChallengeId);
