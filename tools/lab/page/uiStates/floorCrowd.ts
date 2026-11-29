// `lab ui`'s `floorCrowd` state (#997: a crowded lobby floor): 25 items thrown on the floor, pictured as the
// player sees them: past five drops one plate (`N items`, its rarities, its best power) instead of a wall of tags.
// Clicking the plate expands every tag; clicking a rarity's count shows that rarity alone; clicking the plate again
// collapses it. Its canary turns the tags off: no tag drawn.
import { G } from '../../../../src/state';
import { makeItem } from '../../../../src/loot/items';
import { clearGround, floorPlate, groundDrops, setFloorTags, throwItem } from '../../../../src/game/groundItems';
import { drawnLabels, ORDER } from '../../../../src/ui/overlay/layer';
import { asked, plantsCaught, type Found, type Steps } from '../uiKit';
import type { Lab } from '../lab';
import type { RarityId, Slot } from '../../../../src/types';

/** drops thrown for the crowd */
const THROWN = 25;
/** the canary's plant, named in the problem it must cause */
const PLANT = 'tags off';

const SLOTS: Slot[] = ['weapon', 'offhand', 'head', 'chest', 'hands', 'amulet', 'ring'];
const RARITIES: RarityId[] = ['common', 'magic', 'rare', 'epic', 'legendary', 'ascendant', 'ultimate'];

/** a click at (x, y, css px): through the press the game takes, as the player's own */
async function clickAt(lab: Lab, x: number, y: number): Promise<void> {
  const el = G.renderer.domElement;
  const init = { bubbles: true, button: 0, clientX: x, clientY: y, pointerType: 'mouse' };
  el.dispatchEvent(new PointerEvent('pointerdown', init));
  el.dispatchEvent(new PointerEvent('pointerup', init));
  await lab.step(3);
}

const STATE: Steps = {
  order: 118,
  async open(lab) {
    setFloorTags(!asked.canary, false);
    clearGround();
    for (let i = 0; i < THROWN; i++) {
      throwItem(makeItem({ slot: SLOTS[i % SLOTS.length], rarity: RARITIES[i % RARITIES.length], ilvl: 12, cls: G.player.cls }));
    }
    await lab.step(40);
  },
  close() {
    setFloorTags(true, false);
    clearGround();
  },
  async check(canary, lab): Promise<Found> {
    const drops = groundDrops().length;
    const lines = [`  floor: ${drops} drops`];
    const problems: string[] = [];
    const tags = (): number => drawnLabels().filter((l) => l.order === ORDER.floor).length;
    if (canary) {
      if (tags() !== 0) problems.push(`floorCrowd: with ${PLANT}, ${tags()} tags drawn`);
      else problems.push(`floorCrowd: with ${PLANT}, every tag hidden`);
      return { lines, problems };
    }
    // collapsed: the plate alone
    if (tags() !== 1) problems.push(`floorCrowd: ${tags()} tags drawn for ${drops} drops, expected the plate alone`);
    // expand: every tag and the plate
    const plate = floorPlate();
    if (!plate) problems.push('floorCrowd: no plate to expand');
    else {
      await clickAt(lab, plate.x + 10, plate.y + 6);
      const expanded = tags();
      if (expanded !== drops + 1) problems.push(`floorCrowd: expanded shows ${expanded} tags, expected ${drops + 1}`);
      // filter: the rarest count alone (ultimate is rarest of what was thrown)
      const again = floorPlate();
      const span = again?.spans[0];
      if (!span) problems.push('floorCrowd: no rarity count to filter');
      else {
        const want = groundDrops().filter((d) => d.item.rarity === span.rarity).length + 1;
        await clickAt(lab, span.x + span.w / 2, again.lineY + again.lineH / 2);
        const filtered = tags();
        if (filtered !== want) problems.push(`floorCrowd: filtered to ${span.rarity} shows ${filtered} tags, expected ${want}`);
        // collapse: the plate alone again
        const back = floorPlate();
        if (!back) problems.push('floorCrowd: no plate to collapse');
        else {
          await clickAt(lab, back.x + 10, back.y + 6);
          if (tags() !== 1) problems.push(`floorCrowd: collapsed shows ${tags()} tags, expected the plate alone`);
        }
      }
    }
    lines.push(`  floor: expanded and filtered by click, collapsed again`);
    return { lines, problems };
  },
  canary: (found, state) => plantsCaught(found, state, [{ name: PLANT, what: PLANT }]),
  /** the expanded pile and one rarity filtered, pictured besides the collapsed one */
  async pictures(lab: Lab) {
    if (asked.canary) return [];
    const out = [];
    const plate = floorPlate();
    if (plate) {
      await clickAt(lab, plate.x + 10, plate.y + 6);
      out.push(await lab.screen('floorCrowd expanded'));
      const expanded = floorPlate();
      const span = expanded?.spans[0];
      if (span) {
        await clickAt(lab, span.x + span.w / 2, (expanded?.lineY ?? 0) + (expanded?.lineH ?? 0) / 2);
        out.push(await lab.screen('floorCrowd filtered'));
        const back = floorPlate();
        if (back) await clickAt(lab, back.x + 10, back.y + 6);
      }
    }
    return out;
  },
};
export default STATE;
