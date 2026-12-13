// The ten challenges and the medallion all share the War Table card.
import { chooseWarTable, setWarChallenge, setWarMode, warChallenge, warMode } from '../../../../src/game/warTable';
import { CHALLENGES, CHALLENGE_IDS } from '../../../../src/data/challenges';
import { trialKey, type TrialRecords } from '../../../../src/data/trials';
import { G } from '../../../../src/state';
import { seedTableRecords } from '../../../../src/dev/pr1377';
import { drawnFor } from '../../../../src/ui/kit/press';
import { elementAt } from '../../../../src/ui/kit/forward';
import { finishMotion } from '../../../../src/ui/kit/motion';
import { boxOf, middleOf, scrollMoreOf } from '../lab';
import { mouseBack } from '../uiTouch';
import { renderLobbyOptions, selectTraining } from '../../../../src/ui/menus';
import { cardCanary, cardChecked, closeCard, openCard } from '../uiVillageCard';
import { asked, type Steps } from '../uiKit';

let previous: ReturnType<typeof warChallenge>;
let records: TrialRecords | undefined;
let before: ReturnType<typeof warMode>;

const emblems = [['#war-reward', '.wr-pendant'], ['#war-feature', '.wf-crest']] as const;
const picture = (selector: string) => drawnFor(document.querySelector(selector)!)?.inside[0]?.said;
const centre = (selector: string) => middleOf(document.querySelector(selector)!);
const inView = (selector: string) => boxOf(document.querySelector(selector)!).bottom <= boxOf(document.querySelector('.vc-window')!).bottom + 1;

