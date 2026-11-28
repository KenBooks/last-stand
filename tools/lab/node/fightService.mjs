// `lab fightservice`: the dedicated server end to end (the dedicated server's step 2), two games against a co-op relay
// and the fight service of the lab's own (server/relay with its fight token, server/fight/service.mjs on the server's
// build), every step of Play together the page's own clicks. The command's page hosts and a partner's page joins:
//   admitted: a private room for two opened with Dedicated server ticked; the service's yes said in the room's view and
//     its server in the room; a player's own socket saying it's the server, passed over; the guest let into the room
//     for two with the server in it (the server is no player); a run started, its fight the server's on both games
//     (the host's game its guest, every foe a copy), then both gone and the room's worker ended by itself;
//   refused: the service started again with its memory full by its headroom: the host told why, its game running the
//     fights, a run's fight its own.
// `--canary` starts the relay counting the server among a room's players and the service taking every room whatever
// its headroom: the guest turned away from the room for two, and the busy room given a server, must both be caught.
import { buildFight } from './fightRooms.mjs';
import { labError } from './errors.mjs';

/** the token the lab's relay and service share (the deploy's is Dokci's configuration) */
const TOKEN = 'the-labs-fight-token';
/** how long a step is given to come about (ms of the browser's own time: the relay's and the service's answers) */
const STEP_MS = 30000;
const READ_MS = 150;
const FRAMES_A_READ = 2;
/** how long the service keeps a room with no player in it here (s): the deploy's is 30 */
const EMPTY_S = 2;
const TAGS = { host: 'Brannoch', guest: 'Ysolde' };
const ROOM = { kind: 'private', name: 'Fought on the server', password: '', max: 2 };
/** the id of the player's socket that says it's the server */
const FORGER = 'forger01';
/** how long the forger's word is given to reach the host (ms) */
const SETTLE_MS = 1500;

/** Calls `fn` of a page module (`page/<module>.ts`) in `page` with `args`; a failure names the call. */
async function callIn(page, module, fn, args = {}) {
  try {
    return await page.evaluate(async ([module, fn, args]) => {
      const loaded = await import(`/tools/lab/page/${module}.ts`);
      return loaded[fn](window.__lab, args);
    }, [module, fn, args]);
  } catch (error) {
    throw labError(`fightservice: ${fn}: ${error.message}`);
  }
}

/** One of the two games: its page, its name in the lines. */
class Game {
  constructor(page, name) {
    this.page = page;
    this.name = name;
  }

  call(fn, args) {
    return callIn(this.page, 'fightService', fn, args);
  }

  rooms(fn, args) {
    return callIn(this.page, 'rooms', fn, args);
  }

  state() {
    return this.call('fightServiceState');
  }
}

/** The findings: lines, problems, and the canary's faults seen. */
class Findings {
  constructor(canary) {
    this.canary = canary;
    this.lines = [];
    this.problems = [];
    this.faultsSeen = new Set();
  }

  say(line) {
    this.lines.push(line);
  }

  /** `problem` noted unless `fine`; with a canary, a problem of one of its faults is the fault seen. */
  expect(fine, problem, fault = null) {
    if (fine) return;
    if (this.canary && fault) this.faultsSeen.add(fault);
    else this.problems.push(`fightservice: ${problem}`);
  }
}

/** Both games read, frames run between reads, until `done(host, guest)`, at most `STEP_MS`: the last states and
 *  whether it came. */
async function until(games, done) {
  const start = Date.now();
  for (;;) {
    const states = await Promise.all(games.map((game) => game.state()));
    if (done(...states)) return { states, met: true };
    if (Date.now() - start > STEP_MS) return { states, met: false };
    await new Promise((resolve) => setTimeout(resolve, READ_MS));
    await Promise.all(games.map((game) => game.rooms('roomsStep', { frames: FRAMES_A_READ })));
  }
}

/** Both games stepped for `ms` of the browser's time, as `until` steps them. */
async function settle(games, ms) {
  const start = Date.now();
  while (Date.now() - start < ms) {
    await new Promise((resolve) => setTimeout(resolve, READ_MS));
    await Promise.all(games.map((game) => game.rooms('roomsStep', { frames: FRAMES_A_READ })));
  }
}

/** Waits for `done()` of the service (Node's own), at most `STEP_MS`. */
async function untilService(done) {
  const start = Date.now();
  while (!done() && Date.now() - start < STEP_MS) await new Promise((resolve) => setTimeout(resolve, READ_MS));
  return done();
}

/** Both games out of their room. */
async function bothLeave(games) {
  for (const game of games) await game.call('fightServiceLeave');
  await until(games, (host, guest) => host.session === 'off' && guest.session === 'off');
}

/** The service taking the room: its yes, its server in the room, a forger passed over, the guest let in, a run's
 *  fight the server's on both games, and its worker ended once both are gone. */
