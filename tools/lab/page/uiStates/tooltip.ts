// `lab ui`'s `tooltip` state (`../uiKit.ts` `Steps`): an item's tooltip over the lobby's left panel.
import { drawnAt } from '../../../../src/ui/kit/press';
import { G } from '../../../../src/state';
import { hideTooltip, itemTooltip, itemTooltipHTML, showTooltipAt } from '../../../../src/ui/tooltip';
import { makeItem } from '../../../../src/loot/items';
import type { Steps } from '../uiKit';

/** where the tooltip is opened, as shares of the window (the mouse over the lobby's left panel) */
const TOOLTIP_AT = { x: 0.18, y: 0.3 };

/** The tooltip of the hero's equipped weapon, opened where the mouse would be over the lobby's left panel. */
function openTooltip(): void {
  const weapon = G.profile.equipped.weapon;
  if (!weapon) throw new Error('lab: ui: the hero has no weapon equipped for the tooltip');
  showTooltipAt(itemTooltip(weapon)(), { clientX: innerWidth * TOOLTIP_AT.x, clientY: innerHeight * TOOLTIP_AT.y });
}

const STATE: Steps = {
  order: 20,
  async open(lab) {
    if (G.player.cls.id !== 'mage') return openTooltip();
    const at = { clientX: innerWidth * TOOLTIP_AT.x, clientY: innerHeight * TOOLTIP_AT.y };
    // The comparison panel of a hovered weapon persisted over a single
    // equipped necklace when the two layouts shared the same root panel.
    const cls = G.player.cls;
    showTooltipAt(itemTooltipHTML(makeItem({ cls, slot: 'weapon' }), null), at);
    await lab.step(2);
    const previous = document.querySelector('#tooltip .tt-cards');
    if (!previous?.querySelector('.tt-card.empty')) throw new Error('missing empty weapon comparison');
    showTooltipAt(itemTooltipHTML(makeItem({ cls, slot: 'amulet', base: 'Pendant', rarity: 'ascendant' })), at);
    const tip = document.getElementById('tooltip')!;
    if (previous.isConnected || tip.querySelector('.tt-card.empty') || !tip.textContent?.includes('Pendant'))
      throw new Error('equipped Pendant retained the empty weapon comparison');

    // Keep a name wide enough to need two lines next to the icon on the
    // engine's card. The invisible page can wrap correctly on its own.
    await lab.step(2);
    const staff = makeItem({ cls, slot: 'weapon', base: 'Wand', rarity: 'ultimate', ilvl: 10, school: 'fire' });
    staff.name = 'Spire of the Burning Heart';
    const foot = 'Right-click or drag to your inventory to unequip · drag it onto the floor to throw it there';
    showTooltipAt({ html: '<div class="tt-card empty"><div class="tt-name">Weapon</div>'
      + '<div class="tt-type">Empty</div></div>', color: '#666' }, at);
    await lab.step(2);
    showTooltipAt({ ...itemTooltip(staff, false)(), foot }, at);
    await lab.step(3);
    const card = drawnAt(tip.querySelector('.tt-card')!);
    const name = drawnAt(tip.querySelector('.tt-name')!);
    if (!card || !name || !card.w || name.x + name.w > card.x + card.w + 1 || name.h < card.w * 0.11)
      throw new Error('long equipped item name did not wrap inside its card');
  },
  async pictures(lab) {
    const cls = G.player.cls;
    const other = G.profile.equipped.weapon;
    if (!other) return [];
    const item = makeItem({ cls, slot: 'weapon', rarity: 'epic', ilvl: 7 });
    showTooltipAt(itemTooltipHTML(item, other, cls),
      { clientX: innerWidth * TOOLTIP_AT.x, clientY: innerHeight * TOOLTIP_AT.y });
    await lab.step(4);
    return [await lab.screen('item-comparison', ['candidate and worn weapon'], '#tooltip')];
  },
  close: hideTooltip,
};
export default STATE;
