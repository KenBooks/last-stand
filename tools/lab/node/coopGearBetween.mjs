// `lab coop --scenarios gear-between`: gear exchanged between a run's waves (page/coopGearBetween.ts; from the owner:
// "exchange gear too", "should be possible to trade between waves too"). The pair's wave is cleared to the choice
// after it, and there:
// - a trade: the host stands by the guest, presses E and Inspect's Trade; the guest takes it up, each offers an item
//   of what it carried in, both accept, and the two items must have changed hands on both games;
// - the floor: the host throws an item of the guest's class before him, and the guest clicks its name from above: off
//   both floors and into the guest's inventory;
// - lost at the next wave: the host throws another and leaves it, a trade is asked again and left open, both press
//   C: as the countdown comes the floor is empty and the trade off on both games, nothing moved.
// `--canary` clicks beside the dropped item's name, which must read as not picked.
import { leaveForLobby, pressTogether, STEP_FRAMES, toTheChoice } from './coopChoiceKit.mjs';
import { waitFor } from './coopEnd.mjs';

/** the frames for a throw to land and reach the other game, and a pick to be ruled by the host and told back */
const TOLD_FRAMES = 150;
/** the items each inventory is stocked with: named for the check, and besides them a few others */
const STOCK = { host: 2, guest: 2 };
const FILLER = 4;

/** Every game's word on the exchange (page/coopGearBetween.ts `coopGearSeen`), the host's first. */
const seenAll = (pair, call) => Promise.all(pair.pages.map((page) => call(page, 'coopGearSeen')));

/** Steps the pair a turn at a time until `done(host, guest)` holds of their trades, at most `STEP_FRAMES`. */
async function untilTrades(pair, done) {
  for (let frames = 0; frames < STEP_FRAMES; frames += pair.turnFrames) {
    const [host, guest] = await pair.turn(pair.turnFrames);
    if (done(host.trade, guest.trade)) return [host.trade, guest.trade];
  }
  return null;
}

/** The host asks by E and Inspect's Trade, the guest takes it up. Returns a problem, or null. */
async function askByInspect(pair, call, lines, what) {
  const [host, guest] = pair.pages;
  await call(host, 'coopStandByPartner');
  await pair.run(pair.turnFrames);
  const asked = await call(host, 'coopInspectTrade');
  lines.push(`${what}: E at the guest, Inspect ${asked.opened ? 'open' : 'not open'}, Trade `
    + `${asked.asked ? 'pressed' : `not pressable ("${asked.said}")`}`);
  if (!asked.opened) return `${what}: E at the partner between waves opened no Inspect`;
  if (!asked.asked) return `${what}: Inspect's Trade between waves couldn't be pressed ("${asked.said}")`;
  const heard = await untilTrades(pair, (_, guestTrade) => guestTrade.phase === 'asked');
  if (!heard) return `${what}: the guest was never asked to trade`;
  await call(guest, 'coopTradeAnswer', { yes: true });
  const open = await untilTrades(pair, (hostTrade, guestTrade) => hostTrade.window && guestTrade.window);
  return open ? null : `${what}: the trade window never opened on both games`;
}

/** A trade between waves: an item each way. Returns the problems, its lines added to `lines`. */
async function tradeBetween(pair, call, lines, stock) {
  const [host, guest] = pair.pages;
  const asked = await askByInspect(pair, call, lines, 'trade');
  if (asked) return [asked];
  await call(host, 'coopTradeOffer', { names: [stock.host[0]] });
  await call(guest, 'coopTradeOffer', { names: [stock.guest[0]] });
  const offered = await untilTrades(pair, (h, g) => h.theirs.length === 1 && g.theirs.length === 1);
  if (!offered) return ['trade: the two offers never showed across'];
  await call(host, 'coopTradeAccept');
  await call(guest, 'coopTradeAccept');
  const done = await untilTrades(pair, (h, g) => !h.window && !g.window && h.done && g.done);
  const [hostSeen, guestSeen] = await seenAll(pair, call);
  const moved = hostSeen.inventory.includes(stock.guest[0]) && !hostSeen.inventory.includes(stock.host[0])
    && guestSeen.inventory.includes(stock.host[0]) && !guestSeen.inventory.includes(stock.guest[0]);
  lines.push(`  both accept: ${done ? 'done on both' : 'never done'}; ${stock.host[0]} and ${stock.guest[0]} `
    + `${moved ? 'changed hands' : 'did not change hands'}`);
  const problems = [];
  if (!done) problems.push('trade: a trade between waves both accepted never ended as done on both games');
  if (!moved) problems.push('trade: the items of a trade between waves did not change hands');
  return problems;
}

