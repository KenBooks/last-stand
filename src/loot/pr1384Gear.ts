// PRs 1406 and 1408 show the Orb and Lantern at every rarity. A new Mage wears the first one.
// PR 1405 gives the Mage the full wardrobe, including the Ultimate Raiment.
// PR 1402 uses the same layout for the Ranger, with all three bow bases.
// PR 1401 reuses this wardrobe only for the Warrior in its own preview.
// PR 1384's wardrobe. Keep the preview's equipped items and saves. On a fresh Mage the bag and chest
// each get 35 items, leaving five spaces in each for swapping. Remove the three bindings in profile.ts
// to retire the seed, as for PR 423.
import { RUN } from '../data/balance';
import { CLASSES } from '../data/classes/index';
import { RARITIES, SLOTS } from '../data/items';
import type { Profile, School, Slot } from '../types';
import { basesFor, makeItem } from './items';
import { saveKey } from './saveSlots';

export function seedPr1384Gear(p: Profile, fresh: boolean): boolean {
  if (typeof location === 'undefined') return false;
  const fullBag = location.hostname === 'pr-1415.ls.wellscoped.dev';
  const warrior = location.hostname === 'pr-1401.ls.wellscoped.dev' && p.classId === 'warrior';
  const ranger = location.hostname === 'pr-1402.ls.wellscoped.dev' && p.classId === 'ranger';
  const outfits = location.hostname === 'pr-1405.ls.wellscoped.dev' && p.classId === 'mage';
  const orbs = location.hostname === 'pr-1406.ls.wellscoped.dev' && p.classId === 'mage';
  const lanterns = location.hostname === 'pr-1408.ls.wellscoped.dev' && p.classId === 'mage';
  const offhand = lanterns ? 'Lantern' : orbs ? 'Orb' : undefined;
  if (!fullBag && !offhand && !outfits && !warrior && !ranger && location.hostname !== 'pr-1384.ls.wellscoped.dev') return false;
  const cls = CLASSES[p.classId];
  if (!cls) return false;
  const preview = fullBag ? 1415 : lanterns ? 1408 : orbs ? 1406 : outfits ? 1405 : ranger ? 1402 : warrior ? 1401 : 1384;
  const key = saveKey(`last-stand.pr${preview}-gear.${p.classId}`);
  try {
    if (!fresh && localStorage.getItem(key)) return false;
  } catch { return false; }

  const { inventory, stash } = p;
  const room = (store: Profile['inventory']) => store.length < (store === inventory ? RUN.stores.inventory : RUN.stores.stash);
  const schools = cls.schools?.roll;
  let added = false;
  function give(slot: Slot, tier: number, inBag: boolean, school?: School, variant = 0): void {
    const first = inBag ? inventory : stash, other = inBag ? stash : inventory;
    const into = room(first) ? first : other;
    if (!room(into)) return;
    const bases = basesFor(slot, cls);
    const base = offhand && slot === 'offhand' ? offhand
      : outfits && slot === 'chest' && RARITIES[tier].id === 'ultimate' ? 'Raiment'
      : bases[(fullBag ? variant : tier + variant) % bases.length];
    const item = makeItem({ cls, slot, base, school, rarity: RARITIES[tier].id, ilvl: 10 });
    if (offhand && fresh && slot === 'offhand' && !p.equipped.offhand) p.equipped.offhand = item;
    else into.push(item);
    added = true;
  }

  // PR 1415 shows all rarities in the inventory. Fill only the free
  // cells once, leaving the chest, worn gear and existing items alone.
  if (fullBag) {
    const slots = SLOTS.filter(slot => !cls.excludeSlots?.includes(slot));
    for (let i = 0; room(inventory) && i < RUN.stores.inventory; i++) {
      const slot = slots[i % slots.length];
      const round = Math.floor(i / slots.length);
      const tier = (round + i % slots.length) % RARITIES.length;
      give(slot, tier, true, slot === 'weapon' && schools ? schools[round % schools.length] : undefined, round);
    }
    try { localStorage.setItem(key, '1'); } catch { /* storage unavailable */ }
    return added;
  }

  // Give every wearable slot first. Cycle the bases and staff school through the rarities in
  // the bag so even a returning player with a partly full chest can try every spell.
  for (let i = 0; i < RARITIES.length; i++) {
    for (const slot of SLOTS) {
      if (cls.excludeSlots?.includes(slot)) continue;
      const school = slot === 'weapon' && schools ? schools[i % schools.length] : undefined;
      give(slot, i, slot !== 'amulet' && slot !== 'ring', school);
    }
  }
  // A second one-hander at every rarity lets the same save try dual wielding.
  if (warrior) for (let i = 0; i < RARITIES.length; i++) give('weapon', i, false, undefined, (i + 1) % 3 - i);
  if (ranger) for (let i = 0; i < RARITIES.length; i++) {
    for (let j = 1; j < basesFor('weapon', cls).length; j++) give('weapon', i, false, undefined, j);
  }
  if (schools) for (let i = 0; i < RARITIES.length; i++) {
    for (let j = 1; j < schools.length; j++) give('weapon', i, false, schools[(i + j) % schools.length], j);
  }
  try { localStorage.setItem(key, '1'); } catch { /* storage unavailable */ }
  return added;
}
