// Hollis's hunt in the training tracker's place (issue #929): a small card under the
// village's minimap, in the training's style, lit while the hunt is under way, out of doors
// and inside the houses alike (hud.ts stands the minimap's column there with this card alone), never in a run (a
// battleground's or the training grounds': from play, "Quest should not be visible if not complete in battle", where
// it stood under the fight's objectives and spoils).
// It stands beside the training's own card, never in its place, so a tutorial station and the
// hunt read together. All ten found, it says the hunt isn't done: the pages go back to Hollis,
// its next step lit in gold. Handed in, the artifact's card says the rest (ui/screens/artifact),
// and this one goes.
import { on } from '../events';
import { parchmentShown, questCount, questDone, questFound, questNeed, questStarted } from '../game/hollisQuest';
import { refreshParchments } from '../world/parchments';
import { refreshCirclet } from '../world/trophies/circlet';
import { HOLLIS_QUEST } from '../data/quests/hollis';
import { G } from '../state';
import { initQuestPanel } from './questPanel';

let root: HTMLElement, title: HTMLElement, count: HTMLElement, hint: HTMLElement, next: HTMLElement, doneLine: HTMLElement;
let shown = false;

/** whether the card is wanted now: the hunt under way (from its start to its hand-in: done, the artifact's card told
 *  it) and the hero in the village or its houses, where the hunt is, never in a run */
const wanted = (): boolean =>
  questStarted() && !questDone() && G.mode !== 'run' && G.arena?.place === 'village';

function render(): void {
  refreshParchments(parchmentShown);
  refreshCirclet(questDone());
  if (!wanted()) { setShown(false); return; }
  setShown(true);
  const n = questCount(), need = questNeed(), found = questFound();
  title.textContent = `Quest: ${HOLLIS_QUEST.title}`;
  count.textContent = `${n} of ${need} parchments`;
  hint.textContent = found
    ? 'All found. Bring them home to Brother Hollis for your reward.'
    : 'Find the lost parchments round the village and its houses.';
  next.textContent = found ? 'Return to Brother Hollis in the library' : '';
  doneLine.textContent = '';
  root.classList.toggle('found', found);
  root.classList.remove('done');
}

function setShown(on: boolean): void {
  if (on === shown) return;
  shown = on;
  root.classList.toggle('hidden', !on);
}

export function initQuestTracker(): void {
  root = document.querySelector<HTMLElement>('#quest')!;
  title = root.querySelector<HTMLElement>('.q-title')!;
  count = root.querySelector<HTMLElement>('.q-count')!;
  hint = root.querySelector<HTMLElement>('.q-hint')!;
  next = root.querySelector<HTMLElement>('.q-next')!;
  doneLine = root.querySelector<HTMLElement>('.q-done')!;
  // (drawn by the engine: the page's card is out of sight in the minimap's column, ui/questPanel.ts)
  initQuestPanel();
  render();
  on('questChanged', render);
}

/** its frame: the hunt's pages and the circlet refreshed (rooms build on demand: a page built while the hunt runs must
 *  still show at once), and the card drawn again as the hunt changes (the card's shown or not with the minimap's
 *  column, hud.ts `updateVillageMinimap`) */
export function updateQuestTracker(_visible: boolean): void {
  refreshParchments(parchmentShown);
  refreshCirclet(questDone());
  if (wanted() === shown) return;
  render();
}