async function admitted(games, found, relay, service) {
  const [host, guest] = games;
  await host.call('fightServiceCreate', { tag: TAGS.host, ...ROOM, server: true });
  const asked = await until(games, (h) => h.session === 'hosting' && h.server !== '' && h.answer === 'yes');
  const [opened] = asked.states;
  found.say(`a room for two with Dedicated server ticked: the service ${opened.answer === 'yes' ? 'took it' : `said "${opened.answer}"`}, `
    + `its server ${opened.server ? 'in the room' : 'never came'}; the room's view: "${opened.kindLine}"`);
  if (!asked.met) throw labError(`fightservice: the service never took the room (${opened.answer || 'no answer'})`);
  found.expect(opened.kindLine.includes('Fights run on our server'), `the room's view says "${opened.kindLine}"`);
  await host.call('fightServiceForge', { server: relay.ws, code: opened.code, id: FORGER, on: true });
  await settle(games, SETTLE_MS);
  const forged = await host.state();
  found.say(`a player's socket saying it's the server: the host's game holds ${forged.server === FORGER ? 'it' : 'the real one'}`);
  found.expect(forged.server !== FORGER, 'the host took a player\'s socket for the fight server');
  await host.call('fightServiceForge', { on: false });
  await guest.rooms('roomsJoinCode', { tag: TAGS.guest, code: opened.code });
  const joined = await until(games, (h, g) => (g.session === 'joined' && h.partners === 1) || g.session === 'failed');
  const [, guestIn] = joined.states;
  found.say(`the guest into the room for two with the server in it: ${guestIn.session}`);
  found.expect(guestIn.session === 'joined', 'the guest was turned away from a room for two holding its server', 'counted');
  if (guestIn.session !== 'joined') {
    await bothLeave(games);
    return;
  }
  await host.call('fightServiceStart');
  const fought = await until(games, (h, g) => h.mode === 'run' && g.mode === 'run' && h.foes > 0 && g.foes > 0);
  const [hostRun, guestRun] = fought.states;
  const shows = (state, name) => `${name} a ${state.role} of the server's fight (${state.onServer ? 'on' : 'off'} it), `
    + `${state.foes} foes, ${state.copies} of them copies`;
  found.say(`a run started: ${shows(hostRun, 'the host')}; ${shows(guestRun, 'the guest')}`);
  found.expect(fought.met, 'the run\'s foes never came on both games');
  for (const [state, name] of [[hostRun, 'host'], [guestRun, 'guest']]) {
    found.expect(state.onServer && state.role === 'guest', `the ${name}'s game isn't the server fight's guest (${state.role})`);
    found.expect(state.copies === state.foes, `the ${name}'s game has ${state.foes - state.copies} foes of its own`);
  }
  await bothLeave(games);
  const ended = await untilService(() => service.state().rooms === 0);
  found.say(`both gone: the service's room ${ended ? 'ended by itself' : 'still held'}`);
  found.expect(ended, 'the service held its room after everyone had gone');
}

/** The service's memory full by its headroom: the host told why, its game running the fights. */
async function refused(games, found) {
  const [host] = games;
  await host.call('fightServiceCreate', { tag: TAGS.host, ...ROOM, server: true });
  const told = await until(games, (h) => h.session === 'hosting' && h.answer !== '' && h.answer !== 'asking');
  const [opened] = told.states;
  found.say(`the service busy: its answer "${opened.answer}"; the room's view: "${opened.kindLine}"`);
  found.expect(opened.answer.startsWith('busy'), `the busy service took the room ("${opened.answer}")`, 'admitAll');
  if (!opened.answer.startsWith('busy')) {
    await bothLeave(games);
    return;
  }
  found.expect(opened.kindLine.includes('Your game runs the fights'), `the room's view says "${opened.kindLine}"`);
  await host.call('fightServiceStart');
  const fought = await until(games, (h) => h.mode === 'run' && h.foes > 0);
  const [run] = fought.states;
  found.say(`a run started: the host's game the fight's ${run.role}, ${run.foes} foes, ${run.copies} of them copies`);
  found.expect(run.role === 'host' && !run.onServer, `the refused room's fight isn't the host's own (${run.role})`);
  await bothLeave(games);
}

/** Runs `lab fightservice` on `side`: its page the host, a partner's page the guest. Returns the report. */
export async function runFightService(side, { canary = false } = {}) {
  const { startRelay } = await import('../../../server/relay/relay.mjs');
  const { startService } = await import('../../../server/fight/service.mjs');
  const found = new Findings(canary);
  const built = await buildFight(false);
  found.say(`the server's fight built in ${built.toFixed(1)} s`);
  const origin = new URL(side.url).origin;
  const quiet = () => {};
  const faults = canary ? { counted: true } : {};
  const server = await startRelay({ port: 0, origins: origin, log: quiet, fightToken: TOKEN, faults });
  const ws = `ws://127.0.0.1:${server.address().port}`;
  const relay = { ws };
  const serviceFaults = canary ? { admitAll: true } : {};
  let service = await startService({ relay: ws, token: TOKEN, log: quiet, emptyS: EMPTY_S, faults: serviceFaults });
  const partner = await side.openPartner(side.heroClass);
  const games = [new Game(side.page, 'host'), new Game(partner, 'guest')];
  try {
    for (const game of games) {
      await game.rooms('roomsUse', { server: ws });
      await game.rooms('roomsOpen');
    }
    await admitted(games, found, relay, service);
    await service.close();
    // (the same machine, its memory all but used: its headroom refuses every room)
    service = await startService({ relay: ws, token: TOKEN, log: quiet, memoryMb: 1, faults: serviceFaults });
    await refused(games, found);
    if (canary) {
      for (const fault of ['counted', 'admitAll']) {
        const seen = found.faultsSeen.has(fault);
        found.say(`canary: ${fault} ${seen ? 'caught' : 'went unseen'}`);
        if (!seen) found.problems.push(`fightservice: the canary's ${fault} went unseen`);
      }
    }
    return { text: found.lines.join('\n'), problems: found.problems };
  } finally {
    await side.closePartner();
    await service.close();
    await new Promise((resolve) => server.close(resolve));
  }
}
