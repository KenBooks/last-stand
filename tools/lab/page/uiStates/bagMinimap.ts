// `lab ui`'s `bagMinimap` state (`../uiKit.ts` `Steps`): the inventory open in the village on a desktop, the minimap
// beside its panel and glided there (`../minimapBesideBag.ts`; from the owner: "when inventory opens, minimap should
// move to the left so it can be seen with inventory open"). Where the panel spans the window (touch, a short or
// upright screen's one panel at a time) there's no room: the minimap is put away with the bag, as it was.
import { drawnFor } from '../../../../src/ui/kit/press';
import { barLayout, openPanels, panelsOpen } from '../../../../src/ui/menus';
import { panelsBack, showPanels } from '../lobbyPanels';
import {
  MINIMAP_BESIDE_CANARY, MINIMAP_GLIDE_CANARY, minimapBesideBag, minimapShown, roomForMinimap, type BagToggle,
} from '../minimapBesideBag';
import { plantsCaught, type Found, type Steps } from '../uiKit';

/** frames for the panels to open or shut and the engine to draw them */
const SETTLE_FRAMES = 4;

/** whether the check found room for the minimap beside the panel (its canaries looked for there alone) */
let beside = false;

/** The village's bag shut and opened again, as I does. */
const BAG: BagToggle = {
  async shut(lab) {
    openPanels(null);
    await lab.step(SETTLE_FRAMES);
  },
  async open(lab) {
    openPanels('inventory');
    await lab.step(SETTLE_FRAMES);
  },
};

const STATE: Steps = {
  order: 28,
  async open(lab) {
    await showPanels(lab, 'inventory');
    await lab.step(SETTLE_FRAMES);
  },
  async close(lab) {
    panelsBack();
    await lab.step(SETTLE_FRAMES);
  },
  async check(canary, lab): Promise<Found> {
    const found: Found = { lines: [], problems: [] };
    beside = roomForMinimap();
    if (!beside) {
      found.lines.push(`  ${barLayout() ? 'no room beside the panel' : 'one panel at a time'}: the minimap put away`);
      if (minimapShown()) found.problems.push('bagMinimap: the minimap drawn with no room beside the bag\'s panel');
      return found;
    }
    await minimapBesideBag(lab, BAG, canary, 'bagMinimap', found);
    if (!canary) {
      const panel = () => drawnFor(document.querySelector('#menu .menu-right')!)?.opacity ?? -1;
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      await lab.reduceMotion(false);
      try {
        openPanels('inventory');
        await lab.step(26);
        const opacity: number[] = [];
        // Reopen from rest, reverse in mid-fade, then let it rest again.
        for (const frames of [26, 2, 6, 1, 12, 26]) {
          await lab.press('KeyI');
          await lab.step(frames);
          if (panelsOpen()) throw new Error('I did not close the inventory');
          await lab.press('KeyI');
          await lab.step(26);
          if (panelsOpen() !== 'inventory') throw new Error('I did not reopen the inventory');
          opacity.push(panel());
        }
        // Leave the animation running between rapid presses. Check both
        // directions after a burst, including the Attributes page.
        for (const tab of ['attrs', 'gear']) {
          document.querySelector<HTMLElement>('.menu-right .tab[data-tab="' + tab + '"]')!.click();
          for (const frames of [2, 5, 3, 2, 4, 7, 3, 2, 1, 6]) {
            await lab.press('KeyI');
            await lab.step(frames);
          }
          await lab.step(26);
          if (panelsOpen() !== 'inventory') throw new Error('rapid I did not end with the inventory open');
          opacity.push(panel());
        }
        found.lines.push('  inventory opacity after repeated I: ' + opacity.join(', '));
        if (opacity.some(a => a < 0.999)) found.problems.push('bagMinimap: inventory stayed faded after reopening');
      } finally { await lab.reduceMotion(reduced); }
    }
    return found;
  },
  // (looked for where it was read beside the panel alone: `beside` as the check found it)
  canary: (found, state) => plantsCaught(found, state, beside ? [MINIMAP_BESIDE_CANARY, MINIMAP_GLIDE_CANARY] : []),
};
export default STATE;
