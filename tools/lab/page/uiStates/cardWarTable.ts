// The ten challenges and the medallion all share the War Table card.
import { chooseWarTable, setWarChallenge, setWarMode, warChallenge, warMode } from '../../../../src/game/warTable';
import { CHALLENGES, CHALLENGE_IDS } from '../../../../src/data/challenges';
import { boxOf } from '../lab';
import { selectTraining } from '../../../../src/ui/menus';
import { cardCanary, cardChecked, closeCard, openCard } from '../uiVillageCard';
import type { Steps } from '../uiKit';

let previous: ReturnType<typeof warChallenge>;
let before: ReturnType<typeof warMode>;
const STATE: Steps = {
  order: 249,
  async open(lab) {
    before = warMode();
    previous = warChallenge();
    setWarChallenge('armoured');
    chooseWarTable(true);
    setWarMode('challenge');
    selectTraining(true);
    await openCard(lab, 'warTable');
  },
  close() {
    chooseWarTable(false);
    setWarMode(before);
    setWarChallenge(previous);
    closeCard();
  },
  async check(canary, lab) {
    const found = await cardChecked(lab, 'warTable', canary);
    if (canary) return found;
    for (const mode of ['survival', 'gauntlet', 'custom', 'challenge'] as const) {
      document.querySelector<HTMLButtonElement>(`.war-mode[data-m="${mode}"]`)!.click();
      await lab.step(4);
      if (warMode() !== mode) found.problems.push(`War Table never switched to ${mode}`);
      for (const issue of (await cardChecked(lab, 'warTable', false)).problems) found.problems.push(`${mode} ${issue}`);
    }
    // A longer rule used to push the entire bottom-anchored card up under the pointer.
    const first = warChallenge();
    const anchors = ['#vcard', '#war-chals', '#opt-biome', '#war-lines', '#war-lines .wh-line:last-child', '#btn-start'];
    const top = (selector: string): number => boxOf(document.querySelector(selector)!).top;
    const initial = anchors.map(top);
    const shifts = anchors.map(() => 0);
    for (const id of [...CHALLENGE_IDS.filter((c) => c !== first), first]) {
      document.querySelector<HTMLButtonElement>(`.war-chal[data-c="${id}"]`)!.click();
      await lab.step(3);
      if (warChallenge() !== id || !document.querySelector('#wf-rule')!.textContent?.includes(CHALLENGES[id].how[0])) {
        found.problems.push(`War Table never switched to ${id}`);
      }
      anchors.forEach((selector, i) => {
        shifts[i] = Math.max(shifts[i], Math.abs(top(selector) - initial[i]));
      });
    }
    anchors.forEach((selector, i) => {
      const line = `${selector} moved ${shifts[i].toFixed(1)} px across ${CHALLENGE_IDS.length} challenges`;
      found.lines.push(line);
      if (shifts[i] > 0.5) found.problems.push(line);
    });
    return found;
  },
  canary: cardCanary,
};
export default STATE;
