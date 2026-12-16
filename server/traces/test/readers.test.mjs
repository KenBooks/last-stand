// Readers (readers.mjs; server/traces/AGENTS.md's Readers): collaborators' own tokens, made and revoked by the
// owner's token. A reader reads every route by Bearer as the owner does, logged by name and never by the token; a
// revoked or remade token is refused while the others still read; a reader's token reads the traces and the bug
// reports alone (not the dashboard, the player stats or the readers), signs no Dokci link or session's cookie; only
// a hash is kept; with no readers nothing changes; and the dashboard (the owner's Dokci session, with its header)
// adds, lists and revokes them, which a session's cookie alone, as another site's page would send it, can't.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { createHmac } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { encodeTrace } from '../../../src/perf/traceFormat.ts';
import { KINDS } from '../reports.mjs';

const ROOT = resolve(import.meta.dirname, '../../..');
const DATA = join(ROOT, '.tmp', `readers-test-${process.pid}`);
const ORIGIN = 'https://last-stand.cc';
const OWNER = 'owner-token-0123456789';
const HTML = 'text/html,application/xhtml+xml,*/*;q=0.8';
let server, base, reportCode;

async function startWith(overrides = {}) {
  if (server) await new Promise((done) => server.close(done));
  const { start } = await import('../traces.mjs');
  server = await start(0, { DATA, TRACES_TOKEN: OWNER, ORIGINS: ORIGIN, ...overrides });
  base = `http://127.0.0.1:${server.address().port}`;
}

before(async () => {
  mkdirSync(DATA, { recursive: true });
  await startWith();
  // (one trace and one report kept, so every read route has something to answer with)
  const trace = gzipSync(encodeTrace({
    at: new Date().toISOString(), build: { bundle: 'index-x.js', commit: 'abc1234', pr: null }, page: '/',
    reason: { scene: 'lobby', why: 'low' }, device: { gpu: 'test GPU', ua: 'test' }, settings: { quality: 'low' },
    game: {}, columns: [{ name: 'interval', kind: 'ms' }], longFrames: [], marks: [],
  }, 3, { interval: [16, 17, 18] }));
  assert.equal((await fetch(`${base}/traces`, { method: 'POST', body: trace, headers: { origin: ORIGIN } })).status, 201);
  const report = { kind: [...KINDS][0], text: 'the hero fell through the floor', expected: '', facts: [], picture: null };
  const reported = await fetch(`${base}/traces/reports`, { method: 'POST', body: JSON.stringify(report),
    headers: { origin: ORIGIN } });
  assert.equal(reported.status, 201);
  reportCode = (await reported.json()).code;
});

after(async () => {
  // (closed before the folder goes: an open database can't be deleted on Windows)
  await new Promise((done) => server ? server.close(done) : done());
  rmSync(DATA, { recursive: true, force: true });
});

const read = (path, token) => fetch(`${base}${path}`, { headers: token ? { authorization: `Bearer ${token}` } : {} });
const manage = (method, path, token = OWNER) =>
  fetch(`${base}${path}`, { method, headers: token ? { authorization: `Bearer ${token}` } : {} });
/** `name` made a reader by the owner: their token. */
async function add(name) {
  const r = await manage('PUT', `/traces/readers/${name}`);
  assert.equal(r.status, 201);
  const made = await r.json();
  assert.equal(made.name, name);
  return made.token;
}
/** What a reader reads: the traces' and the reports' routes, the trace's and the report's by their codes. */
async function readRoutes() {
  const { traces } = await (await read('/traces', OWNER)).json();
  return ['/traces', '/traces/summary', '/traces/latest', `/traces/${traces[0].code}`,
    `/traces/${traces[0].code.toLowerCase()}`, '/traces/reports', `/traces/reports/${reportCode}`,
    `/traces/reports/${reportCode}.jpg`];
}
/** The lines the service logs while `run` runs. */
async function logged(run) {
  const lines = [];
  const was = console.log;
  console.log = (...parts) => lines.push(parts.join(' '));
  try {
    await run();
  } finally {
    console.log = was;
  }
  return lines;
}

