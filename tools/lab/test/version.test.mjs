// What a player is told of inviting a friend on another version (src/net/version.ts).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { versionProblem } from '../../../src/net/version.ts';

const MINE = { v: 5, at: 2_000 };

test('the same protocol plays together, whatever the build', () => {
  assert.equal(versionProblem(MINE, { v: 5, at: 1_000 }, 'Ana'), '');
});

test('the older of the two is named', () => {
  assert.match(versionProblem(MINE, { v: 4, at: 1_000 }, 'Ana'), /^Ana is on an older version/);
  assert.match(versionProblem(MINE, { v: 6, at: 3_000 }, 'Ana'), /^You're on an older version/);
});

test('a friend whose page says no build is on an older one; a service that passes none on says nothing', () => {
  assert.match(versionProblem(MINE, null, 'Ana'), /^Ana is on an older version/);
  assert.equal(versionProblem(MINE, undefined, 'Ana'), '');
});
