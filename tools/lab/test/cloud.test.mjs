// Client sync against in-memory browser storage and a local HTTP fixture. No player credentials or network.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, ws: false, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
});
after(() => server.close());

const sessionKey = 'last-stand.cloud.v1';
const mage = 'last-stand.profile.mage.v1';
const name = 'last-stand.name.v1';
const part = (value, version = 1) => ({ value, version });
const remoteMage = { 'hero.mage': part({ [mage]: 'remote' }) };
let visit = 0;

async function device(parts, base = {}) {
  const stored = new Map();
  const uploads = [];
  const reloaded = [];
  const account = { id: 'one', passkeys: [], google: false };
  const session = { token: 'fixture', accountId: account.id, linked: true, base, lastSync: 123 };
  stored.set(sessionKey, JSON.stringify(session));
  const storage = {
    getItem: (key) => stored.get(key) ?? null,
    setItem: (key, value) => stored.set(key, value),
    removeItem: (key) => stored.delete(key),
  };
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
  globalThis.document = { cookie: '', addEventListener() {} };
  globalThis.window = { setTimeout() {}, setInterval() {}, addEventListener() {} };
  globalThis.location = new URL('https://game.example/');
  globalThis.matchMedia = () => ({ matches: false });

  const hooks = {
    loaded: Promise.resolve(),
    reloaded: (heroes) => reloaded.push(...heroes),
    canApply: () => true,
    changed() {},
    conflicted() {},
  };
  const replies = {
    list: () => Response.json({ parts }),
    read(key) {
      const { value, version } = parts[key];
      return new Response(gzipSync(JSON.stringify(value)), { headers: { 'x-save-version': String(version) } });
    },
    write: () => Response.json({ version: 2 }),
  };
  globalThis.fetch = async (url, init) => {
    const path = new URL(url).pathname.slice('/saves/'.length);
    if (path === 'account') return Response.json(account);
    if (path === 'link') return Response.json({ token: 'other', account: { ...account, id: 'two' } });
    if (path === 'signout') return new Response();
    if (path === 'save') return replies.list();
    if (!path.startsWith('save/')) throw new Error(path);
    const key = path.slice('save/'.length);
    if (init.method === 'GET') return replies.read(key);
    uploads.push(key);
    return replies.write(key);
  };
  const cloud = await server.ssrLoadModule('/src/loot/cloud.ts?visit=' + ++visit);
  cloud.initCloud(hooks);
  return { cloud, stored, storage, replies, uploads, hooks, reloaded };
}

test('deletion on another device stays unlinked and preserves the local hero', async () => {
  const { cloud, stored } = await device({}, remoteMage);
  stored.set(mage, 'local');
  await cloud.syncNow();
  assert.equal(stored.get(mage), 'local');
  assert.equal(cloud.cloudStatus().status, 'unlinked');
  assert.equal(JSON.parse(stored.get(sessionKey)).linked, false);
});

test('a local save made during a download becomes a conflict instead of being overwritten', async () => {
  const { cloud, stored, replies } = await device(remoteMage);
  const read = replies.read;
  replies.read = (key) => {
    stored.set(mage, 'just banked');
    return read(key);
  };
  await cloud.syncNow();
  assert.equal(stored.get(mage), 'just banked');
  assert.equal(cloud.pendingConflicts()[0].here[mage], 'just banked');
});

test('a failed second download cannot leave an old active hero over a new stored one', async () => {
  const { cloud, stored, replies, reloaded } = await device({ ...remoteMage, shared: part({ [name]: 'tag' }) });
  const read = replies.read;
  replies.read = (key) => key === 'shared' ? new Response(null, { status: 503 }) : read(key);
  await cloud.syncNow();
  assert.equal(cloud.cloudStatus().status, 'error');
  assert.equal(stored.has(mage), reloaded.includes('mage'));
});

test('conflicting shared settings wait for the lobby too', async () => {
  const { cloud, stored, hooks } = await device({ shared: part({ [name]: 'remote' }) });
  stored.set(name, 'local');
  hooks.canApply = () => false;
  await cloud.syncNow();
  assert.equal(stored.get(name), 'local');
  hooks.canApply = () => true;
  await cloud.syncNow();
  assert.equal(stored.get(name), 'remote');
});

test('a full disk cannot acknowledge a lost download and upload an empty hero on retry', async () => {
  const { cloud, stored, storage, uploads } = await device(remoteMage);
  const write = storage.setItem;
  storage.setItem = (key, value) => {
    if (key === mage) throw new Error('quota');
    write(key, value);
  };
  await cloud.syncNow();
  const first = cloud.cloudStatus().status;
  storage.setItem = write;
  await cloud.syncNow();
  assert.equal(first, 'error');
  assert.deepEqual(uploads, []);
  assert.equal(stored.get(mage), 'remote');
});

test('a delayed 401 for the previous account cannot sign out the new one', async () => {
  const { cloud, replies } = await device({});
  replies.list = async () => {
    await cloud.signInWithCode('fixture');
    return new Response(null, { status: 401 });
  };
  await cloud.syncNow();
  assert.equal(cloud.cloudStatus().accountId, 'two');
  assert.equal(cloud.cloudStatus().status, 'unlinked');
});

test('signing out during a part read leaves the local save and signed-out status alone', async () => {
  const { cloud, stored, replies } = await device(remoteMage);
  const read = replies.read;
  replies.read = async (key) => {
    await cloud.signOut();
    return read(key);
  };
  await cloud.syncNow();
  assert.equal(stored.has(mage), false);
  assert.equal(cloud.cloudStatus().status, 'signedOut');
});

test('a conflict decision cannot discard newer progress made since the prompt', async () => {
  const { cloud, stored } = await device(remoteMage);
  stored.set(mage, 'first');
  await cloud.syncNow();
  const [conflict] = cloud.pendingConflicts();
  stored.set(mage, 'later');
  await cloud.resolve(conflict, 'cloud');
  assert.equal(stored.get(mage), 'later');
  assert.equal(cloud.pendingConflicts()[0].here[mage], 'later');
});

test('a failed conflict upload leaves the free backup slot available for retry', async () => {
  const { cloud, stored, replies } = await device(remoteMage);
  stored.set(mage, 'local');
  await cloud.syncNow();
  const [conflict] = cloud.pendingConflicts();
  const write = replies.write;
  replies.write = () => new Response(null, { status: 503 });
  await assert.rejects(cloud.resolve(conflict, 'here'), { status: 503 });
  assert.equal(cloud.freeSlot(), 2);
  replies.write = write;
  assert.equal(await cloud.resolve(conflict, 'here'), 2);
  assert.equal(stored.get('last-stand.s2.profile.mage.v1'), 'remote');
});
