// The fight's loading bar. The lobby shows before the fight's and the other heroes' programs are compiled
// (game/warmup.ts warmTheRest): pressed before they are, Start (or a class, save slot, biome or co-op pick) shows how
// far along their warm-up is, in the middle of the dimmed lobby, and goes ahead once it's done (game/warm.ts). It says
// what it readies, the latest press's: the fight, the hero picked, the save slot, the battleground, co-op. A co-op
// guest's start shows it too, warm or not, over whatever the guest has open, until its run has begun (`showJoining`).
import { isReadying, onReadying, readyingGlide, readyingLabel, readyingShare } from '../game/warm';
import { BIOMES, BIOME_IDS, type BiomeId } from '../data/biomes';
import { SAVE_SLOTS } from '../loot/saveSlots';

/** What each press readies, as the bar says it (each `whenWarm`'s label): Start the fight (a guest's start too), the
 *  hero selection screen the heroes, a battleground pick its battleground, a save slot pick its slot, a co-op room co-op. */
export const READYING = {
  fight: 'Readying the fight',
  heroes: 'Readying the heroes',
  biome: (biome: BiomeId): string => `Readying ${BIOMES[biome].title}`,
  slot: (slot: number): string => `Readying slot ${slot}`,
  coop: 'Readying co-op',
  /** a co-op guest's, from the host's start till its run has begun (its fight's programs warm or not) */
  join: 'Joining the fight',
  /** a duel begun, its first round waiting for every game in it (game/duel.ts `enterDuel`) */
  duel: 'Waiting for players',
  /** a boss readied at its wave, as Continue leads into it (game/bossReady.ts) */
  boss: (short: string): string => `Readying ${short}`,
};

/** every boss's short name, each biome's ladder's and those of its boss waves */
const bossShorts = (): string[] => BIOME_IDS.flatMap((id) => [
  ...BIOMES[id].bosses.map((rung) => rung.short),
  ...(BIOMES[id].bossWaves ?? []).map((wave) => wave.short),
]);

/** Every label the bar can show (tools/lab `ui --states readyingHeroes` lays each out on its screen). */
export const readyingLabels = (): string[] => [
  READYING.fight,
  READYING.heroes,
  ...BIOME_IDS.map(READYING.biome),
  ...SAVE_SLOTS.map(READYING.slot),
  READYING.coop,
  READYING.join,
  READYING.duel,
  ...bossShorts().map(READYING.boss),
];

const el = (): HTMLElement => document.getElementById('readying')!;

/** whether a co-op guest is joining the run its host started (`showJoining`) */
let joining = false;

/** How far a guest joining its host's run has got (0 to 1): its fight's warm-up, or all the way once it's warm. */
export const joiningShare = (): number => (isReadying() ? readyingShare() : 1);
export const isJoining = (): boolean => joining;

/** a duel's first round waiting for every game in it: how many are in (0 to 1), or null (`showDuelWait`) */
let duelIn: number | null = null;

function paint(): void {
  const bar = el();
  const on = isReadying() || joining || duelIn !== null;
  bar.classList.toggle('on', on);
  // (a duel's arena hidden whole till its first round: no one seen where he stood before it, #406's spawns)
  bar.classList.toggle('duel', duelIn !== null && !joining && !isReadying());
  // (over the hall of heroes, the save slots and the dialogs: a guest's start isn't its own press, and it may be
  // anywhere in its lobby as the host's comes)
  bar.classList.toggle('join', joining);
  bar.style.setProperty('--p', String(joining ? joiningShare() : isReadying() || duelIn === null ? readyingShare() : duelIn));
  // (a step that holds the page, a biome's build: the fill glides over its guessed time, the compositor drawing it
  // while the page is held, where it stood still and then leapt)
  const glide = readyingGlide();
  if (glide > 0) bar.style.setProperty('--glide', `${Math.round(glide)}ms`);
  else bar.style.removeProperty('--glide');
  // (a class pick said "Readying the fight": the text was the page's own, whatever was waiting)
  if (on) bar.querySelector('.rd-sub')!.textContent = joining ? READYING.join : isReadying() || duelIn === null ? readyingLabel() : READYING.duel;
}

/** A duel begun on this game, its first round not yet called (game/duel.ts): the bar over its arena, dark, filled by
 *  how many of the players are in it, till the host calls the round and everyone stands at his gate (from play:
 *  "lets just have loading, then spawn in but across the map"). null lets it go. */
export function showDuelWait(share: number | null): void {
  if (share === duelIn) return;
  duelIn = share;
  paint();
}

/** A co-op guest's start (main.ts `guestStarted`): the bar shown from the host's start till the guest's run has begun,
 *  its fight's programs warm or not (from play: party members "may see none while waiting for the battle to begin",
 *  #561). */
export function showJoining(on: boolean): void {
  joining = on;
  paint();
}

export function initReadying(): void { onReadying(paint); }

/** The bar shown under the loading screen, full, its label set (hidden again as the lobby is entered, `paint`): its
 *  first raster builds Chrome's own programs for its shadows, gradient and text on the GPU's process, and as a first
 *  visit's Start showed it they were built with ANGLE's threads busy compiling the fight's, one of them waiting 121 ms
 *  for a thread, the bar's first frames held 132 ms (`npm run stalls -- --scenario boot --angle`). */
export function layOutReadyingAhead(): void {
  const bar = el();
  bar.classList.add('on');
  bar.style.setProperty('--p', '1');
  bar.querySelector('.rd-sub')!.textContent = READYING.fight;
}

/** The bar as the warm-ups have it: hidden but while something waits for them. */
export const settleReadying = (): void => paint();
