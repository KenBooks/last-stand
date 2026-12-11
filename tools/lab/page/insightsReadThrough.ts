// `lab insights`'s book read through (#964; from the owner's play: "when finished reading, don't hide the text, let
// user press E to put away the book when THEY (the user) finished reading the text, maybe they're slow readers",
// "put back shows while reading, then finish reading shows", "lets change put back to interrupt", and of the
// tracker's bar: "break down the line of progress into parts, equal to how many parts there are"). A book taken up
// and held past its reading time with nothing pressed: still open, its passage still in the tracker, its button
// saying Finish reading, and the bar drawn as a part a book, those read and this one full, the rest empty. Then E:
// the book counted read. Its canaries: the book put back by itself once read through (`studyPlant.endsItself`), and
// the bar one part whatever the books (`studyBarPlant.whole`).
import type { Lab, Pictured } from './lab';
import { boxOf } from './lab';
import { readThrough, studyLab, studying } from '../../../src/game/study';

/** the most frames a book's reading takes to be through (the longest book is some 13 s) */
const THROUGH_MOST = 60 * 30;
/** frames he holds the book read through with nothing pressed (a book that ends itself is gone long before) */
const HOLD = 180;
/** the most frames his put back of a book read through may take (Hollis's beats) */
const PUT_MOST = 60 * 20;
/** how far a part's fill may stand from full or empty (css px), and parts in a row from each other's top */
const SLACK = 1;

/** The tracker's element named by `selector`, or null. */
const trackerPart = (selector: string): HTMLElement | null =>
  document.querySelector<HTMLElement>(`#study-track ${selector}`);

/** The tracker's action button's words. */
const actionSaid = (): string => trackerPart('.st-act-say')?.textContent ?? '';

/** Whether `done` comes true within `frames`, stepping the game. */
async function reached(lab: Lab, done: () => boolean, frames: number): Promise<boolean> {
  try {
    await lab.until(done, frames, 'never');
    return true;
  } catch {
    return false;
  }
}

/** One part of the bar as drawn: its box and how wide its fill is. */
interface PartDrawn {
  box: DOMRect;
  fill: number;
}

/** The bar's parts as the engine draws them, left to right. */
function partsDrawn(): PartDrawn[] {
  const parts = Array.from(document.querySelectorAll('#study-track .st-time b'));
  const drawn = parts.map((part) => {
    const fill = part.querySelector('i');
    return { box: boxOf(part), fill: fill ? boxOf(fill).width : 0 };
  });
  return drawn.filter((part) => part.box.width > 0).sort((a, b) => a.box.left - b.box.left);
}

/** What's wrong with the bar's parts as drawn, `read` books read before this one of `books`. */
function partsWrong(parts: PartDrawn[], read: number, books: number): string[] {
  const wrong: string[] = [];
  if (parts.length !== books) wrong.push(`the study's bar is drawn as ${parts.length} part(s), its books ${books}`);
  parts.forEach((part, at) => {
    const before = parts[at - 1];
    const name = `the bar's part ${at + 1}`;
    if (before && part.box.left < before.box.right - SLACK) wrong.push(`${name} lies on the one before`);
    if (before && Math.abs(part.box.top - before.box.top) > SLACK) wrong.push(`${name} is out of row`);
    const full = at <= read;
    const off = full ? part.box.width - part.fill : part.fill;
    if (off > SLACK) {
      wrong.push(`${name} is ${full ? 'not full' : 'filled'} (${part.fill.toFixed(1)} of `
        + `${part.box.width.toFixed(1)} px) with ${read} book(s) read before and this one through`);
    }
  });
  return wrong;
}

/** The parts as a line: each part's fill against its width. */
const partsLine = (parts: PartDrawn[]): string =>
  parts.map((part) => `${part.fill.toFixed(0)}/${part.box.width.toFixed(0)}`).join(' ');

/** The book he has up (taken up, or about to be) read through with nothing pressed, then put back by E (the
 *  module's header). E for him is let go meanwhile (`studyLab.putWhenRead`). */
export async function readsThrough(lab: Lab, lines: string[], problems: string[]): Promise<Pictured[]> {
  const moments: Pictured[] = [];
  const pressedFor = studyLab.putWhenRead;
  studyLab.putWhenRead = false;
  try {
    const s = studying();
    if (!s || s.phase === 'walk') return moments;
    const read = s.done;
    const through = (): boolean => readThrough() || (studying()?.phase ?? 'walk') === 'walk';
    if (!(await reached(lab, through, THROUGH_MOST)) || !readThrough()) {
      problems.push(`his book was never read through (${studying()?.phase ?? 'no study'})`);
      return moments;
    }
    await lab.step(HOLD);
    const held = studying();
    const passage = trackerPart('.st-fact')?.textContent ?? '';
    const parts = partsDrawn();
    lines.push(`read through and held ${HOLD} frames: ${held ? held.phase : 'no study'}, the tracker's button `
      + `"${actionSaid()}", its passage ${passage.split(/\s+/).filter(Boolean).length} words, the bar's parts `
      + `${partsLine(parts)}`);
    // (read whether he holds it or not: drawn, the bar's parts are the same either way)
    if (held) problems.push(...partsWrong(parts, read, held.books));
    if (!held || held.phase !== 'read') {
      problems.push(`a book read through was put back with nothing pressed (${held?.phase ?? 'no study'})`);
      return moments;
    }
    if (!passage) problems.push('a book read through shows no passage in the tracker');
    if (actionSaid() !== 'Finish reading') problems.push(`read through the tracker's button says "${actionSaid()}"`);
    moments.push(await lab.screen('insights-read-through', ['a book read through, held: its passage, Finish reading, '
      + 'the bar a part a book'], '#study-track'));
    await lab.step(1, () => ({ keys: ['e'] }));
    const counted = await reached(lab, () => (studying()?.done ?? held.books) > read, PUT_MOST);
    lines.push(`E pressed: ${counted ? 'the book counted read' : 'not counted'}`);
    if (!counted) problems.push('E with a book read through never counted it read');
  } finally {
    studyLab.putWhenRead = pressedFor;
  }
  return moments;
}
