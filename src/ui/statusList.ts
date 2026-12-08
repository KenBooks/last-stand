// The status effects on a hero now, as the HUD's status row shows them (ui/statusRow.ts): which, how many or how much
// (a count: vines ×3, a crowd's −30%), and the time each has left. Pure, read from a plain shape of the hero's state
// (`StatusHero`), so its rules are unit-tested (tools/lab/test/statusList.test.mjs) and the row writes only what
// changed.
import { STATUS_ORDER, type StatusId } from '../data/statusEffects.ts';

/** what of a hero's state the row reads (entities/player.ts's names, all game time but `drag`) */
export interface StatusHero {
  /** how many vines hold his feet now (`Player.vines`) and until when the longest does */
  vines: number;
  rootedUntil: number;
  /** in the Rootmother's shut cage (entities/rootCage.ts `caged`) */
  caged: boolean;
  stunnedUntil: number;
  seizedUntil: number;
  guardBroken: number;
  /** the share of his speed the crowd in his way leaves him (1 in the open) */
  drag: number;
  chilledUntil: number;
  heldUntil: number;
  heldFrozen: boolean;
  /** what his ward still takes, and its time left (s) */
  ward: { amount: number; t: number } | null;
  unchainedUntil: number;
  /** when a heal coming in last gave (the latest of `Player.healsIn`'s `at`) */
  healAt: number | null;
  /** the waves the tavern's ale still lasts */
  aleWaves: number;
  /** and Foxrun Red's */
  foxWaves: number;
}

/** an effect shown: its count or amount (text, '' for none) and its time left (s; null when it isn't timed) */
export interface Shown { id: StatusId; count: string; left: number | null }

/** a crowd's slow is shown once it takes this share of his pace or more (a body brushing past one foe is no effect) */
export const HEMMED_FROM = 0.1;
/** a heal coming in is shown while it last gave within this (s; as the attributes' live regeneration, attributes.ts) */
export const MENDING_FOR = 0.3;

/** The effects on hero `h` at game time `now`, in the row's order (what holds him first). */
export function statusesOf(h: StatusHero, now: number): Shown[] {
  const found = new Map<StatusId, Shown>();
  const timed = (id: StatusId, until: number, count = ''): void => {
    if (until > now) found.set(id, { id, count, left: until - now });
  };
  if (h.vines > 0) timed('vines', h.rootedUntil, `×${h.vines}`);
  if (h.caged) found.set('caged', { id: 'caged', count: '', left: null });
  timed('stunned', h.stunnedUntil);
  timed('seized', h.seizedUntil);
  timed('guardBroken', h.guardBroken);
  const slowed = 1 - h.drag;
  if (slowed >= HEMMED_FROM) {
    found.set('hemmed', { id: 'hemmed', count: `−${Math.round(slowed * 20) * 5}%`, left: null });
  }
  timed('chilled', h.chilledUntil);
  timed(h.heldFrozen ? 'frozen' : 'dazed', h.heldUntil);
  if (h.ward && h.ward.t > 0 && h.ward.amount > 0) {
    found.set('ward', { id: 'ward', count: String(Math.ceil(h.ward.amount)), left: h.ward.t });
  }
  timed('unchained', h.unchainedUntil);
  if (h.healAt !== null && now - h.healAt < MENDING_FOR) found.set('mending', { id: 'mending', count: '', left: null });
  if (h.aleWaves > 0) found.set('ale', { id: 'ale', count: String(h.aleWaves), left: null });
  if (h.foxWaves > 0) found.set('foxrun', { id: 'foxrun', count: String(h.foxWaves), left: null });
  return STATUS_ORDER.filter((id) => found.has(id)).map((id) => found.get(id)!);
}

/** A time left as the row says it: whole seconds rounded up, tenths under 1 s; '' for none. */
export function leftText(left: number | null): string {
  if (left === null || left <= 0) return '';
  return left < 1 ? left.toFixed(1) : String(Math.ceil(left));
}
