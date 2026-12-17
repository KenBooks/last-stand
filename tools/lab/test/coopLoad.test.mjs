// `lab coop --scenarios load`: the room's traffic as the relay fans it out (node/coopLoad.mjs `Traffic`).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Traffic } from '../node/coopLoad.mjs';

const IDS = ['host', 'two', 'three', 'four'];

/** A packet of the game's local link, as a page's outbox holds it. */
const packet = (from, ch, data, to) => ({ at: 0, data: { from, ch, data, ...(to ? { to } : {}) } });

test('a message to everyone is a copy to each other game, one to a game a copy to it alone', () => {
  const traffic = new Traffic(IDS, IDS.map(() => null));
  traffic.add(0, [packet('host', 'pl', { x: 1 })]);
  traffic.add(1, [packet('two', 'ctl', { t: 'rdy' }, 'host')]);
  assert.deepEqual(traffic.links.map((link) => link.up.msgs), [1, 1, 0, 0]);
  assert.deepEqual(traffic.links.map((link) => link.down.msgs), [1, 1, 1, 1]);
  assert.equal(traffic.kinds.get('pl').msgs, 3);
  assert.equal(traffic.kinds.get('ctl:rdy').msgs, 1);
});

test('a message to a list is one upload, a copy to each game it names once', () => {
  const traffic = new Traffic(IDS, IDS.map(() => null));
  traffic.add(0, [packet('host', 'w', { n: 1 }, ['two', 'four', 'two', 'host', 'nobody'])]);
  assert.deepEqual(traffic.links.map((link) => link.up.msgs), [1, 0, 0, 0]);
  assert.deepEqual(traffic.links.map((link) => link.down.msgs), [0, 1, 0, 1]);
});

test('the link\'s own words (here, ack, bye) are no message of the relay\'s', () => {
  const traffic = new Traffic(IDS, IDS.map(() => null));
  traffic.add(0, [{ at: 0, data: { from: 'host', sys: 'here' } }]);
  assert.equal(traffic.links[0].up.msgs, 0);
  assert.equal(traffic.replay.length, 0);
});

test('a fight\'s report counts astray only where it reaches a game of another group', () => {
  const traffic = new Traffic(IDS, [0, 0, 1, 1]);
  const report = { expedition: 'k', packet: { t: 1 } };
  traffic.add(0, [packet('host', 'w', report, 'two')]);
  assert.equal(traffic.astray.msgs, 0);
  traffic.add(0, [packet('host', 'w', report)]);
  assert.equal(traffic.astray.msgs, 2);
  assert.equal(traffic.kinds.get('w (group)').msgs, 4);
});

test('a second\'s sends are counted apart, from the phase\'s first message', () => {
  const traffic = new Traffic(IDS, IDS.map(() => null));
  const at = (ms) => ({ ...packet('host', 'pl', {}), at: ms });
  traffic.add(0, [at(5000), at(5400), at(6100)]);
  assert.deepEqual(traffic.links[0].busiest().msgs, 2);
  assert.deepEqual(traffic.replay.map((sent) => sent.at), [0, 400, 1100]);
});
