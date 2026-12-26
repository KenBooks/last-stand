// Equipment, trade and save slots, with local storage isolated from the player's game.
import { after, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, ws: false, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
});
after(() => server.close());
const stored = new Map();
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
  getItem: (key) => stored.get(key) ?? null,
  setItem: (key, value) => stored.set(key, value),
  removeItem: (key) => stored.delete(key),
} });
globalThis.document = { cookie: '' };

const { CLASSES } = await server.ssrLoadModule('/src/data/classes/index.ts');
const items = await server.ssrLoadModule('/src/loot/items.ts');
const profile = await server.ssrLoadModule('/src/loot/profile.ts');
const { tradeLocked } = await server.ssrLoadModule('/src/loot/trade.ts');
const merchant = await server.ssrLoadModule('/src/loot/merchant.ts');
const { rearrangeSlots } = await server.ssrLoadModule('/src/loot/slotData.ts');
const { saveKey } = await server.ssrLoadModule('/src/loot/saveSlots.ts');

beforeEach(() => {
  stored.clear();
  tradeLocked.clear();
});

test('even a streak of great weapon rolls gives a new warrior a compatible sword and shield', (context) => {
  context.mock.method(Math, 'random', () => 0.99);
  const { equipped } = profile.loadProfile('warrior');
  assert.ok(equipped.offhand);
  assert.ok(items.fitsOffhand(equipped.weapon, CLASSES.warrior));
});

test('removing one blade leaves a single usable main weapon, never phantom dual wield', () => {
  for (const remove of [profile.unequip, profile.discardEquipped]) {
    const hero = profile.resetProfile('warrior');
    const axe = items.makeItem({ slot: 'weapon', base: 'Axe', cls: CLASSES.warrior });
    hero.stash.push(axe);
    profile.equipFromStash(hero, axe.id, 'offhand');
    assert.equal(hero.equipped.offhand, axe);
    remove(hero, 'weapon');
    assert.equal(hero.equipped.weapon, axe);
    assert.equal(hero.equipped.offhand, undefined);
    assert.equal(profile.loadProfile('warrior').equipped.weapon.id, axe.id);
  }
});

test('gear promised to another player cannot pay the merchant, even through auto-fill', () => {
  const hero = profile.loadProfile('mage');
  const wanted = items.makeItem({ rarity: 'magic' });
  const held = items.makeItem({ rarity: 'common', ilvl: 20 });
  hero.stash = [held];
  hero.merchant = { restockedAt: 0, stock: [wanted] };
  assert.equal(merchant.offer(hero, wanted, [held.id]).enough, true);
  tradeLocked.add(held.id);
  assert.equal(merchant.trade(hero, wanted.id, [held.id]), false);
  assert.deepEqual(merchant.fewestFor(hero, wanted), []);
  assert.equal(hero.stash[0], held);
});

test('item ids do not repeat across boots a million milliseconds apart', async (context) => {
  const clock = context.mock.method(Date, 'now', () => 123456);
  const first = await server.ssrLoadModule('/src/loot/items.ts?first');
  clock.mock.mockImplementation(() => 1123456);
  const second = await server.ssrLoadModule('/src/loot/items.ts?second');
  assert.notEqual(first.newItemId(), second.newItemId());
});

test('a failed legacy mage migration preserves the only saved copy', (context) => {
  const key = 'last-stand.profile.v1';
  const hero = profile.loadProfile('mage');
  hero.records.kills = 32;
  stored.set(key, JSON.stringify(hero));
  context.mock.method(localStorage, 'setItem', () => { throw new Error('quota'); });
  assert.equal(profile.loadProfile('mage').records.kills, 32);
  assert.equal(profile.peekProfile('mage', 1)?.records.kills, 32);
});

test('moving a preview hero moves its grant marker so the same weapons are not given twice', () => {
  const key = 'last-stand.pr527-gear.warrior';
  stored.set(key, '1');
  rearrangeSlots([2, 1, 3]);
  assert.equal(stored.get(saveKey(key, 2)), '1');
  assert.equal(stored.has(key), false);
});