/** An item thrown by the host before the guest, picked by his click from above. Returns the problems. */
async function pickedOffFloor(pair, call, lines, canary) {
  const [host, guest] = pair.pages;
  await call(host, 'coopThrowBeforePartner');
  await pair.run(TOLD_FRAMES);
  const before = await seenAll(pair, call);
  const named = await call(guest, 'coopPickFromAbove', { canary });
  await pair.resync();
  await pair.run(TOLD_FRAMES);
  const after = await seenAll(pair, call);
  const taken = after.every((seen, index) => seen.drops.length === before[index].drops.length - 1);
  const got = after[1].carried - before[1].carried;
  const picked = named && taken && got === 1;
  lines.push(`floor: the host's throw ${named ? 'named on the guest\'s screen' : 'never named there'}; clicked`
    + `${canary ? ' beside it' : ''}: ${taken ? 'off both floors' : 'still lying'}, ${got} into the guest's inventory`);
  if (canary) {
    lines.push(`canary: a click beside the name ${picked ? 'went unseen' : 'caught'}`);
    return picked ? ['floor: the canary\'s click beside the name picked the item'] : [];
  }
  return picked ? [] : ['floor: the guest couldn\'t pick the host\'s throw off the floor between waves'];
}

/** A throw left lying and a trade left open, then C on both: gone and off as the countdown comes. */
async function lostAtNextWave(pair, call, lines) {
  const [host] = pair.pages;
  await call(host, 'coopThrowBeforePartner');
  await pair.run(TOLD_FRAMES);
  const lying = (await seenAll(pair, call)).map((seen) => seen.drops.length);
  const problems = [];
  const asked = await askByInspect(pair, call, lines, 'a second trade, left open');
  if (asked) problems.push(asked);
  await pressTogether(pair, call, [0, 1], 'c');
  const next = await waitFor(pair, (all) => all.every((state) => state.phase === 'countdown'), STEP_FRAMES);
  if (!next.met) return [...problems, 'both pressed C, and the next wave\'s countdown never came on both'];
  await pair.run(pair.turnFrames);
  const after = await seenAll(pair, call);
  const states = await pair.run(1);
  const left = after.map((seen) => seen.drops.length);
  const trading = states.filter((state) => state.trade.window || state.trade.phase).length;
  lines.push(`C on both: drops lying ${lying.join(' and ')} before, ${left.join(' and ')} at the countdown; `
    + `games still trading ${trading}`);
  if (left.some((count) => count > 0)) problems.push('a throw between waves still lay on a floor into the next wave');
  if (trading) problems.push('a trade between waves stayed open into the next wave');
  return problems;
}

/**
 * Plays it on `pair` (its run started). Returns the problems, its lines added to `lines`; leaves every game in the
 * lobby.
 */
export async function gearBetweenTogether(pair, call, lines, { canary }) {
  const [host, guest] = pair.pages;
  const stock = {
    host: await call(host, 'coopTradeStock', { tag: 'Host', count: STOCK.host, filler: FILLER }),
    guest: await call(guest, 'coopTradeStock', { tag: 'Guest', count: STOCK.guest, filler: FILLER }),
  };
  const choice = await toTheChoice(pair, call, 'gear-between');
  if (choice) return [choice];
  const problems = [];
  if (!canary) problems.push(...await tradeBetween(pair, call, lines, stock));
  problems.push(...await pickedOffFloor(pair, call, lines, canary));
  if (!canary) problems.push(...await lostAtNextWave(pair, call, lines));
  try {
    await leaveForLobby(pair, call);
  } catch (error) {
    // (a window left up over the run holds its pause, Leave the run unheard: said with what the scenario found)
    problems.push(`the games couldn't leave the run for the lobby: ${error.message}`);
  }
  return problems;
}
