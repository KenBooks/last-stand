// Trusted addresses (trusted.mjs; server/traces/AGENTS.md's Trusted addresses): the owner adds an address in the
// dashboard and its traces and bug reports pass the address's own daily limits from its next send; removed, it's held
// to them again. Dokci's LS_TRACES_TRUSTED still counts and is listed; the list says the address asking; only the
// owner (their token, or their session with the dashboard's header) changes it; and it's kept across a start. Each
// trusted address shows when it last sent and how many traces and bug reports over 24 h, 7 d and 30 d: an untrusted
// address's sends are never counted, and a send is kept 30 days.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { createHmac } from 'node:crypto';
import { mkdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { encodeTrace } from '../../../src/perf/traceFormat.ts';
import { KINDS } from '../reports.mjs';
import { addressFrom, trustedService } from '../trusted.mjs';
import { openStore } from '../store.mjs';

const ROOT = resolve(import.meta.dirname, '../../..');
const DATA = join(ROOT, '.tmp', `trusted-test-${process.pid}`);
const ORIGIN = 'https://last-stand.cc';
const OWNER = 'owner-token-0123456789';
/** Dokci's setting's address (TRUSTED_ADDRESSES) */
const SETTING = '10.7.0.1';
/** a day's traces from one address, and every address's: small, so each is reached in a few sends */
const LIMITS = { PER_DAY: '2', PER_DAY_ALL: '2', PER_DAY_ALL_PREVIEW: '2', REPORT_PER_HOUR: '1', REPORT_PER_DAY: '1',
  REPORT_PER_DAY_ALL: '100' };
let server, base;

async function startWith(overrides = {}) {
  if (server) await new Promise((done) => server.close(done));
  const { start } = await import('../traces.mjs');
  server = await start(0, { DATA, TRACES_TOKEN: OWNER, ORIGINS: ORIGIN, TRUSTED_ADDRESSES: SETTING, ...LIMITS,
    ...overrides });
  base = `http://127.0.0.1:${server.address().port}`;
}

before(async () => {
  mkdirSync(DATA, { recursive: true });
  await startWith();
});

after(async () => {
  // (closed before the folder goes: an open database can't be deleted on Windows)
  await new Promise((done) => server ? server.close(done) : done());
  rmSync(DATA, { recursive: true, force: true });
});

const trace = () => gzipSync(encodeTrace({
  at: new Date().toISOString(), build: { bundle: 'index-x.js', commit: 'abc1234', pr: null }, page: '/',
  reason: { scene: 'lobby', why: 'low' }, device: { gpu: 'test GPU', ua: 'test' }, settings: { quality: 'low' },
  game: {}, columns: [{ name: 'interval', kind: 'ms' }], longFrames: [], marks: [],
}, 3, { interval: [16, 17, 18] }));
/** a header as Traefik adds it: the sender's address is its last hop */
const from = (address) => ({ origin: ORIGIN, 'x-forwarded-for': `1.2.3.4, ${address}` });
const sendTrace = (address) => fetch(`${base}/traces`, { method: 'POST', body: trace(), headers: from(address) });
const report = { kind: [...KINDS][0], text: 'the hero fell through the floor', expected: '', facts: [], picture: null };
const sendReport = (address) =>
  fetch(`${base}/traces/reports`, { method: 'POST', body: JSON.stringify(report), headers: from(address) });
const owner = (method, path, headers = {}) =>
  fetch(`${base}${path}`, { method, headers: { authorization: `Bearer ${OWNER}`, ...headers } });
/** The statuses of `count` sends of `send` from `address`. */
async function statuses(send, address, count) {
  const out = [];
  for (let i = 0; i < count; i++) out.push((await send(address)).status);
  return out;
}

test('reads an address as the service compares them: trimmed and lower-cased, IPv4 or IPv6, else none', () => {
  assert.equal(addressFrom(' 203.0.113.7 '), '203.0.113.7');
  assert.equal(addressFrom('2001:DB8::1'), '2001:db8::1');
  for (const bad of ['', 'localhost', '203.0.113', '203.0.113.7/24', '1.2.3.4, 5.6.7.8']) assert.equal(addressFrom(bad), null);
});

test('an address added passes its own daily limits from its next send; removed, it is held to them again', async () => {
  const address = '203.0.113.7';
  assert.deepEqual(await statuses(sendTrace, address, 3), [201, 201, 429]);
  assert.equal((await owner('PUT', `/traces/trusted/${address}?note=home`)).status, 201);
  // (every address's total is reached too here, as a trusted one's sends pass it: PER_DAY_ALL is per address)
  assert.deepEqual(await statuses(sendTrace, address, 3), [201, 201, 201]);
  assert.deepEqual(await statuses(sendReport, address, 3), [201, 201, 201]);
  assert.equal((await owner('DELETE', `/traces/trusted/${address}`)).status, 204);
  assert.equal((await sendTrace(address)).status, 429);
  // (a trusted send counts against nothing: its reports start counting now, one an hour)
  assert.deepEqual(await statuses(sendReport, address, 2), [201, 429]);
  assert.equal((await owner('DELETE', `/traces/trusted/${address}`)).status, 404);
});

test("lists the dashboard's addresses with their notes, the setting's, and the address asking", async () => {
  assert.equal((await owner('PUT', '/traces/trusted/198.51.100.4?note=Ken%27s%20office')).status, 201);
  assert.equal((await owner('PUT', '/traces/trusted/2001:DB8::1')).status, 201);
  const list = await (await owner('GET', '/traces/trusted', { 'x-forwarded-for': '192.0.2.9' })).json();
  assert.deepEqual(list.addresses.map((a) => [a.address, a.note]), [['198.51.100.4', "Ken's office"], ['2001:db8::1', '']]);
  assert.ok(list.addresses.every((a) => a.added));
  assert.deepEqual(list.fromSetting.map((a) => a.address), [SETTING]);
  assert.equal(list.yours, '192.0.2.9');
  // (the setting's address is trusted, and can't be removed here: it's Dokci's)
  assert.deepEqual(await statuses(sendTrace, SETTING, 3), [201, 201, 201]);
  assert.equal((await owner('DELETE', `/traces/trusted/${SETTING}`)).status, 404);
});

test('keeps the addresses across a start, and with no setting nothing else changes', async () => {
  await startWith({ TRUSTED_ADDRESSES: '' });
  const list = await (await owner('GET', '/traces/trusted')).json();
  assert.ok(list.addresses.some((a) => a.address === '198.51.100.4'));
  assert.deepEqual(list.fromSetting, []);
  assert.deepEqual(await statuses(sendTrace, '198.51.100.4', 3), [201, 201, 201]);
  assert.deepEqual(await statuses(sendTrace, '192.0.2.200', 3), [201, 201, 429]);
  await startWith();
});

/** A session's cookie, signed by `key` as the service signs one. */
function session(key) {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  return `ls_traces=${exp}.${createHmac('sha256', key).update(`ls-traces-session/v1\n${exp}`, 'utf8').digest('base64url')}`;
}

test("only the owner changes it: their token, or their session with the dashboard's header", async () => {
  const cookie = session(OWNER);
  const page = (method, path) => fetch(`${base}${path}`, { method, headers: { cookie, 'x-traces-dashboard': '1' } });
  assert.equal((await page('PUT', '/traces/trusted/192.0.2.50')).status, 201);
  assert.equal((await page('DELETE', '/traces/trusted/192.0.2.50')).status, 204);
  // (a cookie alone, as another site's page could send it, changes nothing; nor does a reader's token)
  assert.equal((await fetch(`${base}/traces/trusted/192.0.2.51`, { method: 'PUT', headers: { cookie } })).status, 401);
  const made = await owner('PUT', '/traces/readers/ken');
  const { token } = await made.json();
  const byReader = await fetch(`${base}/traces/trusted/192.0.2.51`, { method: 'PUT',
    headers: { authorization: `Bearer ${token}` } });
  assert.equal(byReader.status, 401);
  assert.equal((await fetch(`${base}/traces/trusted`)).status, 401);
  assert.equal((await owner('PUT', '/traces/trusted/not-an-address')).status, 400);
  assert.equal((await owner('PUT', '/traces/trusted/10.0.0.0%2F8')).status, 400);
});

test('shows when a trusted address last sent and how many traces and reports; an untrusted one is never counted', async () => {
  const address = '192.0.2.77';
  // (sent before it was trusted: counted nowhere)
  assert.equal((await sendTrace(address)).status, 201);
  assert.equal((await owner('PUT', `/traces/trusted/${address}`)).status, 201);
  let entry = (await (await owner('GET', '/traces/trusted')).json()).addresses.find((a) => a.address === address);
  assert.equal(entry.lastSeen, null);
  assert.deepEqual(entry.sends, { trace: [0, 0, 0], report: [0, 0, 0] });
  await statuses(sendTrace, address, 3);
  await statuses(sendReport, address, 2);
  entry = (await (await owner('GET', '/traces/trusted')).json()).addresses.find((a) => a.address === address);
  assert.ok(entry.lastSeen, 'its last send was kept');
  assert.deepEqual(entry.sends, { trace: [3, 3, 3], report: [2, 2, 2] });
  // (Dokci's address too)
  await sendTrace(SETTING);
  const setting = (await (await owner('GET', '/traces/trusted')).json()).fromSetting[0];
  assert.ok(setting.lastSeen);
  assert.ok(setting.sends.trace[0] >= 1);
  // (removed, its counts go with it: added again, it starts from none)
  assert.equal((await owner('DELETE', `/traces/trusted/${address}`)).status, 204);
  assert.equal((await owner('PUT', `/traces/trusted/${address}`)).status, 201);
  entry = (await (await owner('GET', '/traces/trusted')).json()).addresses.find((a) => a.address === address);
  assert.deepEqual(entry.sends, { trace: [0, 0, 0], report: [0, 0, 0] });
});

test('counts each send in its spans, 24 h, 7 d and 30 d, and drops it past 30 days', () => {
  const folder = join(DATA, 'spans');
  mkdirSync(folder, { recursive: true });
  const db = openStore(folder);
  try {
    const trusted = trustedService({ log: () => {}, db, fromSetting: new Set(['10.1.1.1']), addressOf: () => '?' });
    const now = Date.now();
    const DAY = 86_400_000;
    for (const ago of [1, 2 * DAY, 10 * DAY, 31 * DAY]) trusted.sent('10.1.1.1', 'trace', now - ago);
    trusted.sent('10.2.2.2', 'trace', now);
    const sends = () => trusted.list().length === 0 && db.prepare('SELECT address, COUNT(*) AS n FROM trusted_sends GROUP BY address')
      .all().map((row) => [row.address, Number(row.n)]);
    assert.deepEqual(sends(), [['10.1.1.1', 4]], 'an untrusted address was counted');
    // (a send a moment ago, 2 days, 10 days and 31 days ago: 1 in the day, 2 in the week, 3 in the month)
    assert.deepEqual(trusted.counts('10.1.1.1', now), { trace: [1, 2, 3], report: [0, 0, 0] });
    trusted.prune(now);
    assert.deepEqual(sends(), [['10.1.1.1', 3]], 'a send past 30 days was kept');
  } finally {
    db.close();
  }
});
