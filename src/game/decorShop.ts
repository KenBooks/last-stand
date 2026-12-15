// Odo's curios on sale (data/decor.ts; his spots world/shopDecor.ts, the buying ui/screens/decor through his talk):
// four pieces at a time, set out afresh every 24 hours of real time (from Victor's review of #1076: "maybe once every
// 24 hours", "should be fewer at a time... to give more value, like 3-4"). The day's stock is picked from the day's
// number alone (`stockOf`), shuffled once through each size of piece before starting again, a grand piece for
// a grand spot, none twice: so every game shows the same on the same day, and in co-op every game shows the host's day
// ("people would be seeing host's selection, so in shop everyone sees same"), asked as a guest comes in. A curio the
// slot owns may turn up and be bought again ("Should items appear on rotation even if you own 1 already?" "I'd say
// yes"). A piece bought is gone from its spot for that hero till the next day (`Profile.odoSold`): buying is each
// player's own.
import { G } from '../state';
import {
  DECOR, RESTOCK_EVERY, SHOP_SPOT_DEFS, SHOP_SPOTS, WARES, type DecorId,
} from '../data/decor';
import { villageObject } from './village';
import { saveProfile } from '../loot/profile';
import { shopDecor, whileShopShown } from '../world/shopDecor';
import { onMessages } from '../net/messages';
import { isHost, isGuest } from '../net/role';
import { sendControl, sendPeer } from '../net/session';
import { mulberry } from '../util';

/** how long the shop may go unshown between two frames and the hero still be counted in it (s) */
const AWAY_FROM = 0.5;

/** the clock the day is read by (ms since the epoch): the browser's, or a harness's held one */
let clock: () => number = () => Date.now();
/** the host's day, while this game is a guest that has heard it (null: its own) */
let hostDay: number | null = null;
/** the day the shop was last stocked for, and the game time it was last shown (s) */
let stockedDay: number | null = null, lastShown = -Infinity;

/** The day `now` falls in (days since the epoch, by `RESTOCK_EVERY`). */
export const dayOf = (now: number): number => Math.floor(now / RESTOCK_EVERY);

/** The day the shop shows now: the host's in co-op, else this game's own. */
export const shopDay = (): number => hostDay ?? dayOf(clock());

/** How long till the next day's lot is set out (ms), by this game's clock. */
export const msToNewLot = (): number => RESTOCK_EVERY - (clock() % RESTOCK_EVERY);

/** Each size has its own shuffle. Read by position so an odd number of wares can span two lots. */
function lot(day: number, grand: boolean): DecorId[] {
  const pool = WARES.filter(id => !!DECOR[id].grand === grand);
  const count = SHOP_SPOT_DEFS.filter(spot => !!spot.grand === grand).length;
  const start = day * count;
  const round = Math.floor(start / pool.length);
  const offset = start - round * pool.length;
  const order = (n: number): DecorId[] => {
    const draw = mulberry(n ^ (grand ? 0x676e64 : 0x6f646f));
    const left = pool.slice();
    return pool.map(() => left.splice(Math.floor(draw() * left.length), 1)[0]);
  };
  // Keep the last third fixed so tomorrow can recover it without replaying past days.
  // At least a third remain for the opening even after excluding the previous tail.
  const gap = Math.floor(pool.length / 3);
  const deal = (n: number): DecorId[] => {
    const cards = order(n);
    const recent = new Set(order(n - 1).slice(pool.length - gap));
    const first = cards.filter(id => !recent.has(id)).slice(0, gap);
    return first.concat(cards.filter(id => !first.includes(id)));
  };
  const today = deal(round).slice(offset, offset + count);
  return today.length === count ? today : today.concat(deal(round + 1).slice(0, count - today.length));
}

/** The same four pieces in every game, in stand order. */
export function stockOf(day: number): DecorId[] {
  const grand = lot(day, true), small = lot(day, false);
  return SHOP_SPOT_DEFS.map(spot => (spot.grand ? grand : small).shift()!);
}

