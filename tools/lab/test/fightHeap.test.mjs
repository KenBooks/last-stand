// `lab fight --weigh`'s reading of a part's heap (node/fightHeap.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kindOf } from '../node/fightHeap.mjs';

test("a heap node's kind: an object by its constructor, a closure by its function, the rest by type", () => {
  assert.equal(kindOf({ type: 'object', name: 'Vector3' }), 'Vector3');
  assert.equal(kindOf({ type: 'closure', name: 'onRotationChange' }), '(closure onRotationChange)');
  assert.equal(kindOf({ type: 'closure', name: '' }), '(closure anonymous)');
  assert.equal(kindOf({ type: 'concatenated string', name: 'x' }), '(string)');
  assert.equal(kindOf({ type: 'code', name: 'x' }), '(code)');
});
