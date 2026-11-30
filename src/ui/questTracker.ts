// Hollis's hunt in the training tracker's place (issue #929): a small card under the
// village's minimap, in the training's style, lit while the hunt is under way. It stands
// beside the training's own card, never in its place, so a tutorial station and the hunt
// read together; finished, it says the circlet waits in the house of records, then goes.
import { on } from '../events';
import { parchmentShown, questCount, questDone, questNeed, questStarted } from '../game/hollisQuest';
import { refreshParchments } from '../world/parchments';
import { refreshCirclet } from '../world/trophies/circlet';
import { HOLLIS_QUEST } from '../data/quests/hollis';

let root: HTMLElement, title: HTMLElement, count: HTMLElement, hint: HTMLElement, doneLine: HTMLElement;
let shown = false;

function render(): void {
  refreshParchments(parchmentShown);
  refreshCirclet(questDone());
  if (!questStarted()) { setShown(false); return; }
  setShown(true);
  const n = questCount(), need = questNeed();
  title.textContent = `Quest: ${HOLLIS_QUEST.title}`;
  count.textContent = questDone() ? `Complete (${need} of ${need})` : `${n} of ${need} parchments`;
  hint.textContent = questDone()
    ? `Reward: ${HOLLIS_QUEST.rewardItem} waits in the house of records (${HOLLIS_QUEST.rewardShort}).`
    : 'Find the lost parchments round the village and its houses.';
  doneLine.textContent = questDone() ? 'Quest complete.' : '';
  root.classList.toggle('done', questDone());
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
  doneLine = root.querySelector<HTMLElement>('.q-done')!;
  render();
  on('questChanged', render);
}

/** its frame: shown in the village while the hunt is under way (the training's own card
 *  stands too: `updateTrainingTracker` owns that one, this one its own) */
export function updateQuestTracker(visible: boolean): void {
  // (rooms build on demand: a page built while the hunt runs must still show at once)
  refreshParchments(parchmentShown);
  refreshCirclet(questDone());
  const show = visible && questStarted();
  if (show === shown) return;
  render();
}
