// `lab ui`'s `summaryGroups` state (`../uiKit.ts` `Steps`; from the owner, of a wave 47 bank's 120 chips: "if we have
// too many items lets summarize into groups like 10x legendary, 5x epics.... and tooltips on each that shows details,
// list of items contained in it"): a bank of 120 items rolled at wave 47, shown as a chip a rarity, the best first,
// each saying its rarity's count. The best group's card, opened by the mouse over its chip, names its items (the
// best first, `LISTED_MOST` at most and the rest counted) inside the window; the largest group's opened by a tap, as
// touch opens it (opened alone, the cards of one item each passed while the largest ran past a phone's screen).
// Its canary lists the bank item by item (`groupPlant.off` in `src/ui/bankGroups.ts`).
import { G } from '../../../../src/state';
import { RARITIES } from '../../../../src/data/items';
import { rollDrop, rarityIndex, rarityOf } from '../../../../src/loot/items';
import { hideSummary, showSummary } from '../../../../src/ui/menus';
import { hideTooltip } from '../../../../src/ui/tooltip';
import { boxOf, middleOf } from '../lab';
import { asked, caught } from '../uiKit';
import { unfolded } from '../uiDecision';
import type { Found, Steps } from '../uiKit';
import type { Lab, Pictured } from '../lab';
import type { Item, RarityId } from '../../../../src/types';

/** the groups' module where the commit has it (an A/B runs this on main, which has none: imported by name, the
 *  state's module wouldn't load there) */
const GROUPS = import.meta.glob<{ groupPlant: { off: boolean } }>('../../../../src/ui/bankGroups.ts', { eager: true });

/** the bag banked, and the wave it was banked at: the player's */
const BAG = 120;
const WAVE = 47;
/** the most items a card names: `LISTED_MOST` in bankGroups.ts */
const LISTED_MOST = 10;
/** the most chips a report's line names */
const SAID_MOST = 8;
/** frames for a card to be drawn once opened */
const CARD_FRAMES = 3;
/** where the mouse is put once the tap is done, so the states after it play with the mouse (shares of the window) */
const MOUSE_AFTER = [{ x: 0.1, y: 0.5 }, { x: 0.12, y: 0.52 }];
/** the problem the canary must raise */
const PLANT = { name: 'not in groups', what: 'the bank listed item by item' };

/** What a group's card was found to say. */
interface CardRead {
  how: string;
  shown: boolean;
  name: string;
  lines: number;
  more: string;
  inside: boolean;
}

let bag: Item[] = [];
let chipWords: string[] = [];
let chipRarities: string[] = [];
let cards: CardRead[] = [];

/** The canary's plant set, where the tree has it. */
function plant(on: boolean): void {
  for (const module of Object.values(GROUPS)) module.groupPlant.off = on;
}

/** The summary's chips. */
const chipsShown = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('#summary .sm-items .chip')];

/** A bag rolled as wave `WAVE` drops it. */
const longBag = (): Item[] => Array.from({ length: BAG }, () => rollDrop(G.player.cls, WAVE));

/** What the item card shows now, read as `how` opened it. */
function cardRead(how: string): CardRead {
  const tip = document.getElementById('tooltip')!;
  const box = boxOf(tip);
  const inside = box.width > 0 && box.left >= 0 && box.top >= 0 && box.right <= innerWidth && box.bottom <= innerHeight;
  return {
    how,
    shown: !tip.classList.contains('hidden'),
    name: tip.querySelector('.tt-name')?.textContent ?? '',
    lines: tip.querySelectorAll('.tt-stat').length,
    more: tip.querySelector('.tt-foot')?.textContent ?? '',
    inside,
  };
}

/** The largest group's chip. */
function largestOf(chips: HTMLElement[]): HTMLElement | undefined {
  const countOf = (chip: HTMLElement): number => parseInt(chip.textContent ?? '') || 0;
  let largest: HTMLElement | undefined;
  for (const chip of chips) if (!largest || countOf(chip) > countOf(largest)) largest = chip;
  return largest;
}

/** The best group's card opened by the mouse over its chip, then the largest's by a finger's tap, each read. */
async function cardsOpened(lab: Lab, chips: HTMLElement[]): Promise<CardRead[]> {
  const read: CardRead[] = [];
  await lab.mouseTo(middleOf(chips[0]));
  await lab.step(CARD_FRAMES);
  read.push(cardRead('the mouse'));
  hideTooltip();
  const largest = largestOf(chips);
  if (largest) {
    await lab.tap(middleOf(largest));
    await lab.step(CARD_FRAMES);
    read.push(cardRead('a tap'));
    hideTooltip();
  }
  for (const share of MOUSE_AFTER) await lab.mouseTo({ x: innerWidth * share.x, y: innerHeight * share.y });
  return read;
}

