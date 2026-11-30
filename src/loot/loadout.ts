// Spell loadout: which skill is bound to which key. Any skill may be bound to
// any key, including the same skill on several keys. Persisted in a cookie, per save slot.
// A class whose skills depend on the gear held (the warrior's shield and two-handed skills) keeps
// one loadout per weapon style, so each style comes back as the player left it; one whose weapons have
// schools (the mage's staffs) one per school, and one for no weapon.
import { readCookie, writeCookie, removeCookie } from '../core/cookies';
import { CLASS_IDS } from '../data/classes/index';
import { saveKey, saveSlot } from './saveSlots';
import { cloudTouched } from './cloud';
import type { ClassDef, Gear, HeldStyle, School, SkillDef, SkillKey, WeaponStyle } from '../types';

export type { WeaponStyle };

export const SKILL_KEYS: SkillKey[] = ['mouse0', 'mouse2', '1', '2', '3', '4', 'q'];

/** key -> skill id (the skill's `impl` name), or null for an empty slot */
export type Loadout = Record<SkillKey, string | null>;

const STYLES: HeldStyle[] = ['shield', 'twoHanded', 'dual', 'oneHanded', 'arcane', 'fire', 'lightning', 'healing', 'bare'];

export function weaponStyle(cls: ClassDef, gear: Gear): HeldStyle | null {
  if (cls.schools) return gear.school ?? 'bare';
  if (!cls.skills.some((s) => s.needs)) return null;   // one loadout, whatever is held
  return gear.shield ? 'shield' : gear.twoHanded ? 'twoHanded' : gear.offWeapon ? 'dual' : gear.weapon ? 'oneHanded' : 'bare';
}

/** Whether both hands are empty: no weapon in either, no shield. */
export const emptyHanded = (gear: Gear): boolean => !gear.weapon && !gear.offWeapon && !gear.shield;

/** The school of the weapon a hero of `cls` holds (none: no weapon, or no schools). */
export const schoolHeld = (cls: ClassDef, weapon: { school?: School } | undefined): School | null =>
  (cls.schools && weapon ? weapon.school ?? cls.schools.roll[0] : null);

/** A skill as it is with the weapons held `style`'s way: its own tuning, with that style's over it. */
export function forStyle(def: SkillDef, style: HeldStyle | null): SkillDef {
  const tuned = style ? def.styles?.[style] : undefined;
  return tuned ? { ...def, ...tuned } : def;
}

/** Whether the gear held allows a skill (some need a shield, a two-handed weapon or two weapons). */
export function usableWith(def: SkillDef, gear: Gear): boolean {
  if (def.school) return gear.school === def.school;
  if (def.needs === 'bare') return emptyHanded(gear);
  if (def.needs === 'armed') return !emptyHanded(gear);
  if (def.needs === 'weapon') return !!gear.weapon;
  if (def.needs === 'fist') return !gear.weapon;
  return def.needs === 'shield' ? gear.shield : def.needs === 'twoHanded' ? gear.twoHanded : def.needs === 'dual' ? !!gear.offWeapon : true;
}

/** `defs` with those the gear held doesn't allow last, each group in its own order: a list of a hero's skills shows
 *  what he can cast first (from play: "unavailable spells should be pushed to the right side"). */
export function usableFirst(defs: readonly SkillDef[], gear: Gear): SkillDef[] {
  return [...defs.filter((def) => usableWith(def, gear)), ...defs.filter((def) => !usableWith(def, gear))];
}

/** The skill a key bound to `def` fires with this gear: itself, its fallback for the gear, or none. A school's
 *  spell gives way to the spell of the school held, or with no weapon to the class's `schools.bare`. */
export function resolveFor(def: SkillDef, gear: Gear, cls?: ClassDef): string | null {
  if (usableWith(def, gear)) return def.impl;
  if (def.school) return (gear.school ? cls?.skills.find((s) => s.school === gear.school)?.impl : cls?.schools?.bare) ?? null;
  const fb = def.fallback;
  // (the main hand empty, the fists' skill where the gear allows it: a shield on the other arm too)
  const fists = !gear.weapon && fb?.bare ? cls?.skills.find((s) => s.impl === fb.bare) : undefined;
  if (fists && usableWith(fists, gear)) return fists.impl;
  return (gear.shield ? fb?.shield : gear.twoHanded ? fb?.twoHanded : gear.offWeapon ? fb?.dual : gear.weapon ? fb?.oneHanded : fb?.bare) ?? null;
}

const COOKIE = (classId: string, style: HeldStyle | null, slot?: number) =>
  saveKey(`last-stand-loadout-${classId}${style ? '-' + style : ''}`, slot);

/** The class's defaults (a key gets the last skill listing it), fitted to the gear held. */
export function defaultLoadout(cls: ClassDef, gear?: Gear): Loadout {
  const l = Object.fromEntries(SKILL_KEYS.map((k) => [k, null])) as Loadout;
  for (const s of cls.skills) l[s.key] = s.impl;
  return gear ? fit(cls, l, gear) : l;
}

/** Swap skills the gear doesn't allow for their fallback (or nothing). */
function fit(cls: ClassDef, l: Loadout, gear: Gear): Loadout {
  for (const k of SKILL_KEYS) {
    const def = cls.skills.find((s) => s.impl === l[k]);
    if (def) l[k] = resolveFor(def, gear, cls);
  }
  return l;
}

/** What a saved key bound to `id` loads: itself if the class has it, its successor if it was replaced
 *  (`ClassDef.replaced`), else nothing (`undefined`: the key keeps its default). */
function savedSkill(id: string, known: Set<string>, replaced: Record<string, string> | undefined): string | undefined {
  if (known.has(id)) return id;
  const next = replaced?.[id];
  return next && known.has(next) ? next : undefined;
}

function read(name: string, into: Loadout, known: Set<string>, replaced?: Record<string, string>): boolean {
  try {
    const raw = readCookie(name);
    if (!raw) return false;
    const saved = JSON.parse(raw) as Partial<Record<SkillKey, string | null>>;
    for (const k of SKILL_KEYS) {
      const v = saved[k];
      const skill = typeof v === 'string' ? savedSkill(v, known, replaced) : undefined;
      if (v === null || skill) into[k] = skill ?? null;
    }
    return true;
  } catch { return false; /* corrupt cookie: keep defaults */ }
}

/**
 * Load the saved loadout for the gear held (in the save slot in use, by default), falling back to
 * defaults for missing / unknown entries. A style never set up yet starts from the loadout saved
 * before there were styles, if any.
 */
export function loadLoadout(cls: ClassDef, gear: Gear, slot?: number): Loadout {
  const style = weaponStyle(cls, gear);
  const known = new Set(cls.skills.map((s) => s.impl));
  const loadout = defaultLoadout(cls);
  const saved = (name: string) => read(name, loadout, known, cls.replaced);
  if (!saved(COOKIE(cls.id, style, slot)) && style) saved(COOKIE(cls.id, null, slot));
  return fit(cls, loadout, gear);
}

export function saveLoadout(cls: ClassDef, gear: Gear, loadout: Loadout): void {
  writeCookie(COOKIE(cls.id, weaponStyle(cls, gear)), JSON.stringify(loadout));
  if (saveSlot() === 1) cloudTouched();
}

/** Erase a save slot's loadouts (every class and weapon style). */
export function eraseLoadouts(slot: number): void {
  for (const id of CLASS_IDS) for (const style of [null, ...STYLES]) removeCookie(COOKIE(id, style, slot));
}