/** The spots the hero in play has bought from on day `day`. */
function soldOn(day: number): readonly number[] {
  const sold = G.profile.odoSold;
  return sold && sold.day === day ? sold.spots : [];
}

/** What each spot shows now (null: bare). */
export function shopShows(): (DecorId | null)[] {
  const shop = shopDecor();
  return Array.from({ length: SHOP_SPOTS }, (_, i) => shop?.shownAt(i) ?? null);
}

/** Spot `i` shown with `id` (or bare), and its object named for it. */
function stock(i: number, id: DecorId | null): void {
  shopDecor()?.show(i, id);
  const o = villageObject(`shopDecor${i}`);
  if (o && id) {
    o.name = DECOR[id].name;
    o.verb = o.name;
  }
}

/** The shop stocked for the day it shows now, each spot the hero bought from today bare: done as he comes in, and as
 *  the host's day is heard. */
export function stockShop(): void {
  const day = shopDay();
  const pieces = stockOf(day);
  const sold = soldOn(day);
  for (let i = 0; i < SHOP_SPOTS; i++) stock(i, sold.includes(i) ? null : pieces[i] ?? null);
  stockedDay = day;
}

/** The piece on spot `i` bought by the hero in play: the spot bare for him till the next day, kept in his profile. */
export function soldFrom(i: number): void {
  const day = shopDay();
  G.profile.odoSold = { day, spots: [...new Set([...soldOn(day), i])] };
  saveProfile(G.profile);
  stock(i, null);
}

/** For a harness (tools/lab): the clock the day is read by held at `now` (ms; null: the browser's again), the shop
 *  stocked again for it. */
export function holdShopClock(now: number | null): void {
  clock = now === null ? () => Date.now() : () => now;
  stockShop();
}

/** For a harness: the host's day as a guest heard it (null: none heard), the shop stocked again for it. */
export function heardHostDay(day: number | null): void {
  hostDay = day;
  stockShop();
}

// (each spot's object away while it's bare: not named, not near, not used)
for (let i = 0; i < SHOP_SPOTS; i++) {
  const o = villageObject(`shopDecor${i}`);
  if (o) o.away = () => shopDecor()?.shownAt(i) == null;
}

// (every frame the shop is shown, before it's drawn: a frame after a gap is his coming in, when a guest asks the host
// for its day; a day turned over while he's in stocks it afresh)
whileShopShown(() => {
  const now = G.time;
  if (now - lastShown > AWAY_FROM) {
    if (isGuest()) sendControl({ t: 'odoDay?' });
    else hostDay = null;
    stockShop();
  } else if (shopDay() !== stockedDay) stockShop();
  lastShown = now;
});

// (co-op: a guest asks the host's day as it comes in, and the host answers it alone)
onMessages(['odoDay?'], (_m, from) => {
  if (isHost()) sendPeer({ t: 'odoDay', day: dayOf(clock()) }, from);
});
onMessages(['odoDay'], (m) => {
  if (isGuest() && typeof m.day === 'number') heardHostDay(m.day);
});

/** the spot whose curio the hero asked Odo about at its stand, till his talk takes it up */
let asked: { spot: number; id: DecorId } | null = null;

/** Remember the piece too, in case the stock changes during the walk to the counter. */
export function askAbout(spot: number): void {
  const id = shopShows()[spot];
  asked = id ? { spot, id } : null;
}

/** The spot asked about, taken up by Odo's talk as it opens (none asked: null), and forgotten. */
export function takeAsked(): { spot: number; id: DecorId } | null {
  const piece = asked;
  asked = null;
  return piece && shopDecor()?.shownAt(piece.spot) === piece.id ? piece : null;
}

/** How many of the day's curios still stand on his spots for the hero in play. */
export const curiosLeft = (): number => shopShows().filter((id) => id !== null).length;