const STATE: Steps = {
  order: 249,
  async open(lab) {
    before = warMode();
    previous = warChallenge();
    records = G.profile.records.trials;
    // Include the longest hints with a best time, and exercise both full and empty boards.
    G.profile.records.trials = { ...records };
    seedTableRecords();
    setWarChallenge('armoured');
    chooseWarTable(true);
    setWarMode('challenge');
    selectTraining(true);
    await openCard(lab, 'warTable');
  },
  async pictures(lab) {
    const pictures = [];
    for (const mode of ['survival', 'gauntlet', 'custom', 'challenge']) {
      document.querySelector<HTMLButtonElement>(`.war-mode[data-m="${mode}"]`)!.click();
      await lab.step(5);
      if (mode !== 'challenge') pictures.push(await lab.screen(`warTable-${mode}`));
    }
    await lab.reduceMotion(false);
    try {
      for (const [panel, art] of emblems) {
        if (!inView(panel)) continue;
        await lab.mouseTo(centre(panel));
        // Catch the scenery at both extremes of its 5.6 s pan, where a seam would show.
        const panorama = panel === '#war-feature';
        if (panorama) {
          await lab.step(28);
          pictures.push(await lab.screenNow('warTable-seal-shine', [], panel));
        }
        await lab.step(panorama ? 56 : 20);
        pictures.push(await lab.screenNow(`warTable-hover-${art.slice(4)}`, [], panel));
        if (panorama) {
          await lab.step(168);
          pictures.push(await lab.screenNow('warTable-crest-left', [], panel));
        }
        await lab.mouseTo(centre('#war-modes'));
      }
    } finally {
      await lab.reduceMotion(true);
      await lab.step(2);
    }
    return pictures;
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
    // Stress the longest name with an hour-long record after taking the preview picture.
    const key = trialKey('unseen', G.arena.biome);
    const trialsBefore = G.profile.records.trials!;
    G.profile.records.trials = { ...trialsBefore, [key]: [{ ...trialsBefore[key][0], t: 3714.7 }] };
    if (seedTableRecords() || G.profile.records.trials[key][0].t !== 3714.7) found.problems.push('War Table seed replaced a time');
    for (const mode of ['survival', 'gauntlet', 'custom', 'challenge'] as const) {
      document.querySelector<HTMLButtonElement>(`.war-mode[data-m="${mode}"]`)!.click();
      await lab.step(4);
      if (warMode() !== mode) found.problems.push(`War Table never switched to ${mode}`);
      if (mode === 'custom') {
        const body = boxOf(document.querySelector('.vc-window')!);
        const rule = boxOf(document.querySelector('#opt-ghost')!);
        const count = document.querySelector('#war-roster-count')!.textContent;
        const total = document.querySelectorAll('.war-kind').length;
        if (!total || count !== `${total} / ${total}`) found.problems.push('War Table roster count is wrong');
        if (innerWidth / innerHeight >= 2 && rule.bottom > body.bottom + 0.5) {
          found.problems.push('War Table practice controls are below the fold');
        }
      }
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
    for (const [panel, art] of emblems) {
      const initialPicture = picture(art);
      if (!inView(panel)) continue;
      await lab.mouseTo(centre(panel));
      await lab.step(2);
      if (!initialPicture || initialPicture !== picture(art)) found.problems.push(`War Table ${art} not still with reduced motion`);
      await lab.mouseTo(centre('#war-modes'));
    }
    await lab.reduceMotion(false);
    try {
      await lab.step(2);
      for (const [panel, art] of emblems) {
        if (!inView(panel)) continue;
        const rest = picture(art);
        await lab.mouseTo(centre(panel));
        await lab.step(4);
        const moving = picture(art);
        await lab.mouseTo(centre('#war-modes'));
        await lab.step(3);
        if (!moving || moving === rest || moving === picture(art)) found.problems.push(`War Table ${art} never moved`);
        finishMotion();
        await lab.step(2);
        if (picture(art) !== rest) found.problems.push(`War Table ${art} never settled`);
      }
      document.querySelector<HTMLButtonElement>('.war-chal[data-c="weak"]')!.click();
      await lab.step(2);
      const during = activeOpacity();
      await lab.step(14);
      if (!during || during >= 1 || activeOpacity() !== 1) found.problems.push('War Table selection did not fade in and settle');
      const frame = () => boxOf(document.querySelector('#vcard')!);
      // A settled screen misses the work on a click and during the 240 ms resize. Measure
      // those separately with the browser's clock, leaving the animation on the lab clock.
      const switchTo = async (mode: ReturnType<typeof warMode>) => {
        const sizes = [frame()], times: number[] = [];
        const button = document.querySelector<HTMLButtonElement>(`.war-mode[data-m="${mode}"]`)!;
        const now = window.__labClock.realNow;
        const start = now();
        button.click();
        const click = now() - start;
        for (let i = 0; i < 20; i++) {
          const began = now();
          await lab.step(1);
          times.push(now() - began);
          sizes.push(frame());
        }
        if (warMode() !== mode) found.problems.push(`War Table never switched to ${mode} with motion enabled`);
        if (asked.cost) {
          const first = times.shift()!;
          times.sort((a, b) => a - b);
          found.lines.push(`War Table to ${mode} (ms): click ${click.toFixed(1)}, first frame ${first.toFixed(1)}, `
            + `next 19 median ${times[9].toFixed(1)}, max ${times[18].toFixed(1)}`);
        }
        return sizes;
      };
      const sizes = await switchTo('survival');
      for (const axis of ['width', 'height'] as const) {
        const start = sizes[0][axis], end = sizes[sizes.length - 1][axis];
        const lo = Math.min(start, end), hi = Math.max(start, end);
        const middle = sizes.filter((s) => s[axis] > lo + 1 && s[axis] < hi - 1);
        found.lines.push(`War Table ${axis} ${start.toFixed(1)} to ${end.toFixed(1)} via ${middle.length} frames`);
        if (hi - lo > 6 && (middle.length < 2 || sizes.some((s) => s[axis] < lo - 1 || s[axis] > hi + 1))) {
          found.problems.push(`War Table ${axis} jumped: ${sizes.map((s) => Math.round(s[axis])).join(' ')}`);
        }
      }
      const timed = frame();
      let movement = 0;
      for (const mode of ['gauntlet', 'survival'] as const) {
        for (const box of await switchTo(mode)) {
          movement = Math.max(movement, Math.abs(box.width - timed.width), Math.abs(box.height - timed.height),
            Math.abs(box.left - timed.left), Math.abs(box.top - timed.top));
        }
      }
      const line = `War Table moved ${movement.toFixed(1)} px between Survival and Gauntlet`;
      found.lines.push(line);
      if (movement > 0.5) found.problems.push(line);
      if (asked.cost) {
        await switchTo('custom');
        await switchTo('challenge');
      }
    } finally {
      await lab.reduceMotion(true);
      document.querySelector<HTMLButtonElement>('.war-mode[data-m="challenge"]')!.click();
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
        const clock = boxOf(chip.querySelector('.wc-clock')!);
        if (!time.width || title.height > icon.height * 1.5 || hint.height > icon.height || time.left <= Math.max(title.right, hint.right)
          || time.right > outer.right || clock.width < 1 || clock.left <= time.left || clock.right > time.right + 0.5
          || Math.abs(time.top + time.height / 2 - words.top - words.height / 2) > 1) {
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
    const trials = trialsBefore, quest = G.profile.questChallenges;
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
    // Tap the text, away from the artwork. A finger leaves before the first frame is drawn.
    await lab.reduceMotion(false);
    try {
      await lab.step(2);
      for (const [panel, art] of emblems) {
        if (!inView(panel)) continue;
        const at = centre(panel === '#war-feature' ? '.wf-name' : '.wr-name');
        const target = elementAt(at.x, at.y);
        if (!target?.closest(panel)) found.problems.push(`War Table ${panel} at ${at.x},${at.y} hit ${target?.id}.${target?.className}`);
        await lab.tap(at);
        await lab.step(4);
        const tapped = picture(art);
        await lab.step(3);
        if (!tapped || tapped === picture(art)) found.problems.push(`War Table ${art} ignored a tap at ${at.x},${at.y}`);
        finishMotion();
        await lab.step(2);
      }
    } finally {
      await lab.reduceMotion(true);
      await mouseBack(lab);
    }
    return found;
  },
  canary: cardCanary,
};
export default STATE;
