// A partner's study as this game shows it (#964; the local hero's own is game/study.ts): his copy takes, reads and puts
// back the book his game says he's at, on his own reader here (Hollis's beats, game/studyBooks.ts), his weapon put away
// meanwhile. What each game says of its own hero is `readingToSay` in game/study.ts, sent in its state (net/reading.ts).
import { G } from '../state';
import { on } from '../events';
import { study } from '../world/studyBooks';
import { shelfClaims } from '../world/shelfSlots';
import {
  dropGoneReaders, heroSlots, letBook, readerKept, readerOf, roomYaw, standOf, type BookBeat, type Source,
} from './studyBooks';
import type { StudyPhase } from './study';
import type { Player } from '../entities/player';
import type { Gear } from '../types';

/** the beats a hero at a book is told by, in the order they're said */
export const BEATS: readonly BookBeat[] = ['take', 'read', 'put'];
/** a source as a number on the wire: a shelf's book past `SHELF_CODE` (a table's, once, under it) */
const SHELF_CODE = 100;
export const codeOf = (src: Source): number => SHELF_CODE + src.id;
const sourceOf = (code: number): Source | null => (code < SHELF_CODE ? null : { kind: 'shelf', id: code - SHELF_CODE });

/** A partner's copy reading: his book and beat as last told, and the gear his model showed before his weapon was put
 *  away. His copy takes, reads and puts back his book on his own reader here, Hollis's beats, read till his game says
 *  he puts it back. */
interface PartnerReading { src: Source; phase: BookBeat; gear: Gear }
export const partners = new Map<Player, PartnerReading>();

/** Partner `p`'s game says what he's doing at the books (`readingToSay`'s number), as each of his states comes. */
export function heardReading(p: Player, said: number): void {
  const was = partners.get(p);
  const src = said ? sourceOf(Math.floor((said - 1) / 3)) : null;
  if (!src || !study.group || G.arena.room !== 'library' || !heroSlots()[src.id]) {
    if (was) endPartner(p, was);
    return;
  }
  const phase = BEATS[(said - 1) % 3], reader = readerOf(p);
  if (!reader) return;
  shelfClaims.heroes.set(p.slot, standOf(src).clone());
  if (!was || codeOf(was.src) !== codeOf(src)) {
    // (a new book: taken on Hollis's beats, read till his game says he puts it back)
    if (!was) {
      partners.set(p, { src, phase, gear: { ...p.gear } });
      p.model.setGear?.({ ...p.gear, weapon: null, offWeapon: null, shield: false, twoHanded: false });
    } else Object.assign(was, { src, phase });
    reader.rounds.readBook(heroSlots()[src.id], Infinity, roomYaw(p.facing));
    if (phase === 'put') reader.rounds.endRead();
    return;
  }
  if (was.phase !== phase && phase === 'put') reader.rounds.endRead();
  was.phase = phase;
}

/** partner `p` no longer reading: his book put back on its shelf, his claim let go, his weapon shown again */
function endPartner(p: Player, was: PartnerReading): void {
  partners.delete(p);
  readerOf(p)?.rounds.stand();
  letBook(p, was.src);
  shelfClaims.heroes.delete(p.slot);
  p.model.setGear?.(was.gear);
}

/** partners gone from the game (left, or their copy built again for a new look) let go of: their book back on its
 *  shelf, their claim and reader let go (the map held each gone Player, his book out, while the library stayed up) */
export function dropGonePartners(): void {
  for (const [p, was] of partners) {
    if (G.players.includes(p)) continue;
    partners.delete(p);
    readerKept(p)?.rounds.stand();
    letBook(p, was.src);
    shelfClaims.heroes.delete(p.slot);
  }
  dropGoneReaders();
}

/** the partners reading now (the lab reads them) */
export const partnersReading = (): ReadonlyMap<Player, { src: Source; phase: StudyPhase }> => partners;

// (a partner gone from the game: his book put away)
on('roomShown', () => { for (const [p, was] of partners) endPartner(p, was); });
