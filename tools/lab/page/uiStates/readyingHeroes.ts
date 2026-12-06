// `lab ui`'s `readyingHeroes` state (`../uiKit.ts` `Steps`): Change hero clicked with the heroes' programs cold: the
// bar says it readies the heroes.
import * as warm from '../../../../src/game/warm';
import * as readying from '../../../../src/ui/readying';
import type { Need } from '../../../../src/game/warm';
import type { Lab } from '../lab';
import { askForHeroes } from '../uiHeroes';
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

/** whether `readyingHeroes` asked for the hero selection screen with the heroes kept cold, while it waits */
let askedCold = false;

/**
 * The lobby's Change hero clicked with the mouse while the heroes' programs are cold (`chill`: the lab's boot warms
 * every need at once), as a first visit's lobby waits for them: under the fight's loading bar, which says what it
 * readies. No frame runs, here or as it closes: the states after it are pictured at the moment they'd be without it
 * (three frames moved the lobby's opening zoom, and every label after it with it).
 */
async function openReadyingHeroes(lab: Lab): Promise<void> {
  const chill = chillOf();
  if (!chill || !document.getElementById('heroes')) return;
  chill('heroes');
  askedCold = true;
  await askForHeroes(lab);
}

/**
 * The heroes warm again, so the screen asked for opens, and it's closed at once as Back closes it: the lobby's hero
 * is never rebuilt (rebuilt twice, he stood in another phase of his idle in every picture after it).
 */
async function closeReadyingHeroes(): Promise<void> {
  if (!askedCold) return;
  askedCold = false;
  warm.markWarm('heroes');
  // (the press goes ahead as its wait resolves)
  await new Promise((resolve) => setTimeout(resolve));
  document.querySelector<HTMLElement>('#heroes .hs-back')?.click();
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
    `  Change hero clicked, the heroes cold: the fight's loading bar ${shown ? 'shown' : 'not shown'}, `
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
  if (!shown) problems.push('readyingHeroes: Change hero clicked with the heroes cold showed no loading bar');
  if (!text.includes('heroes')) problems.push(`readyingHeroes: Change hero clicked, the loading bar says "${text}"`);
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
