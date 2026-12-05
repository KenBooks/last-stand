// A long bank's summary in groups (from the owner, of a wave 47 bank's 120 chips: "if we have too many items lets
// summarize into groups like 10x legendary, 5x epics.... and tooltips on each that shows details, list of items
// contained in it"): past `GROUP_FROM` items, one chip a rarity, best first, its card the items it holds.
import { byValue, itemPower, rarityOf } from '../loot/items';
import type { TooltipContent } from './tooltip';
import type { Item, RarityId } from '../types';

/** a bank of more items than this is shown in groups, one a rarity (20 chips fill the box's first rows) */
export const GROUP_FROM = 20;
/** A lab canary's (`lab ui --states summaryGroups`): a long bank listed item by item, as before. */
export const groupPlant = { off: false };

/** Whether a bank of `count` items is shown in groups. */
export const grouped = (count: number): boolean => count > GROUP_FROM && !groupPlant.off;

/** the most items a group's card lists by name, the rest counted under them (15, a line each with its slot, ran past
 *  a phone's screen held sideways) */
const LISTED_MOST = 10;

/** A rarity's items in a bank, the best first. */
export interface BankGroup {
  rarity: RarityId;
  items: Item[];
}

/** The bank's items by rarity, the best rarity first and each group's best item first. */
export function bankGroups(bag: Item[]): BankGroup[] {
  const groups = new Map<RarityId, Item[]>();
  for (const item of bag.slice().sort(byValue)) {
    const group = groups.get(item.rarity);
    if (group) group.push(item);
    else groups.set(item.rarity, [item]);
  }
  return [...groups].map(([rarity, items]) => ({ rarity, items }));
}

/** A group's chip's words: "10 × Legendary". */
export const groupWords = (group: BankGroup): string => `${group.items.length} × ${rarityOf(group.rarity).name}`;

/** A group's card: its count, its items' power, and its items by name, the best first. */
export function groupTooltip(group: BankGroup): () => TooltipContent {
  return () => {
    const rarity = rarityOf(group.rarity);
    const count = group.items.length;
    const powers = group.items.map(itemPower);
    const least = Math.min(...powers);
    const most = Math.max(...powers);
    let html = `<div class="tt-card" style="--c:${rarity.color}">`;
    html += `<div class="tt-head"><div class="tt-name" style="color:${rarity.color}">${count} ${rarity.name} `
      + `item${count === 1 ? '' : 's'}</div></div>`;
    html += `<div class="tt-type">Power ${least === most ? most : `${least} to ${most}`} · the best first</div>`;
    for (const item of group.items.slice(0, LISTED_MOST)) {
      html += `<div class="tt-stat implicit" style="color:${rarity.color}">${item.name} · ${itemPower(item)}</div>`;
    }
    const rest = count - LISTED_MOST;
    if (rest > 0) html += `<div class="tt-foot">and ${rest} more</div>`;
    return { html: html + '</div>', color: rarity.color };
  };
}