/** The problems with the groups' chips: one a rarity the bag holds, the best first, each its count. */
function chipProblems(): string[] {
  const problems: string[] = [];
  const held = RARITIES.filter((rarity) => bag.some((item) => item.rarity === rarity.id)).reverse();
  if (chipWords.length !== held.length) {
    problems.push(`summaryGroups: ${chipWords.length} chips for ${held.length} rarities: not in groups`);
    return problems;
  }
  held.forEach((rarity, i) => {
    const count = bag.filter((item) => item.rarity === rarity.id).length;
    const want = `${count} × ${rarity.name}`;
    if (chipWords[i] !== want) problems.push(`summaryGroups: chip ${i + 1} says "${chipWords[i]}", not "${want}"`);
    if (chipRarities[i] !== rarity.id) {
      problems.push(`summaryGroups: chip ${i + 1} is ${chipRarities[i]}, not ${rarity.id}`);
    }
  });
  return problems;
}

/** The problems with a group's card: shown, its group named, its items listed and the rest counted, in the window. */
function cardProblems(card: CardRead, rarity: RarityId | undefined): string[] {
  if (!rarity) return [];
  const count = bag.filter((item) => item.rarity === rarity).length;
  const listed = Math.min(count, LISTED_MOST);
  const problems: string[] = [];
  const by = `the card opened by ${card.how}`;
  if (!card.shown) return [`summaryGroups: ${by} never showed`];
  if (!card.name.startsWith(`${count} ${rarityOf(rarity).name}`)) {
    problems.push(`summaryGroups: ${by} reads "${card.name}"`);
  }
  if (card.lines !== listed) problems.push(`summaryGroups: ${by} names ${card.lines} items, not ${listed}`);
  if (count > LISTED_MOST && card.more !== `and ${count - LISTED_MOST} more`) {
    problems.push(`summaryGroups: ${by} counts the rest as "${card.more}"`);
  }
  if (!card.inside) problems.push(`summaryGroups: ${by} reaches past the window`);
  return problems;
}

const STATE: Steps = {
  order: 488,
  inRun: true,
  async open(lab) {
    plant(asked.canary);
    bag = longBag();
    showSummary({ outcome: 'banked', wave: WAVE, score: 9_390, kills: 127, bag });
    await unfolded(lab);
    const chips = chipsShown();
    chipWords = chips.map((chip) => chip.textContent ?? '');
    chipRarities = chips.map((chip) => chip.dataset.r ?? '');
    cards = await cardsOpened(lab, chips);
  },
  close() {
    plant(false);
    hideSummary();
  },
  check(): Found {
    const said = chipWords.length > SAID_MOST ? [...chipWords.slice(0, SAID_MOST), '...'] : chipWords;
    const lines = [`  ${bag.length} items banked at wave ${WAVE}: ${chipWords.length} chips, ${said.join(', ')}`];
    for (const card of cards) {
      lines.push(`  the card by ${card.how}: "${card.name}", ${card.lines} items named, "${card.more}", `
        + `${card.inside ? 'inside' : 'past'} the window`);
    }
    const problems = chipProblems();
    if (!problems.length) {
      const largest = largestOf(chipsShown());
      const rarities = [chipRarities[0], largest?.dataset.r];
      cards.forEach((card, i) => problems.push(...cardProblems(card, rarities[i] as RarityId | undefined)));
    }
    const ranks = chipRarities.map((id) => rarityIndex(id as RarityId));
    if (ranks.some((rank, i) => i > 0 && rank > ranks[i - 1])) problems.push('summaryGroups: the groups out of order');
    return { lines, problems };
  },
  /** The groups with the largest one's card open under the mouse, as the player reads it. */
  async pictures(lab): Promise<Pictured[]> {
    const largest = largestOf(chipsShown());
    if (!largest) return [];
    await lab.mouseTo(middleOf(largest));
    await lab.step(CARD_FRAMES);
    const pictured = await lab.screen('summary-groups-card', [`the card of ${largest.textContent}`]);
    hideTooltip();
    for (const share of MOUSE_AFTER) await lab.mouseTo({ x: innerWidth * share.x, y: innerHeight * share.y });
    return [pictured];
  },
  canary: caught(PLANT),
};
export default STATE;
