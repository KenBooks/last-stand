// tools/lab ui `scores`, `scoresParty` and `scoresTouch`: the party's scores (src/ui/scoreboard.ts, drawn by the
// engine from src/ui/scoreboardSheet.ts) while Tab is held, and pinned by its button on touch. The board within the
// window, each row under the one before and inside the board, each row's cells in line with the titles' and inside
// their row, every line of words inside its cell and drawn no narrower than written (a line too long for its box
// is squeezed, never spilt, so its box alone reads nothing wrong), and a graph for every row that has round trips.
// The party's states plant four rows (`SCORES_ROWS.planted`): a host, a partner down, one banked on a poor link and
// one fallen with no round trip yet, a 16-letter name, thousands and what was blocked. Two canaries: the board let
// go (Tab up, or its button tapped again), which must read as not shown, and the board stood a window's height
// down, which must read as leaving the window.
import * as scoreboard from '../../../src/ui/scoreboard';
import { drawnFor } from '../../../src/ui/kit/press';
import { uiScales } from '../../../src/ui/scale';
import { boxOf, kitDrawsItself } from './lab';
import { plantLayout } from './kitPlant';
import { boxOf as shownBoxOf, touchMode } from './uiTouch';
import type { Frame, Lab } from './lab';
import type { Found } from './uiKit';
import type { ScoreRow } from '../../../src/ui/scoreboard';

/** the scores' input: Tab held */
export const TAB: Frame = { keys: ['tab'] };
/** the problems each canary must raise, and what it plants */
export const SCORES_CANARIES = {
  hidden: { name: 'the scores aren\'t shown', what: 'the scores let go' },
  outside: { name: 'the board leaves the window', what: 'the board a window\'s height down' },
};
/** frames for the board to show, be written and be laid out by the kit */
const SHOWN_FRAMES = 4;
/** how far a box may stand past the one round it, and a line's words be drawn narrower than written (css px) */
const SLACK = 1;
/** the titles' count on a wide screen, and on a short or narrow one (Healed gives way) */
const COLUMNS = 8;
const COLUMNS_NARROW = 7;

/** A minute of round trips round `middle` ms, swinging `swing` either side: the same every run. */
function pings(middle: number, swing: number): number[] {
  return Array.from({ length: 60 }, (_, at) => Math.round(middle + swing * Math.sin(at * 0.7) * Math.cos(at * 0.23)));
}

/** A row's numbers. */
function numbers(dealt: number, taken: number, mitigated: number, healed: number, kills: number): ScoreRow['numbers'] {
  return { dealt, taken, mitigated, healed, kills, downs: kills % 3, revives: kills % 4, since: 0 };
}

/** the party planted: every state a row shows, the longest name a tag takes, numbers in thousands and millions */
const PARTY: ScoreRow[] = [
  { name: 'Wren', who: 'You · host · Ranger', local: true, state: '',
    numbers: numbers(1_284_300, 9_120, 2_400, 5_300, 212), rtt: 38, pings: pings(38, 14), behind: null },
  { name: 'Brindle', who: 'Partner · Warrior', local: false, state: 'down',
    numbers: numbers(84_210, 31_800, 12_450, 940, 97), rtt: 142, pings: pings(140, 40), behind: 96 },
  { name: 'Ashgrove', who: 'Partner · Mage', local: false, state: 'banked',
    numbers: numbers(42_000, 800, 0, 18_300, 55), rtt: 310, pings: pings(290, 120), behind: 240 },
  { name: 'Maximilian Stone', who: 'Partner · Ranger', local: false, state: 'fallen', numbers: numbers(0, 0, 0, 0, 0),
    rtt: null, pings: [], behind: null },
];

/** The party's rows planted in the board's place; throws in a tree whose board takes none (an A/B's other commit). */
function plantParty(): void {
  const hold = (scoreboard as { SCORES_ROWS?: { planted: ScoreRow[] | null } }).SCORES_ROWS;
  if (!hold) throw new Error('lab: ui: this commit\'s scores take no planted rows');
  hold.planted = PARTY;
}

/** The planted rows let go. */
function unplantParty(): void {
  const hold = (scoreboard as { SCORES_ROWS?: { planted: ScoreRow[] | null } }).SCORES_ROWS;
  if (hold) hold.planted = null;
}

/** The scores shown by Tab held, the party's rows planted first where `party`. */
export async function openScores(lab: Lab, party: boolean): Promise<void> {
  if (party) plantParty();
  await lab.step(SHOWN_FRAMES, () => TAB);
}

/** Tab let go, and the planted rows with it. */
export async function closeScores(lab: Lab): Promise<void> {
  await lab.step(1);
  unplantParty();
}

/** A tap on the touch scores button, and the frames for the board to follow. */
async function tapScores(lab: Lab): Promise<void> {
  const box = shownBoxOf('#btn-scores');
  if (!box) throw new Error('lab: ui: the touch scores button isn\'t shown');
  await lab.tap({ x: box.left + box.width / 2, y: box.top + box.height / 2 });
  await lab.step(SHOWN_FRAMES);
}

/** The party's scores pinned on touch: touch mode, the rows planted, the button tapped. */
export async function openScoresTouch(lab: Lab): Promise<void> {
  await touchMode(lab);
  plantParty();
  await tapScores(lab);
}

/** The pinned scores put away by their button, and the planted rows let go. */
export async function closeScoresTouch(lab: Lab): Promise<void> {
  if (!document.getElementById('scoreboard')?.classList.contains('hidden')) await tapScores(lab);
  unplantParty();
}

/** Whether `inner` stands inside `outer`, within the slack. */
function inside(inner: DOMRect, outer: DOMRect): boolean {
  return inner.left >= outer.left - SLACK && inner.right <= outer.right + SLACK
    && inner.top >= outer.top - SLACK && inner.bottom <= outer.bottom + SLACK;
}

