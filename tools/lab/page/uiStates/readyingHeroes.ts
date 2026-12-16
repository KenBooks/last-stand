// Exercise the shared waiting bar with the hero label and lay out every label it can show.
// The hall's own opening with cold heroes is checked by heroLoading.
import * as warm from '../../../../src/game/warm';
import * as readying from '../../../../src/ui/readying';
import type { Need } from '../../../../src/game/warm';
import { barPlaced, linesIfSaid, readyingBar } from '../uiReadying';
import { plantsCaught } from '../uiKit';
import type { Found, Steps } from '../uiKit';

/** the canary's plants: the page's own text put back on the bar, and a label too long for any screen among those
 *  it can say */
const FIGHT_SAID = { name: 'the loading bar says', what: '"Readying the fight" for Change hero' };
const LONG_SAID = { name: "the canary's long label runs onto", what: 'a label as wide as three of the widest screens' };

/** the long label the canary adds: some 3 x 1920 px of the label's words, on more than one line on any screen */
const LONG_LABEL = 'Readying the heroes '.repeat(16).trim();

/** The lab's way to keep a need cold (game/warm.ts `chill`), or undefined in a tree from before it. */
const chillOf = (): ((need: Need) => void) | undefined => (warm as { chill?: (need: Need) => void }).chill;

/** Every label the fight's loading bar can show (ui/readying.ts `readyingLabels`), none in a tree from before it. */
const labelsOf = (): string[] => (readying as { readyingLabels?: () => string[] }).readyingLabels?.() ?? [];

/** Each label the bar can show (and the canary's long one) laid out as the engine would draw it as `bar`'s `label`
 *  on this screen (`linesIfSaid`): those that run onto more than one line; null where it can't be laid out. */
function labelsWrapped(bar: HTMLElement, label: HTMLElement, canary: boolean): { text: string; rows: number }[] | null {
  const labels = canary ? [...labelsOf(), LONG_LABEL] : labelsOf();
  const laidOut: { text: string; rows: number }[] = [];
  for (const text of labels) {
    const rows = linesIfSaid(text, bar, label);
    if (rows === null) return null;
    laidOut.push({ text, rows });
  }
  return laidOut.filter(({ rows }) => rows !== 1);
}

/** Whether the shared bar is held on the heroes label. */
let askedCold = false;

/** Hold the label without stepping the village's camera. */
async function openReadyingHeroes(): Promise<void> {
  const chill = chillOf();
  if (!chill || !document.getElementById('heroes')) return;
  chill('heroes');
  askedCold = true;
  warm.whenWarm(['heroes'], () => {}, readying.READYING.heroes)();
}

/** Release the synthetic wait, without changing the player's hero. */
async function closeReadyingHeroes(): Promise<void> {
  if (!askedCold) return;
  askedCold = false;
  warm.markWarm('heroes');
  // (the press goes ahead as its wait resolves)
  await new Promise((resolve) => setTimeout(resolve));
}

/**
 * The fight's loading bar shown for the hero selection screen asked for (`openReadyingHeroes`), within the window,
 * its label on one line, saying it readies the heroes (a class pick once said "Readying the fight", the page's own
 * text, whatever was waiting). `canary`: that text put back, which must be found.
 */
function readyingHeroesShown(canary: boolean): Found {
  const bar = readyingBar();
  if (!bar || !askedCold) {
    return { lines: ['  no way to keep the heroes cold for a hero selection screen in this tree'], problems: [] };
  }
  const label = bar.querySelector<HTMLElement>('.rd-sub')!;
  const said = label.textContent ?? '';
  if (canary) label.textContent = 'Readying the fight';
  const text = label.textContent?.trim() ?? '';
  const placed = barPlaced(bar, label, 'readyingHeroes');
  label.textContent = said;
  const shown = bar.classList.contains('on');
  const rows = `${placed.rows} line${placed.rows === 1 ? '' : 's'}`;
  const wrapped = labelsWrapped(bar, label, canary);
  const ownLaidOut = linesIfSaid(said, bar, label);
  const everyLabel = wrapped ? (wrapped.length ? 'no' : 'yes') : 'not read (the bar not drawn)';
  const lines = [
    `  Heroes held cold: the shared loading bar ${shown ? 'shown' : 'not shown'}, `
      + `saying "${text}" on ${rows}`,
    `  every label it can show (${labelsOf().length}) on one line, laid out as drawn: ${everyLabel}`,
  ];
  const problems = [...placed.problems];
  if (!wrapped) problems.push('readyingHeroes: the bar\'s labels could not be laid out (its parts not drawn)');
  // (the layout held to the label shown: what it says of it must be the lines drawn)
  if (ownLaidOut !== null && ownLaidOut !== placed.rows) {
    problems.push(`readyingHeroes: "${said}" laid out on ${ownLaidOut} lines, drawn on ${placed.rows}`);
  }
  for (const { text: wraps, rows: on } of wrapped ?? []) {
    const shownText = wraps === LONG_LABEL ? 'the canary\'s long label' : `"${wraps}"`;
    problems.push(`readyingHeroes: ${shownText} runs onto ${on} lines`);
  }
  if (!shown) problems.push('readyingHeroes: a pending need showed no shared bar');
  if (!text.includes('heroes')) problems.push(`readyingHeroes: the loading bar says "${text}"`);
  return { lines, problems };
}

/** The canary's text looked for, where the tree has the bar and a way to keep the heroes cold. */
function readyingHeroesCanary(found: Found, state: string): Found {
  if (!readyingBar() || !chillOf()) return { lines: [], problems: [] };
  return plantsCaught(found, state, [FIGHT_SAID, LONG_SAID]);
}

const STATE: Steps = {
  order: 80,
  open: openReadyingHeroes,
  close: closeReadyingHeroes,
  check: readyingHeroesShown,
  canary: readyingHeroesCanary,
};
export default STATE;
