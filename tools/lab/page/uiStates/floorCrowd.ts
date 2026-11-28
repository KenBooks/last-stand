// `lab ui`'s `floorCrowd` state (#997: a crowded lobby floor): 25 items thrown on the floor, pictured as the
// player sees them: the nearest 15 tags stacked, the rest as shards counted in one `+N more`. Checks that no more
// than the cap's tags show, and that the plate counts the hidden rest. Its canary turns the tags off: no tag drawn.
import { G } from '../../../../src/state';
import { makeItem } from '../../../../src/loot/items';
import { clearGround, floorTags, groundDrops, setFloorTags, throwItem } from '../../../../src/game/groundItems';
import { drawnLabels, ORDER } from '../../../../src/ui/overlay/layer';
import { asked, plantsCaught, type Found, type Steps } from '../uiKit';
import type { Lab } from '../lab';
import type { RarityId, Slot } from '../../../../src/types';

/** drops thrown for the crowd */
const THROWN = 25;
/** the most tags the floor draws: groundItems' cap, and its `+N more` plate beside them */
const CAPPED = 16;
/** the canary's plant, named in the problem it must cause */
const PLANT = 'tags off';

let wasOn = true;

const SLOTS: Slot[] = ['weapon', 'offhand', 'head', 'chest', 'hands', 'amulet', 'ring'];
const RARITIES: RarityId[] = ['common', 'magic', 'rare', 'epic', 'legendary', 'ascendant', 'ultimate'];

const STATE: Steps = {
  order: 118,
  async open(lab) {
    wasOn = floorTags();
    setFloorTags(!asked.canary, false);
    clearGround();
    for (let i = 0; i < THROWN; i++) {
      throwItem(makeItem({ slot: SLOTS[i % SLOTS.length], rarity: RARITIES[i % RARITIES.length], ilvl: 12, cls: G.player.cls }));
    }
    await lab.step(40);
  },
  close() {
    setFloorTags(wasOn, false);
    clearGround();
  },
  check(): Found {
    const drops = groundDrops().length;
    const tags = drawnLabels().filter((l) => l.order === ORDER.floor).length;
    const lines = [`  floor: ${drops} drops, ${tags} tags drawn`];
    const problems: string[] = [];
    if (asked.canary) {
      if (tags !== 0) problems.push(`floorCrowd: with ${PLANT}, ${tags} tags drawn`);
      else problems.push(`floorCrowd: with ${PLANT}, every tag hidden`);
    } else {
      if (tags > CAPPED) problems.push(`floorCrowd: ${tags} tags drawn for ${drops} drops, more than the cap's ${CAPPED}`);
      if (drops > CAPPED - 1 && tags < CAPPED) {
        problems.push(`floorCrowd: ${drops} drops but ${tags} tags drawn, the +N more plate missing`);
      }
    }
    return { lines, problems };
  },
  canary: (found, state) => plantsCaught(found, state, [{ name: PLANT, what: PLANT }]),
};
export default STATE;