/** A line of words under `cell` drawn narrower than written, or outside its cell: what's wrong with it, if anything. */
function lineFault(line: Element, cell: DOMRect): string | null {
  const drawn = boxOf(line);
  if (drawn.width < 1) return null;
  if (!inside(drawn, cell)) return 'leaves its cell';
  const written = kitDrawsItself(line) ? drawnFor(line)?.wordsWide ?? null : null;
  if (written === null) return null;
  const shown = drawn.width / uiScales.hud;
  return shown < written - SLACK ? `is squeezed (${written.toFixed(0)} px written, ${shown.toFixed(0)} drawn)` : null;
}

/** A row's shown cells, each with its box. */
function cellsOf(row: Element): { cell: Element; box: DOMRect }[] {
  const cells = [...row.querySelectorAll('.sb-cell')].map((cell) => ({ cell, box: boxOf(cell) }));
  return cells.filter((shown) => shown.box.width >= 1);
}

/** What's wrong with `row`'s cells against the titles' and its own box. */
function rowFaults(row: Element, named: string, titles: DOMRect[]): string[] {
  const faults: string[] = [];
  const box = boxOf(row);
  const cells = cellsOf(row);
  if (cells.length !== titles.length) faults.push(`${named} has ${cells.length} cells under ${titles.length} titles`);
  cells.forEach(({ cell, box: at }, column) => {
    const title = titles[column];
    if (!inside(at, box)) faults.push(`${named}'s cell ${column + 1} leaves its row`);
    if (title && (Math.abs(at.left - title.left) > SLACK || Math.abs(at.right - title.right) > SLACK)) {
      faults.push(`${named}'s cell ${column + 1} isn't in line with its title`);
    }
    for (const line of cell.querySelectorAll('.sb-v, .sb-name, .sb-sub, .sb-ms')) {
      if (line.children.length) continue;
      const fault = lineFault(line, at);
      if (fault) faults.push(`${named}'s "${line.textContent}" ${fault}`);
    }
  });
  const graph = row.querySelector<HTMLElement>('.sb-graph');
  if (graph?.dataset.pings && boxOf(graph).width < 1) faults.push(`${named}'s round trips have no graph`);
  return faults;
}

/** The board as drawn: its lines for the report and what's wrong with it. */
function laidOut(state: string): Found {
  const board = document.getElementById('scoreboard');
  const box = board && !board.classList.contains('hidden') ? boxOf(board) : null;
  if (!board || !box || box.width < 1) {
    return { lines: ['  the scores: not shown'], problems: [`${state}: ${SCORES_CANARIES.hidden.name}`] };
  }
  const problems: string[] = [];
  const screenBox = new DOMRect(0, 0, innerWidth, innerHeight);
  if (!inside(box, screenBox)) {
    const to = `${box.left.toFixed(0)},${box.top.toFixed(0)} to ${box.right.toFixed(0)},${box.bottom.toFixed(0)}`;
    problems.push(`${state}: ${SCORES_CANARIES.outside.name} (${to})`);
  }
  const rows = [...board.querySelectorAll('.sb-row')];
  const titles = cellsOf(rows[0]).map((shown) => shown.box);
  const narrow = matchMedia('(max-height: 520px), (max-width: 760px)').matches;
  const columns = narrow ? COLUMNS_NARROW : COLUMNS;
  if (titles.length !== columns) problems.push(`${state}: ${titles.length} columns shown (${columns})`);
  let above = boxOf(rows[0]);
  rows.forEach((row, at) => {
    const named = at ? `row ${at}` : 'the titles';
    const rowBox = boxOf(row);
    if (!inside(rowBox, box)) problems.push(`${state}: ${named} leaves the board`);
    if (at && rowBox.top < above.bottom - SLACK) problems.push(`${state}: ${named} lies over the one above`);
    for (const fault of rowFaults(row, named, titles)) problems.push(`${state}: ${fault}`);
    above = rowBox;
  });
  const at = `${box.left.toFixed(0)},${box.top.toFixed(0)}`;
  const size = `${box.width.toFixed(0)}x${box.height.toFixed(0)} css px at ${at}`;
  return { lines: [`  the scores ${size}, ${rows.length - 1} rows under ${titles.length} titles`], problems };
}

/** How a state's canary lets the scores go, and shows them again. */
interface LetGo {
  hide(lab: Lab): Promise<void>;
  show(lab: Lab): Promise<void>;
}

/** Tab let go for the frames a reading takes, and held again. */
const BY_TAB: LetGo = {
  hide: async (lab) => {
    lab.keysHeld.delete('tab');
    await lab.step(SHOWN_FRAMES);
  },
  show: async (lab) => {
    lab.keysHeld.add('tab');
    await lab.step(SHOWN_FRAMES);
  },
};
/** The touch button tapped, and tapped again. */
const BY_BUTTON: LetGo = { hide: tapScores, show: tapScores };

/** The scores checked; with the canary, again a window's height down and again let go, each of which must be found. */
export async function scoresShown(state: string, canary: boolean, lab: Lab): Promise<Found> {
  const found = laidOut(state);
  if (!canary) return found;
  const board = document.getElementById('scoreboard')!;
  const putBack = await plantLayout(lab, board, { down: innerHeight });
  const lowered = laidOut(state);
  await putBack();
  const letGo = state === 'scoresTouch' ? BY_BUTTON : BY_TAB;
  await letGo.hide(lab);
  const hidden = laidOut(state);
  await letGo.show(lab);
  return { lines: found.lines, problems: [...found.problems, ...lowered.problems, ...hidden.problems] };
}
