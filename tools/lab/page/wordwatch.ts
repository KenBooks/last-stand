// Compare the actual per-recipient payloads. Play practice through the tavern's buttons on the lab clock.
import { frameRect } from '../../../src/core/renderer';
import { FAMILIES } from '../../../src/data/wordwatch';
import { actor, deal, play, view } from '../../../src/ui/screens/wordwatch/rules';
import { approach, cells, part, sitDown } from './uiStates/wordwatch';
import { drawnCanvas } from './pixels';
import { boxOf, middleOf, type Lab, type Pictured, type Report } from './lab';
import { SCREENS } from './decorMenuText';

async function layouts(lab: Lab, problems: string[], moments: Pictured[]): Promise<void> {
  const was = { width: innerWidth, height: innerHeight, ratio: devicePixelRatio };
  const sizes = [...SCREENS.map(s => s.screen), { width: 384, height: 832, ratio: 3 }, { width: 360, height: 740, ratio: 3 }];
  await lab.reduceMotion(true);
  for (const size of sizes) {
    await lab.showOn(size);
    await lab.step(6);
    const name = size.width + 'x' + size.height;
    const top = boxOf(part('top')), bottom = boxOf(part('bottom'));
    for (const card of cells()) {
      const b = boxOf(card);
      if (b.left < -1 || b.right > innerWidth + 1 || b.top < top.bottom - 1 || b.bottom > bottom.top + 1
          || b.width < 35 || b.height < 35) problems.push(name + ' card out of reach');
    }
    if (size.width === 384 || size.width === 844) {
      await lab.tap(middleOf(part('rules')));
      await lab.step(8);
      if (part('cover').classList.contains('hidden')) problems.push(name + ' rules did not open on tap');
      moments.push(await lab.screen('rules-' + name));
      part('back').click();
      await lab.step(4);
      moments.push(await lab.screen('table-' + name));
    }
  }
  await lab.showOn(was);
}

function checkDeals(canary: boolean, problems: string[]): void {
  for (const size of [2, 3, 4]) {
    const seats = ['Ash', 'Oak', 'Pine', 'Yew'].slice(0, size).map(name => ({ id: name, name }));
    const d = deal(seats);
    if (new Set(d.cards.map(c => c.word)).size !== 25) problems.push('Duplicate word');
    for (const [i, seat] of seats.entries()) {
      const sent = JSON.parse(JSON.stringify(view(d, seat.id))) as ReturnType<typeof view>;
      if (i === 0 || i === 2 && size === 4) {
        if (sent.cards.some(c => !c.seal)) problems.push('Missing keeper seal');
      } else {
        if (canary) sent.cards[0].seal = 'sun';
        const leaked = sent.cards.some(c => 'seal' in c) || 'pairs' in sent;
        if (leaked !== canary) problems.push(canary ? 'Leak canary missed' : 'Key reached reader');
      }
    }
    const clue = { kind: 'clue', word: 'Sunward', count: 2 } as const;
    const pick = (index: number) => ({ kind: 'pick', index } as const);
    const fog = d.cards.findIndex(c => c.seal === 'fog');
    if (play(d, 'Oak', 0, clue) || !play(d, 'Ash', 0, clue) || play(d, 'Ash', 1, pick(fog))
        || play(d, 'Oak', 0, pick(fog)) || !play(d, 'Oak', 1, pick(fog))) problems.push('Out-of-turn action');
    const next = size === 4 ? 'Pine' : 'Ash';
    if (!play(d, next, 2, clue) || actor(d) !== size - 1) problems.push('Wrong second seat');
    if (view(d, 'Oak').cards.filter(c => c.seal).length !== 1) problems.push('Wrong reveal count');
  }
}

export async function watch(lab: Lab, options: { film: boolean; canary: boolean }): Promise<Report> {
  const problems: string[] = [], moments: Pictured[] = [];
  checkDeals(options.canary, problems);
  await lab.abandonRun();
  await approach(lab);
  await lab.reduceMotion(false);
  const canvas = document.createElement('canvas');
  canvas.width = innerWidth;
  canvas.height = innerHeight;
  const ctx = canvas.getContext('2d', { alpha: false })!;
  const drawing = lab.drawing;
  async function take(frames: number, name?: string): Promise<void> {
    if (!options.film) {
      await lab.step(frames * 3);
      if (name) moments.push(await lab.screenNow(name));
      return;
    }
    for (let i = 0; i < frames; i++) {
      lab.drawing = false;
      await lab.step(2);
      lab.drawing = true;
      await lab.step(1);
      const { left, top, width, height } = frameRect();
      ctx.drawImage(drawnCanvas(), left, top, width, height, 0, 0, canvas.width, canvas.height);
      const png = canvas.toDataURL('image/png');
      moments.push({ label: 'wordwatch-' + moments.length, notes: [], tiles: [{ view: 'screen', png, width: canvas.width, height: canvas.height }] });
      if (moments.length % 20 === 0) await window.__labClock.realFrame();
    }
  }
  try {
    await take(16);
    sitDown();
    await take(55, 'deal');
    const clue = part('turn').textContent!.split('·')[1]?.split('×')[0].trim().toLowerCase();
    const words = FAMILIES.find(f => f[0].toLowerCase() === clue);
    if (!words) throw Error('No Wisp clue at the table');
    const targets = cells().filter(c => words.includes(c.ariaLabel!));
    if (targets.length !== 2) throw Error('Wisp did not name two cards');
    for (const [index, card] of targets.entries()) {
      await lab.mouseTo(middleOf(card));
      await take(8);
      await lab.clickOn(card);
      await take(7, 'reach' + index);
      await take(22, 'shown' + index);
      if (!card.ariaLabel?.includes('Sun, revealed')) problems.push('Word missed by click');
    }
    await lab.clickOn(part('rules'));
    await take(56, 'rules');
    part('back').click();
    await take(26);
    if (!part('score').textContent?.includes('2/8')) problems.push('Pair did not score');
    if (!options.film) await layouts(lab, problems, moments);
  } finally {
    lab.drawing = drawing;
    await lab.reduceMotion(true);
    part('leave').click();
  }
  return { text: 'Checked 2, 3 and 4 seats, private views, turns and two Wisp picks.', problems, moments };
}
