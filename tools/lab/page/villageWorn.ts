// `lab village`'s worn item clicked (from play, "clicking an item on character in I mode teleports it to stash, it
// should not happen"): it comes off into the inventory, which shows with the equipment by I and at the chest alike,
// never into the stash out of sight. `canary` moves it on into the stash after the click by I, which must be found.
import type { Lab } from './lab';
import { G } from '../../../src/state';
import { equipItem, moveItem, storeOf } from '../../../src/loot/profile';
import { openPanels, renderMenu, type Panels } from '../../../src/ui/menus';
import { viewBy } from './villageHallCull';
import type { LightsChecked } from './villageLights';
import type { StoreId } from '../../../src/loot/stores';
import type { Slot } from '../../../src/types';

/** The first slot the hero wears something in. */
function wornSlot(): Slot {
  const worn = Object.entries(G.profile.equipped).find(([, item]) => item);
  if (!worn) throw new Error('lab: village: the hero wears nothing to click');
  return worn[0] as Slot;
}

/** Where a click on what's worn in `slot` put it, with `panels` open (null: still on him, or gone), worn again after.
 *  `canary`: moved on into the stash after the click. */
async function wentTo(lab: Lab, slot: Slot, panels: Panels, canary: boolean): Promise<StoreId | null> {
  openPanels(panels);
  const item = G.profile.equipped[slot]!;
  const worn = document.querySelector<HTMLElement>(`.eslot[data-slot="${slot}"]`);
  if (!worn) throw new Error(`lab: village: no ${slot} slot on the page`);
  // (a right click: a left one takes nothing off)
  await lab.clickOn(worn, 'right');
  if (canary) moveItem(G.profile, item.id, 'stash');
  const store = storeOf(G.profile, item.id);
  // (worn again behind the page's back: drawn again, or the slot shows empty and the next click takes nothing)
  if (store) equipItem(G.profile, item.id, slot);
  renderMenu();
  return store;
}

/** A worn item clicked comes off into the inventory, by I and at the chest. */
export async function wornStaysOn(lab: Lab, canary: boolean): Promise<LightsChecked> {
  await viewBy(lab, 'top');
  const slot = wornSlot();
  const item = G.profile.equipped[slot]!;
  try {
    const byI = await wentTo(lab, slot, 'inventory', canary);
    const atChest = await wentTo(lab, slot, 'chest', false);
    const said = (store: StoreId | null): string => (store ? `comes off into the ${store}` : 'stays on him');
    const line = `a worn ${slot} clicked: by I ${said(byI)}, at the chest ${said(atChest)}`;
    if (canary) return { lines: [line], problems: [], caught: byI !== 'inventory', moments: [] };
    const fine = byI === 'inventory' && atChest === 'inventory';
    return { lines: [line], problems: fine ? [] : [line], caught: null, moments: [] };
  } finally {
    if (!G.profile.equipped[slot] && storeOf(G.profile, item.id)) equipItem(G.profile, item.id, slot);
    openPanels(null);
  }
}
