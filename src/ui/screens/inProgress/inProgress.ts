// Game in progress (#956, net/watchJoin.ts): a player who joins a party already in a run is told so as the welcome
// comes, standing in the village, with Spectate (the run watched, as a banked player watches it) and Stay in the
// village. A click or a tap picks; Esc stays. It goes by itself once there's nothing to say: the party back in the
// village, a run of the joiner's own started, or the room left.
//
// Stayed in the village, he can still watch (from Kenneth: "a small button that's always there while the party's run
// is going"): Match in progress · Spectate, under the room's badge at the top (`#coop-bar`), by a click, a tap or O,
// for as long as the party's run lasts and he isn't watching it; it does what the popup's Spectate does. Back in the
// village from watching while the run goes on, it's there again.
import { drawInProgress } from './inProgressSheet';
import { shownBox } from '../../kit/press';
import { G } from '../../../state';
import { BIOMES } from '../../../data/biomes';
import { session, partnerInRun } from '../../../net/session';
import type { RunWatch } from '../../../net/watchJoin';
import { wasPressed } from '../../../core/input';
import { sfx } from '../../../core/audio';
import { isJoining } from '../../readying';
import { dialog, dialogOpen } from '../../dialogs';
import { heroSelectOpen } from '../../heroSelect';
import { screen } from '../../screenKit';

/** the space between the room's badge and the button under it (css px) */
const UNDER_BADGE = 6;
/** where the button stands with no badge shown (css px from the top): under the crest's name */
const NO_BADGE_TOP = 64;

let box: HTMLElement | null = null;
let button: HTMLButtonElement | null = null;
let up = false;
/** the party's run as last told or seen, while it lasts (null: none to watch) */
let offered: RunWatch | null = null;
let onWatch: ((w: RunWatch) => void) | null = null;
/** the party's run seen under way here since it was told (the host's first report may come after the welcome) */
let seenOn = false;
/** whether the button shows, and where it was last placed, each written only as it changes */
let buttonShown = false;
let placed = '';

/** The popup shown: the run to watch (`w`; none, a run that can't be watched: Stay alone), `watch` called on Spectate
 *  (by the popup, or later by the button). */
export function showInProgress(w: RunWatch | null, watch: (w: RunWatch) => void): void {
  if (!box) return;
  offered = w ? { ...w } : null;
  onWatch = watch;
  seenOn = false;
  const where = w ? `in the ${BIOMES[w.biome].title}` : '';
  box.querySelector('.ip-what')!.textContent = !w ? 'Your party is in a fight you can\'t join now.'
    : w.training ? `Your party is training at wave ${w.wave} ${where}.` : `Your party is fighting wave ${w.wave} ${where}.`;
  box.querySelector('.ip-then')!.textContent = w
    ? 'Watch them until they\'re back, or wait here in the village. You\'ll join their next run.'
    : 'Wait here in the village: you\'ll join their next run.';
  box.querySelector('.ip-watch')!.classList.toggle('hidden', !w);
  show(true);
}

/** Whether the popup is up (the lab reads it). */
export const inProgressShown = (): boolean => up;
/** Whether the Spectate button shows (the lab reads it). */
export const spectateButtonShown = (): boolean => buttonShown;

function show(on: boolean): void {
  up = on;
  box?.classList.toggle('hidden', !on);
}

/** The party's run watched, as told or as last seen (its wave the latest this game knew). */
function watch(): void {
  const w = offered;
  const begin = onWatch;
  if (!w || !begin) return;
  sfx.click();
  show(false);
  begin({ ...w });
}

/** Whether the button should show now: the party in a run this game can watch, and nothing over the village. */
function buttonWanted(): boolean {
  if (!offered || !onWatch || up || G.mode !== 'menu' || session.status !== 'joined') return false;
  if (!partnerInRun() || isJoining() || dialogOpen() || heroSelectOpen() || G.menuOpen) return false;
  return true;
}

/** The button put under the room's badge (or where it would stand), written only as its place changes. */
function placeButton(at: HTMLElement): void {
  const badge = document.getElementById('coop-bar');
  // (where the badge is drawn: the page's own is out of sight, `coopBarSheet.ts`)
  const box = badge && !badge.classList.contains('hidden') ? shownBox(badge) : null;
  const top = box && box.height > 0 ? box.bottom + UNDER_BADGE : NO_BADGE_TOP;
  const middle = box && box.width > 0 ? box.left + box.width / 2 : innerWidth / 2;
  const where = `${Math.round(top)} ${Math.round(middle)}`;
  if (where === placed) return;
  placed = where;
  at.style.top = `${Math.round(top)}px`;
  at.style.left = `${Math.round(middle)}px`;
}

/** The party's run kept while it lasts (its wave followed while watching it), let go once it's over or the room is. */
function followRun(): void {
  const on = partnerInRun();
  if (on) seenOn = true;
  if (offered && G.mode === 'run' && G.player.out === 'watching' && G.run) offered.wave = G.run.wave;
  if (session.status !== 'joined' || (G.mode === 'menu' && seenOn && !on)) {
    offered = null;
    seenOn = false;
  }
}

dialog({ open: () => up, close: () => show(false) });

screen({
  init() {
    box = document.getElementById('in-progress');
    button = document.querySelector<HTMLButtonElement>('#watch-run');
    if (!box || !button) return;
    drawInProgress();
    box.querySelector<HTMLButtonElement>('.ip-watch')!.addEventListener('click', (e) => {
      e.stopPropagation();
      watch();
    });
    box.querySelector<HTMLButtonElement>('.ip-stay')!.addEventListener('click', (e) => {
      e.stopPropagation();
      sfx.click();
      show(false);
    });
    // (a press on the popup or the button is its own, never the village's beneath it)
    box.addEventListener('pointerdown', (e) => e.stopPropagation());
    button.addEventListener('pointerdown', (e) => e.stopPropagation());
    button.addEventListener('click', (e) => {
      e.stopPropagation();
      button?.blur();
      watch();
    });
  },
  frame() {
    followRun();
    if (up && (G.mode !== 'menu' || session.status !== 'joined' || isJoining() || (seenOn && !partnerInRun()))) show(false);
    if (!button) return;
    const wanted = buttonWanted();
    if (wanted !== buttonShown) {
      buttonShown = wanted;
      button.classList.toggle('hidden', !wanted);
    }
    if (!wanted) return;
    placeButton(button);
    if (wasPressed('o')) watch();
  },
});
