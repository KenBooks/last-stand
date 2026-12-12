// `lab ui`'s `tooltip` state (`../uiKit.ts` `Steps`): an item's tooltip over the lobby's left panel.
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
  },
  close: hideTooltip,
};
export default STATE;
