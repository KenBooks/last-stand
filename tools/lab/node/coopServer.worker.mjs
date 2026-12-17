// The fight's server as `lab coop --scenarios server` holds it (node/coopServer.mjs): the server's build of the fight
// (server/fight) in a worker of its own, its peer of the room (`src/headless/fightPeer.ts`) on the pages' local link
// as the lab carries it (page/coop.ts's `Sent` and `Arriving`, each a `localLink` packet), stepped on the lab's clock
// a turn at a time with the pages.
import { parentPort, workerData } from 'node:worker_threads';
import { pathToFileURL } from 'node:url';

const { bundle, self, channel, start, stepHz } = workerData;

/** the lab's clock here (ms since the co-op began, the host's): the fight's stamps are read off it */
let now = start;
performance.now = () => now;

const fight = await import(pathToFileURL(bundle).href);
/** the peers met on the link (each page's `localLink` id) */
const peers = new Set();
/** what the server sent this turn (page/coop.ts `Sent`) */
let outbox = [];
/** what is on its way to it, in the order it arrives (page/coop.ts `Arriving`) */
const inbox = [];
/** the seconds of fight not yet stepped */
let owed = 0;

/** A packet of the pages' local link (`localLink` in src/net/transport.ts), sent now. */
const post = (packet) => outbox.push({ at: now, name: channel, data: { from: self, ...packet } });

const peer = fight.openPeer({
  self,
  send: (ch, data, to) => post({ ch, data: structuredClone(data), ...(to ? { to } : {}) }),
});

/** A packet come to the server: a peer met or gone, or a message. */
function receive(packet) {
  if (typeof packet.to === 'string' ? packet.to !== self : packet.to && !packet.to.includes(self)) return;
  if (packet.sys === 'bye') {
    if (peers.delete(packet.from)) peer.left(packet.from);
    return;
  }
  if (packet.sys) {
    if (!peers.has(packet.from)) {
      peers.add(packet.from);
      peer.joined(packet.from);
    }
    if (packet.sys === 'here') post({ sys: 'ack', to: packet.from, fs: 1 });
    return;
  }
  if (peers.has(packet.from) && packet.ch) peer.hear(packet.ch, packet.data, packet.from);
}

/** `frames` frames of `frameMs`: what has arrived by each handed over, the fight stepped at `stepHz`. */
function frames({ arriving, frames: count, frameMs }) {
  inbox.push(...arriving);
  for (let frame = 0; frame < count; frame++) {
    while (inbox.length && inbox[0].due <= now + frameMs) receive(inbox.shift().data);
    now += frameMs;
    owed += frameMs / 1000;
    while (owed >= 1 / stepHz) {
      owed -= 1 / stepHz;
      peer.step(1 / stepHz);
    }
  }
  const sent = outbox;
  outbox = [];
  return { sent, state: peer.state() };
}

// (met by the room's games as a page is: its `here` on the link)
post({ sys: 'here', fs: 1 });

parentPort.on('message', async (message) => {
  if (message.type === 'frames') {
    // (a boss's code loads as the fight steps on: its import given its turn before the reply)
    const result = frames(message);
    while (fight.bossesLoading()) await new Promise((resolve) => setImmediate(resolve));
    parentPort.postMessage(result);
  } else if (message.type === 'clearWave') {
    peer.clearWave();
    parentPort.postMessage(null);
  }
});
