// Persistent profiles, one per class and save slot: equipment, stash and records (localStorage).
// Classes share nothing, so each has its own loot and starting waves.
import { CLASSES, CLASS_IDS, DEFAULT_CLASS } from '../data/classes/index';
import { RUN } from '../data/balance';
import { readCookie, writeCookie, removeCookie } from '../core/cookies';
import { saveKey, saveSlot } from './saveSlots';
import { cloudTouched } from './cloud';
import { basesFor, makeItem, byValue, isTwoHanded, fitsOffhand } from './items';
import { pick } from '../util';
import { tradeLocked } from './trade';
import { seedPr423Gear } from './pr423Gear'; // PR 423's test gear: to remove, unbind these lines only (pr423Gear.ts says why)
import { seedPr499Gear } from './pr499Gear'; // PR 499's test gear: to remove, unbind these lines only
import { seedPr527Gear } from './pr527Gear'; // PR 527's test gear: to remove, unbind these lines only
import { seedPr487Staffs } from './pr487Staffs'; // PR 487's test staffs: to remove, unbind these lines only
import type { Item, Profile, Slot } from '../types';
import { emit } from '../events';

const KEY = (classId: string, slot?: number) => saveKey(`last-stand.profile.${classId}.v1`, slot);
/** the single profile from before there were classes to choose from: the mage's (in slot 1) */
const LEGACY = 'last-stand.profile.v1';
const CLASS_COOKIE = 'last-stand-class';

function fresh(classId: string): Profile {
  const cls = CLASSES[classId];
  const equipped: Profile['equipped'] = {};
  for (const g of cls.starterGear) {
    const needsOneHand = g.slot === 'weapon' && cls.starterGear.some((s) => s.slot === 'offhand');
    const base = needsOneHand ? pick(basesFor(g.slot, cls).filter((b) => !cls.twoHanded?.includes(b))) : undefined;
    equipped[g.slot] = makeItem({ ...g, cls, base, school: cls.schools?.roll[0] });
  }
  const p: Profile = {
    classId: cls.id,
    equipped,
    stash: [],
    records: { bestWave: 0, bestBanked: {}, bestReached: {}, runs: 0, banked: 0, bestScore: 0, kills: 0, time: 0 },
  };
  giveStarterStash(p);
  seedPr423Gear(p, true); // PR 423's test gear
  seedPr499Gear(p, true); // PR 499's test gear
  seedPr527Gear(p, true); // PR 527's test gear
  seedPr487Staffs(p, true); // PR 487's test staffs
  return p;
}

/** Its class's starter stash into a profile that hasn't had it, as much as the bag holds; whether it gave any. */
function giveStarterStash(p: Profile): boolean {
  const cls = CLASSES[p.classId];
  if (p.starterGiven || !cls?.starterStash) return false;
  for (const g of cls.starterStash) {
    if (p.stash.length >= RUN.bagLimit) break;
    p.stash.push(makeItem({ ...g, cls }));
  }
  p.starterGiven = true;
  return true;
}

/** Weapons saved before a class's weapons had schools are its first (the mage's: arcane, what they cast then). */
function attune(p: Profile, classId: string): void {
  const first = CLASSES[classId]?.schools?.roll[0];
  if (!first) return;
  for (const it of [...Object.values(p.equipped), ...p.stash]) if (it?.slot === 'weapon') it.school ??= first;
}

/** A lone blade is a main weapon. Leaving it in the off-hand enabled Twin Fangs and cut its damage. */
function moveLoneWeapon(gear: Profile['equipped']): void {
  if (!gear.weapon && gear.offhand?.slot === 'weapon') {
    gear.weapon = gear.offhand;
    delete gear.offhand;
  }
}

function read(key: string, classId: string): Profile | null {
  const raw = localStorage.getItem(key);
  if (!raw) return null;
  const p = JSON.parse(raw);
  if (!p || !p.equipped || !Array.isArray(p.stash)) return null;
  attune(p, classId);
  moveLoneWeapon(p.equipped);
  p.records.bestBanked ??= {}; // older profiles: bestWave counts deaths too, so start over
  p.records.bestReached ??= { ...p.records.bestBanked }; // only banked waves have a known biome in old saves
  return p;
}

export function loadProfile(classId: string): Profile {
  try {
    const p = read(KEY(classId), classId);
    if (p) {
      const loaded = { ...p, classId };
      // (a profile played before its class had a starter stash gets it now, once)
      if (giveStarterStash(loaded)) saveProfile(loaded);
      if (seedPr423Gear(loaded, false)) saveProfile(loaded); // PR 423's test gear
      if (seedPr499Gear(loaded, false)) saveProfile(loaded); // PR 499's test gear
      if (seedPr527Gear(loaded, false)) saveProfile(loaded); // PR 527's test gear
      if (seedPr487Staffs(loaded, false)) saveProfile(loaded); // PR 487's test staffs
      return loaded;
    }
    if (classId === 'mage' && saveSlot() === 1) {
      const old = read(LEGACY, classId);
      if (old) {
        old.classId = classId;
        if (saveProfile(old)) localStorage.removeItem(LEGACY);
        return old;
      }
    }
  } catch { /* storage unavailable or corrupt: start fresh */ }
  return fresh(classId);
}

/** Saves `p` in the save slot in use, or in `slot` (a trade settled after the player switched slot: loot/trade.ts). */
export function saveProfile(p: Profile, slot = saveSlot()): boolean {
  p.saved = Date.now();
  try { localStorage.setItem(KEY(p.classId, slot), JSON.stringify(p)); } catch { return false; }
  if (slot === 1) cloudTouched();
  return true;
}

