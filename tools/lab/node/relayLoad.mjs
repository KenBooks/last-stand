// The relay's side of `lab coop --scenarios load` (coopLoad.mjs): the messages a room's games sent over the lab's
// link, played again at their own pace through the real co-op relay (server/relay, in a process of its own:
// relayLoad.child.mjs), one socket a game. Says the relay's CPU over the replay (a share of one core) and its memory,
// and what each socket got against what the relay's fan-out should give it: a message the relay drops (past its
// rate a socket, `RATE` in relay.mjs) is one a socket never got.
import { fork } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

// (the relay's own socket package, as its tests have it: `npm ci --prefix server/relay`)
const relayRequire = createRequire(new URL('../../../server/relay/package.json', import.meta.url));

/** the protocol's app id the game's rooms are kept under (src/net/transport.ts `APP`) */
const APP = 'last-stand-coop-1';
/** the page origin the sockets say they're from (one the relay lets in) */
const ORIGIN = 'http://localhost:5199';
/** how long the relay is given to start, and each socket to be let in (ms) */
const OPEN_MS = 10000;
/** how long after the last message the sockets are read (ms): the relay's sends on their way */
const DRAIN_MS = 500;
const CHILD = fileURLToPath(new URL('./relayLoad.child.mjs', import.meta.url));

/**
 * One message as a game sent it: `from` the sending game's place in the room, `at` when (ms from the phase's start),
 * `text` the frame the game's socket sends the relay (its `to`, if any, the ids it's for).
 */
/** @typedef {{ from: number, at: number, text: string }} Sent */

/** Waits for `child`'s next message that `test` holds of. */
function nextFrom(child, test) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('relayLoad: the relay never answered')), OPEN_MS);
    const heard = (message) => {
      if (!test(message)) return;
      clearTimeout(timer);
      child.off('message', heard);
      resolve(message);
    };
    child.on('message', heard);
  });
}

/** The relay's CPU time so far (µs) and its memory (bytes). */
async function relayCpu(child) {
  child.send('cpu');
  const { cpu, rss } = await nextFrom(child, (message) => message.cpu !== undefined);
  return { micros: cpu.user + cpu.system, rss };
}

/** A socket of the room's `place`th game, let in (its first `hi` heard); it counts what it gets. */
function openSocket(port, code, id, host, size) {
  const query = new URLSearchParams({ id });
  if (host) {
    query.set('host', '1');
    query.set('max', String(size));
  }
  const url = `ws://127.0.0.1:${port}/room/${APP}/${code}?${query}`;
  const { WebSocket } = relayRequire('ws');
  const socket = new WebSocket(url, { headers: { Origin: ORIGIN } });
  const got = { msgs: 0, bytes: 0 };
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`relayLoad: socket ${id} never let in`)), OPEN_MS);
    socket.on('error', reject);
    socket.on('message', (raw) => {
      const text = raw.toString();
      if (text.startsWith('{"t":"hi"')) {
        clearTimeout(timer);
        resolve({ socket, got });
        return;
      }
      if (!text.startsWith('{"ch"')) return;
      got.msgs++;
      got.bytes += raw.length;
    });
  });
}

/** Sends each of `sent` from its game's socket at its own time; resolves after the last. */
function replay(sockets, sent) {
  const start = performance.now();
  const ordered = [...sent].sort((a, b) => a.at - b.at);
  return new Promise((resolve) => {
    let next = 0;
    const tick = () => {
      const now = performance.now() - start;
      while (next < ordered.length && ordered[next].at <= now) {
        const message = ordered[next++];
        sockets[message.from].socket.send(message.text);
      }
      if (next < ordered.length) setTimeout(tick, 1);
      else resolve(performance.now() - start);
    };
    tick();
  });
}

/**
 * Plays `sent` (the messages of a room of `ids.length` games over `seconds`) through the relay. Returns its CPU as a
 * share of one core over the replay, its memory, and each socket's messages and bytes got.
 */
export async function relayReplay({ ids, sent, code = 'LOADROOM' }) {
  const child = fork(CHILD, [ORIGIN], { stdio: ['ignore', 'ignore', 'inherit', 'ipc'] });
  try {
    const { port } = await nextFrom(child, (message) => message.port !== undefined);
    const sockets = [];
    for (const [place, id] of ids.entries()) sockets.push(await openSocket(port, code, id, place === 0, ids.length));
    const before = await relayCpu(child);
    const took = await replay(sockets, sent);
    await new Promise((resolve) => setTimeout(resolve, DRAIN_MS));
    const after = await relayCpu(child);
    for (const { socket } of sockets) socket.close(1000);
    const cpuShare = (after.micros - before.micros) / 1000 / (took + DRAIN_MS);
    return { cpuShare, rss: after.rss, seconds: took / 1000, got: sockets.map(({ got }) => got) };
  } finally {
    child.send('stop');
    setTimeout(() => child.kill(), 2000).unref();
  }
}
