// Game in progress (#956, net/watchJoin.ts): a player who joins a party already in a run is told so as the welcome
// comes, standing in the village, with Spectate (the run watched, as a banked player watches it) and Stay in the
// village. A click or a tap picks; Esc stays. It goes by itself once there's nothing to say: the party back in the
// village, a run of the joiner's own started, or the room left.
import { G } from '../../../state';
import { BIOMES } from '../../../data/biomes';
import { session, partnerInRun } from '../../../net/session';
import type { RunWatch } from '../../../net/watchJoin';
import { sfx } from '../../../core/audio';
import { isJoining } from '../../readying';
import { dialog } from '../../dialogs';
import { screen } from '../../screenKit';

let box: HTMLElement | null = null;
let up = false;
let offered: RunWatch | null = null;
let onWatch: ((w: RunWatch) => void) | null = null;
/** the party's run seen under way here since it showed (the host's first report may come after the welcome) */
let seenOn = false;

/** The popup shown: the run to watch (`w`; none, a run that can't be watched: Stay alone), `watch` called on Spectate. */
export function showInProgress(w: RunWatch | null, watch: (w: RunWatch) => void): void {
  if (!box) return;
  offered = w;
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

function show(on: boolean): void {
  up = on;
  box?.classList.toggle('hidden', !on);
  if (!on) { offered = null; onWatch = null; }
}

dialog({ open: () => up, close: () => show(false) });

screen({
  init() {
    box = document.getElementById('in-progress');
    if (!box) return;
    box.querySelector<HTMLButtonElement>('.ip-watch')!.addEventListener('click', (e) => {
      e.stopPropagation();
      sfx.click();
      const w = offered, watch = onWatch;
      show(false);
      if (w && watch) watch(w);
    });
    box.querySelector<HTMLButtonElement>('.ip-stay')!.addEventListener('click', (e) => {
      e.stopPropagation();
      sfx.click();
      show(false);
    });
    // (a press on the popup is its own, never the village's beneath it)
    box.addEventListener('pointerdown', (e) => e.stopPropagation());
  },
  frame() {
    if (!up) return;
    const on = partnerInRun();
    if (on) seenOn = true;
    if (G.mode !== 'menu' || session.status !== 'joined' || isJoining() || (seenOn && !on)) show(false);
  },
});
