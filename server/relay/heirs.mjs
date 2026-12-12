// Who a room passes to as its host leaves (relay.mjs's `leave`; the game's side src/net/hostHandover.ts). A host's game
// runs the room's fight unless our fight server does, so the heir is a player whose machine runs it well, and of those
// the one nearest everyone: every message goes through the relay, so the way between the host and any guest is the
// host's own way to the relay and the guest's, and the host with the least round trip is nearest to all of them.
//   1. only players whose socket is open, while any is;
//   2. where the room's fight is a player's game's: only those whose machine is within FIT_OF_BEST of the fastest
//      reported (each game's own measure, `{ t: 'power', ms }`: a phone judged by it as a computer is, never assumed
//      too slow), while any reported;
//   3. the least round trip to the relay (the relay's own pings timed), within TRIP_SLACK of it counted as alike;
//   4. the one in the room longest.

/** a machine as fast as this share of the fastest's time, or faster, runs a fight well enough to host it */
export const FIT_OF_BEST = 1.5;
/** round trips this close to the least (ms) are as near as it: a few ms is the network's noise, not a place */
export const TRIP_SLACK = 15;
/** the most a game's measure may say (ms): past it, as none */
const MOST_MS = 10000;

/** A game's `{ t: 'power', ms }` read: its measure's time (ms), or null where it says nothing usable. */
export function powerOf(m) {
  const ms = Number(m?.ms);
  return Number.isFinite(ms) && ms > 0 && ms <= MOST_MS ? ms : null;
}

/** The players fit to run the room's fight: within `FIT_OF_BEST` of the fastest measured, or all where none is. */
function fitToFight(players) {
  const measured = players.filter((player) => player.power !== null);
  if (!measured.length) return players;
  const best = Math.min(...measured.map((player) => player.power));
  return measured.filter((player) => player.power <= best * FIT_OF_BEST);
}

/** The round trip a player is judged by (ms): none timed yet ranks last. */
const tripOf = (player) => player.rtt ?? Infinity;

/**
 * The heir among `players` (in the order they came into the room: `{ id, open, power, rtt }`, power the game's measure
 * in ms or null, rtt the relay's round trip in ms or null), `serverFights` where our fight server runs the room's
 * fights, so no player's machine does. '' where there's nobody.
 */
export function heirAmong(players, { serverFights = false, byJoin = false } = {}) {
  if (!players.length) return '';
  const open = players.filter((player) => player.open);
  const reachable = open.length ? open : players;
  if (byJoin) return reachable[0].id;
  const fit = serverFights ? reachable : fitToFight(reachable);
  // (of those as near as the nearest, the one in the room longest)
  const least = Math.min(...fit.map(tripOf));
  return fit.find((player) => tripOf(player) <= least + TRIP_SLACK).id;
}
