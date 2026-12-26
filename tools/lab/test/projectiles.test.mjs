// Projectile and burn units. Keep the real collision maths and isolate the renderer, audio and network.
import { after, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { Mesh, Scene, Vector3 } from 'three';
import { createServer } from 'vite';

const standIns = {
  '../state': 'export const G = {}',
  '../fx/particles': 'export const col = () => 0, burst = () => {}, particles = {}',
  '../fx/lights': 'export const release = () => {}',
  '../core/materials': '',
  '../core/shaderPorts': '',
  '../engine/effects': "export const FX_PLAIN_VERTEX = '', effectShader = () => {}",
  '../world/destructible': 'export const hurtProp = () => {}, PROP_DAMAGE = {}',
  '../entities/evade': '',
  '../entities/throws': '',
  '../fx/stuckArrows': '',
  '../net/role': 'export const dealsDamage = () => true',
  './damage': `
    export const damageNumber = () => {}, tellHost = () => {};
    export function hitEnemy(enemy, damage) {
      enemy.hits.push(damage);
      return damage;
    }
  `,
};

const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, ws: false, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
  plugins: [{
    name: 'combat-fixture',
    enforce: 'pre',
    resolveId(id) {
      if (Object.hasOwn(standIns, id)) return '\0' + id;
    },
    load(id) {
      if (id.startsWith('\0')) return standIns[id.slice(1)] ?? 'export {}';
    },
  }],
});
after(() => server.close());
const { Projectile } = await server.ssrLoadModule('/src/combat/projectiles.ts');
const { G } = await server.ssrLoadModule('\0../state');
const { igniteEnemy, updateBurns, clearBurns } = await server.ssrLoadModule('/src/combat/burn.ts');

beforeEach(() => {
  clearBurns();
  G.scene = new Scene();
  G.camera = { position: new Vector3() };
  G.arena = { obstacles: [] };
  G.players = [];
  G.enemies = [];
});

function bolt(options) {
  return new Projectile({
    mesh: new Mesh(), pos: new Vector3(), dir: new Vector3(1, 0, 0), speed: 20, ...options,
  });
}

test('a projectile travels its full range before expiring partway into the last frame', () => {
  const expired = [];
  const shot = bolt({ life: 0.075, onExpire: (projectile) => expired.push(projectile.pos.x) });
  assert.equal(shot.update(0.05), true);
  assert.equal(shot.update(0.05), false);
  assert.deepEqual(expired, [1.5]);
});

test('homing ignores a nearer foe the caster cannot strike', () => {
  const target = { pos: new Vector3(3, 0, 0), alive: true, struckBy: () => true };
  const nearer = { ...target, pos: new Vector3(1, 0, 1) };
  G.enemies = [{ ...nearer, invulnerable: true }, { ...nearer, struckBy: () => false }, target];
  assert.equal(bolt({ homing: 5 }).findTarget(), target);
});

test('a hostile bolt grazing a hero between frames hits the first hero along its path', () => {
  const hero = { active: true, radius: 0.4, pos: new Vector3(0.4, 0, 0.6) };
  G.players = [{ ...hero, pos: new Vector3(0.6, 0, 0.6) }, hero];
  const hits = [];
  const shot = bolt({ hostile: true, onHit: (player) => hits.push(player) });
  shot.update(0.05);
  assert.deepEqual(hits, [hero]);
});

test('an arrow meets cover in flight order regardless of prop insertion order', () => {
  const near = { x: 0.4, z: 0, r: 0.1, h: 2 };
  G.arena.obstacles = [{ ...near, x: 0.9 }, near];
  const hits = [];
  const arrow = bolt({ swept: true, onProp: (prop) => Boolean(hits.push(prop)) });
  arrow.update(0.05);
  assert.deepEqual(hits, [near]);
});

test('four seconds of Cinderburst deliver forty ticks at every frame rate', () => {
  for (const rate of [20, 25, 60, 240]) {
    const enemy = { alive: true, burning: 0, hits: [] };
    G.enemies = [enemy];
    igniteEnemy(enemy, 22, 4, {}, {});
    for (let frame = 0; frame < 5 * rate; frame++) updateBurns(1 / rate);
    assert.equal(enemy.hits.length, 40, rate + ' fps');
  }
});
