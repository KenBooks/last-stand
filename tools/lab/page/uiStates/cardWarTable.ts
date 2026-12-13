// The ten challenges and the medallion all share the War Table card.
import { chooseWarTable, setWarChallenge, setWarMode, warChallenge, warMode } from '../../../../src/game/warTable';
import { CHALLENGES, CHALLENGE_IDS } from '../../../../src/data/challenges';
import { trialKey, type TrialRecords } from '../../../../src/data/trials';
import { G } from '../../../../src/state';
import { drawnFor } from '../../../../src/ui/kit/press';
import { boxOf, scrollMoreOf } from '../lab';
import { renderLobbyOptions, selectTraining } from '../../../../src/ui/menus';
import { cardCanary, cardChecked, closeCard, openCard } from '../uiVillageCard';
import type { Steps } from '../uiKit';

let previous: ReturnType<typeof warChallenge>;
let records: TrialRecords | undefined;
let before: ReturnType<typeof warMode>;
const STATE: Steps = {
  order: 249,
  async open(lab) {
    before = warMode();
    previous = warChallenge();
    records = G.profile.records.trials;
    // Include the longest hints with a best time, and exercise both full and empty boards.
    const trials = G.profile.records.trials = { ...records };
    for (const id of ['glass', 'unseen', 'armoured'] as const) {
      trials[trialKey(id, G.arena.biome)] = Array.from({ length: id === 'armoured' ? 5 : 1 }, (_, i) =>
        ({ t: (id === 'unseen' ? 3714.7 : id === 'glass' ? 674.5 : 214.7) + i * 9.6,
          reached: 10, kills: 100, with: [], at: Date.UTC(2026, 10, 23 - i) }));
    }
    setWarChallenge('armoured');
    chooseWarTable(true);
    setWarMode('challenge');
    selectTraining(true);
    await openCard(lab, 'warTable');
  },
  close() {
    G.profile.records.trials = records;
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
    // The lab normally requests reduced motion. Verify both the moving selection and its still version.
    const activeOpacity = () => drawnFor(document.querySelector<HTMLElement>('.war-chal.on')!)?.opacity;
    if (activeOpacity() !== 1) found.problems.push('War Table animated with reduced motion');
    await lab.reduceMotion(false);
    try {
      await lab.step(2);
      document.querySelector<HTMLButtonElement>('.war-chal[data-c="weak"]')!.click();
      await lab.step(2);
      const during = activeOpacity();
      await lab.step(14);
      if (!during || during >= 1 || activeOpacity() !== 1) found.problems.push('War Table selection did not fade in and settle');
    } finally {
      await lab.reduceMotion(true);
      document.querySelector<HTMLButtonElement>(`.war-chal[data-c="${first}"]`)!.click();
      await lab.step(4);
    }
    const board = document.querySelector('#war-rows')!;
    if (board.querySelectorAll('.wb-row').length !== 5 || scrollMoreOf(board) > 0.5) {
      found.problems.push(`War Table no longer fits five solo times (${scrollMoreOf(board)} px overflow)`);
    }
    for (const chip of document.querySelectorAll('.war-chal')) {
      const outer = boxOf(chip), words = boxOf(chip.querySelector('.wc-text')!);
      const icon = boxOf(chip.querySelector('.wc-icon')!), title = boxOf(chip.querySelector('.wc-name')!);
      const hint = boxOf(chip.querySelector('.wc-line')!);
      const time = boxOf(chip.querySelector('.wc-best')!);
      if (chip.classList.contains('done')) {
        if (!time.width || title.height > icon.height * 1.5 || time.left < title.right || Math.abs(time.right - words.right) > 1
          || Math.abs(time.top + time.height / 2 - title.top - title.height / 2) > 1 || time.bottom > hint.top + 1) {
          found.problems.push(`War Table best time misplaced for ${chip.getAttribute('data-c')}`);
        }
      } else if (time.width) found.problems.push('War Table showed a time for an uncleared challenge');
      if (!hint.height || Math.abs(hint.left - title.left) > 1) found.problems.push('War Table lost or misaligned a challenge hint');
      if (Math.abs(icon.top + icon.height / 2 - title.top - title.height / 2) > 1) {
        found.problems.push('War Table challenge icon is off its title line');
      }
      if (words.top < outer.top - 0.5 || words.bottom > outer.bottom + 0.5) {
        found.problems.push(`${chip.getAttribute('data-c')} text overflows its challenge button`);
      }
    }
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
    // Change only the lab hero's in-memory boards, then return to the unclaimed three-stone view.
    const trials = G.profile.records.trials!, quest = G.profile.questChallenges;
    const sample = trials[trialKey('armoured', G.arena.biome)];
    try {
      for (const n of [0, 1, 5, CHALLENGE_IDS.length]) {
        G.profile.questChallenges = { done: n > 1 };
        G.profile.records.trials = Object.fromEntries(CHALLENGE_IDS.slice(0, n).map((id) => [trialKey(id, G.arena.biome), sample]));
        renderLobbyOptions();
        await lab.step(4);
        const reward = document.getElementById('war-reward')!;
        const counter = reward.querySelector('.wr-count')!.textContent;
        const charge = reward.querySelector('.wr-line')!.textContent;
        const next = reward.querySelector('.wr-next')!.textContent;
        const expected = !n ? 'unlock' : n === 1 ? 'Hollis' : n === CHALLENGE_IDS.length ? 'Fully charged' : 'new clear';
        if (counter !== `${n} / ${CHALLENGE_IDS.length}` || !charge?.includes(`+${Math.max(1, n)}%`) || !next?.includes(expected)) {
          found.problems.push(`War Table reward is wrong at ${n} clears`);
        }
      }
    } finally {
      G.profile.records.trials = trials;
      G.profile.questChallenges = quest;
      renderLobbyOptions();
      await lab.step(4);
    }
    return found;
  },
  canary: cardCanary,
};
export default STATE;
