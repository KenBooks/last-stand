// `lab village`'s items dragged with a real mouse (from play, on main: "when dragging weapon into off hand it
// freezes", "dragging weapon from main hand to inventory freezes too", "these drag rectangles stayed after closing
// inventory"): at the chest, what the hero wears in a slot is dragged to the stash and comes off, a stash item is
// dragged onto its slot and goes on, and no drag's picture is left on the screen after either. The kit plays HTML's
// drag and drop from the pointer's own events (`src/ui/kit/forward.ts`), and it told a drop with the data of a drag
// it had already let go: the drop threw, nothing landed and the picture stayed. `canary` lets the worn item go on
// its own slot, which must be read as still worn.
import { middleOf } from './lab';
import type { Lab, PagePoint } from './lab';
import { G } from '../../../src/state';
import { equipFromStash } from '../../../src/loot/profile';
import { openPanels } from '../../../src/ui/menus';
import { LAYERS, layer } from '../../../src/ui/kit/panelLayers';
import { viewBy } from './villageHallCull';
import type { LightsChecked } from './villageLights';
import type { Slot } from '../../../src/types';

/** how far the mouse moves off its press before the drag's way to its target (css px): past the kit's threshold */
const PULL = 14;

/** The first slot the hero wears something in. */
function wornSlot(): Slot {
  const worn = Object.entries(G.profile.equipped).find(([, item]) => item);
  if (!worn) throw new Error('lab: village: the hero wears nothing to drag');
  return worn[0] as Slot;
}

/** The page's element at `selector`, which must be there. */
function part(selector: string): HTMLElement {
  const found = document.querySelector<HTMLElement>(selector);
  if (!found) throw new Error(`lab: village: no ${selector} on the page`);
  return found;
}

/** The pictures of drags on the screen now: none once a drag is over. */
function dragPictures(): number {
  return layer(LAYERS.drag).inside.length;
}

/** The mouse pressed on `from`, pulled off its press and moved to `to`, and let go there, as a player drags. */
async function dragged(lab: Lab, from: PagePoint, to: PagePoint): Promise<void> {
  await lab.mouseDown(from);
  await lab.mouseTo({ x: from.x + PULL, y: from.y });
  await lab.mouseTo({ x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 });
  await lab.mouseTo(to);
  await lab.mouseUp(to);
  await lab.step(1);
}

/** What the hero wears dragged to the stash and a stash item dragged onto its slot, each landing, no picture left. */
export async function itemsDragged(lab: Lab, canary: boolean): Promise<LightsChecked> {
  await viewBy(lab, 'top');
  const slot = wornSlot();
  const item = G.profile.equipped[slot]!;
  const slotAt = `.eslot[data-slot="${slot}"]`;
  openPanels('chest');
  await lab.step(1);
  try {
    const worn = middleOf(part(slotAt));
    await dragged(lab, worn, canary ? { x: worn.x + PULL, y: worn.y } : middleOf(part('#stash')));
    const cameOff = !G.profile.equipped[slot];
    const leftAfterOff = dragPictures();
    if (canary) {
      const line = `the worn ${slot} let go on its own slot: ${cameOff ? 'came off' : 'still worn'}`;
      return { lines: [line], problems: [], caught: !cameOff, moments: [] };
    }
    const held = G.profile.stash.length;
    const back = document.querySelector<HTMLElement>(`#stash .sitem[data-slot="${slot}"][draggable="true"]`);
    let wentOn = false;
    if (back) {
      await dragged(lab, middleOf(back), middleOf(part(slotAt)));
      wentOn = Boolean(G.profile.equipped[slot]) && G.profile.stash.length === held - 1;
    }
    const leftAfterOn = dragPictures();
    const line = `the worn ${slot} dragged to the stash: ${cameOff ? 'came off' : 'still worn'}, `
      + `${leftAfterOff} of the drag's pictures left; a stash ${slot} dragged onto its slot: `
      + `${wentOn ? 'went on' : back ? 'stayed in the stash' : 'none in the stash to drag'}, ${leftAfterOn} left`;
    const fine = cameOff && wentOn && leftAfterOff === 0 && leftAfterOn === 0;
    return { lines: [line], problems: fine ? [] : [line], caught: null, moments: [] };
  } finally {
    // (the hero as he was: the item he wore back on him, whatever a drag put there)
    if (G.profile.equipped[slot]?.id !== item.id && G.profile.stash.some((one) => one.id === item.id)) {
      equipFromStash(G.profile, item.id, slot);
    }
    openPanels(null);
  }
}