test("a reader's token reads every route, as the owner's does, logged by name and never by the token", async () => {
  const ken = await add('KenBooks');
  assert.match(ken, /^lsr_[A-Za-z0-9_-]{43}$/);
  for (const path of await readRoutes()) {
    // (the report has no picture: its .jpg is a 404 to both, past the check of who reads)
    const ok = path.endsWith('.jpg') ? 404 : 200;
    for (const token of [OWNER, ken]) assert.equal((await read(path, token)).status, ok, path);
    assert.equal((await read(path)).status, 401, path);
    assert.equal((await read(path, `lsr_${'x'.repeat(43)}`)).status, 401, path);
  }
  const lines = await logged(async () => {
    await read('/traces/summary', ken);
    await read('/traces/summary', OWNER);
  });
  assert.ok(lines.some((line) => line.includes('read KenBooks /traces/summary')), lines.join('\n'));
  assert.ok(lines.some((line) => line.includes('read owner /traces/summary')), lines.join('\n'));
  assert.ok(!lines.some((line) => line.includes(ken) || line.includes(OWNER)), 'a token was logged');
});

test("a reader's token reads nothing else: not the dashboard's pages, the player stats or the readers", async () => {
  const ivy = await add('ivy');
  assert.equal((await read('/traces/stats', ivy)).status, 403);
  assert.equal((await read('/traces/stats', OWNER)).status, 200);
  assert.equal((await manage('GET', '/traces/readers', ivy)).status, 401);
  for (const page of ['/traces', '/traces/players', '/traces/reports', '/traces/readers']) {
    const asPage = await fetch(`${base}${page}`, { headers: { accept: HTML, authorization: `Bearer ${ivy}` } });
    // (403 where the dashboard is built and served as a page, else the JSON route: never a 200 but the lists')
    if (asPage.status === 200) assert.ok(!(asPage.headers.get('content-type') ?? '').includes('html'), page);
    else assert.ok([401, 403].includes(asPage.status), `${page}: ${asPage.status}`);
  }
});

test('lists who reads, when each was made and last read, and never a token or its hash', async () => {
  const ana = await add('ana');
  await read('/traces/summary', ana);
  const { readers } = await (await manage('GET', '/traces/readers')).json();
  const entry = readers.find((reader) => reader.name === 'ana');
  assert.deepEqual(Object.keys(entry).sort(), ['lastRead', 'made', 'name']);
  assert.ok(entry.lastRead, 'its last read was kept');
  assert.ok(!JSON.stringify(readers).includes(ana));
});

test('keeps only a hash: no token is on the disk, and readers are kept across a start', async () => {
  const bo = await add('bo');
  await startWith();
  assert.equal((await read('/traces', bo)).status, 200);
  for (const name of readdirSync(DATA).filter((file) => file.startsWith('traces.sqlite'))) {
    assert.ok(!readFileSync(join(DATA, name)).includes(bo), `${name} holds the token`);
  }
});

test('a revoked reader is refused, a remade token replaces the old; the owner and the others still read', async () => {
  const cy = await add('cy');
  const dee = await add('dee');
  assert.equal((await manage('DELETE', '/traces/readers/cy')).status, 204);
  assert.equal((await read('/traces', cy)).status, 401);
  assert.equal((await read('/traces/reports', cy)).status, 401);
  assert.equal((await manage('DELETE', '/traces/readers/cy')).status, 404);
  const dee2 = await add('dee');
  assert.equal((await read('/traces', dee)).status, 401, 'the old token still read');
  assert.equal((await read('/traces', dee2)).status, 200);
  assert.equal((await read('/traces', OWNER)).status, 200);
});

