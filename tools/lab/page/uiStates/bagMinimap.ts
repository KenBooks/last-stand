// `lab ui`'s `bagMinimap` state (`../uiKit.ts` `Steps`): the inventory open in the village on a desktop, the minimap
// beside its panel and glided there (`../minimapBesideBag.ts`; from the owner: "when inventory opens, minimap should
// move to the left so it can be seen with inventory open"). Where the panel spans the window (touch, a short or
// upright screen's one panel at a time) there's no room: the minimap is put away with the bag, as it was.
import { barLayout, openPanels } from '../../../../src/ui/menus';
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
    return found;
  },
  // (looked for where it was read beside the panel alone: `beside` as the check found it)
  canary: (found, state) => plantsCaught(found, state, beside ? [MINIMAP_BESIDE_CANARY, MINIMAP_GLIDE_CANARY] : []),
};
export default STATE;