/** A class's profile in a save slot as stored, without touching it (null: never played there). */
export function peekProfile(classId: string, slot: number): Profile | null {
  try {
    return read(KEY(classId, slot), classId) ?? (classId === 'mage' && slot === 1 ? read(LEGACY, classId) : null);
  } catch { return null; }
}

/** Erase a save slot's heroes (every class) and the class it was on. */
export function eraseProfiles(slot: number): void {
  try {
    for (const id of CLASS_IDS) localStorage.removeItem(KEY(id, slot));
    if (slot === 1) localStorage.removeItem(LEGACY);
  } catch { /* storage unavailable */ }
  removeCookie(saveKey(CLASS_COOKIE, slot));
}

/** Start the class over (the other classes keep theirs). */
export function resetProfile(classId: string): Profile {
  const p = fresh(classId);
  saveProfile(p);
  return p;
}

/** The class picked last time in the lobby, in the save slot in use (cookie). */
export function savedClass(fallback = DEFAULT_CLASS): string {
  const id = readCookie(saveKey(CLASS_COOKIE));
  return id && Object.hasOwn(CLASSES, id) ? id : fallback;
}

/** Whether a hero was ever chosen or played in the save slot in use (a first visit has neither: it opens on the hero
 *  selection screen; a player from before it had played the mage without ever choosing). */
export const hasSavedClass = (): boolean =>
  readCookie(saveKey(CLASS_COOKIE)) !== null || CLASS_IDS.some((id) => peekProfile(id, saveSlot()) !== null);

export function saveClass(classId: string): void { writeCookie(saveKey(CLASS_COOKIE), classId); }

/** The slots an item can go in: its own, and the off-hand for a one-handed weapon of a class that dual-wields. */
export function slotsFor(p: Profile, item: Item): Slot[] {
  return fitsOffhand(item, CLASSES[p.classId]) ? ['weapon', 'offhand'] : [item.slot];
}

// Move an item from the stash into a slot (swapping out the current one). Without a slot, it goes in
// its own, except a one-handed weapon fills an empty off-hand next to another one-hander
export function equipFromStash(p: Profile, itemId: string, to?: Slot): void {
  const idx = p.stash.findIndex((i) => i.id === itemId);
  // (an item in an open trade's offer stays in the stash until the trade is over: loot/trade.ts)
  if (idx < 0 || tradeLocked.has(itemId)) return;
  const item = p.stash[idx];
  const cls = CLASSES[p.classId];
  const main = p.equipped.weapon;
  const slot = to ?? (fitsOffhand(item, cls) && main && !isTwoHanded(main, cls) && !p.equipped.offhand ? 'offhand' : item.slot);
  if (!slotsFor(p, item).includes(slot)) return;
  const prev = p.equipped[slot];
  // a two-handed weapon and an off-hand don't go together: the other one goes to the stash
  const clash = slot === 'weapon' && isTwoHanded(item, cls) ? 'offhand' : slot === 'offhand' && isTwoHanded(main, cls) ? 'weapon' : null;
  const bumped = clash ? p.equipped[clash] : undefined;
  if (bumped && p.stash.length + (prev ? 1 : 0) > RUN.bagLimit) return;
  p.stash.splice(idx, 1);
  if (prev) p.stash.splice(idx, 0, prev);
  if (bumped) { delete p.equipped[clash!]; p.stash.unshift(bumped); }
  p.equipped[slot] = item;
  moveLoneWeapon(p.equipped);
  saveProfile(p);
  emit('itemEquipped', item);
}

export function unequip(p: Profile, slot: Slot): void {
  const it = p.equipped[slot];
  if (!it || p.stash.length >= RUN.bagLimit) return;
  delete p.equipped[slot];
  moveLoneWeapon(p.equipped);
  p.stash.unshift(it);
  saveProfile(p);
}

/** Take an item out of the stash (to throw it on the lobby floor). */
export function discard(p: Profile, itemId: string): Item | undefined {
  if (tradeLocked.has(itemId)) return undefined;
  const it = p.stash.find((i) => i.id === itemId);
  p.stash = p.stash.filter((i) => i !== it);
  saveProfile(p);
  return it;
}

export function discardEquipped(p: Profile, slot: Slot): Item | undefined {
  const it = p.equipped[slot];
  delete p.equipped[slot];
  moveLoneWeapon(p.equipped);
  saveProfile(p);
  return it;
}

/** An item picked up off the lobby floor; false when the stash is full. */
export function addToStash(p: Profile, item: Item): boolean {
  if (p.stash.length >= RUN.bagLimit) return false;
  p.stash.unshift(item);
  saveProfile(p);
  return true;
}

// When the stash would overflow, the least valuable items of stash and loot together
// go, so new loot pushes out weaker stash items and is only discarded when nothing in
// the stash is weaker (on a tie the stash item stays).
export function bankItems(p: Profile, items: Item[]): { lost: Item[]; replaced: Item[] } {
  const keep = new Set([...p.stash, ...items].sort(byValue).slice(0, RUN.bagLimit));
  const replaced = p.stash.filter((i) => !keep.has(i));
  const kept = items.filter((i) => keep.has(i)).sort(byValue);
  p.stash = p.stash.filter((i) => keep.has(i)).concat(kept);
  p.records.banked += kept.length;
  saveProfile(p);
  emit('spoilsBanked');
  return { lost: items.filter((i) => !keep.has(i)), replaced };
}