/** A Dokci link to /traces, signed by `key` as Dokci signs one. */
function dokciLink(key) {
  const exp = Math.floor(Date.now() / 1000) + 300;
  const sig = createHmac('sha256', key).update(`dokci-link/v1\n127.0.0.1\n/traces\n${exp}`, 'utf8').digest('base64url');
  return `v1.${exp}.${sig}`;
}
/** A session's cookie, signed by `key` as the service signs one. */
function session(key) {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  return `ls_traces=${exp}.${createHmac('sha256', key).update(`ls-traces-session/v1\n${exp}`, 'utf8').digest('base64url')}`;
}

test("a reader's token signs no Dokci link or session's cookie, and manages no readers; the owner's does", async () => {
  const eve = await add('eve');
  const forged = await fetch(`${base}/traces?dokci_link=${dokciLink(eve)}`, { redirect: 'manual', headers: { accept: HTML } });
  assert.notEqual(forged.status, 200);
  assert.equal(forged.headers.get('set-cookie'), null);
  assert.equal((await fetch(`${base}/traces/summary`, { headers: { cookie: session(eve) } })).status, 401);
  assert.equal((await fetch(`${base}/traces/summary`, { headers: { cookie: session(OWNER) } })).status, 200);
  assert.equal((await manage('GET', '/traces/readers', eve)).status, 401);
  assert.equal((await manage('PUT', '/traces/readers/eve2', eve)).status, 401);
  assert.equal((await manage('DELETE', '/traces/readers/ana', eve)).status, 401);
  // (the owner's session manages no readers either: the owner's token by Bearer alone)
  const bySession = await fetch(`${base}/traces/readers/x`, { method: 'PUT', headers: { cookie: session(OWNER) } });
  assert.equal(bySession.status, 401);
  assert.equal((await manage('PUT', '/traces/readers/bad%20name')).status, 400);
  assert.equal((await manage('PUT', `/traces/readers/${'n'.repeat(41)}`)).status, 400);
});

test('with no owner token, readers kept still read; none is managed and nothing signs in (no key)', async () => {
  const fay = await add('fay');
  await startWith({ TRACES_TOKEN: '' });
  assert.equal((await read('/traces', fay)).status, 200);
  assert.equal((await manage('PUT', '/traces/readers/gus', '')).status, 503);
  assert.equal((await fetch(`${base}/traces/summary`, { headers: { cookie: session('') } })).status, 401);
  const link = await fetch(`${base}/traces?dokci_link=${dokciLink('')}`, { redirect: 'manual', headers: { accept: HTML } });
  assert.equal(link.status, 503);
  assert.equal(link.headers.get('set-cookie'), null);
  await startWith();
});

test('with no readers nothing changes: the owner reads, and with no token reading is off', async () => {
  const { readers } = await (await manage('GET', '/traces/readers')).json();
  for (const { name } of readers) assert.equal((await manage('DELETE', `/traces/readers/${name}`)).status, 204);
  assert.equal((await read('/traces', OWNER)).status, 200);
  await startWith({ TRACES_TOKEN: '' });
  assert.equal((await read('/traces', OWNER)).status, 503);
  await startWith();
});

test("the dashboard adds, lists and revokes readers by the owner's session, with its header alone", async () => {
  const cookie = session(OWNER);
  const fromPage = (method, path) =>
    fetch(`${base}${path}`, { method, headers: { cookie, 'x-traces-dashboard': '1' } });
  const made = await fromPage('PUT', '/traces/readers/jo');
  assert.equal(made.status, 201);
  const { token } = await made.json();
  assert.equal((await read('/traces', token)).status, 200);
  const { readers } = await (await fromPage('GET', '/traces/readers')).json();
  assert.ok(readers.some((reader) => reader.name === 'jo'));
  // (a cookie alone, as another site's page could send it with a form or a fetch, adds and revokes nothing)
  for (const method of ['GET', 'PUT', 'DELETE']) {
    const bare = await fetch(`${base}/traces/readers/jo`, { method, headers: { cookie } });
    assert.equal(bare.status, 401, method);
  }
  assert.equal((await read('/traces', token)).status, 200);
  assert.equal((await fromPage('DELETE', '/traces/readers/jo')).status, 204);
  assert.equal((await read('/traces', token)).status, 401);
});
