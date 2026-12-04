// Which input a pointer event says is in hand (src/ui/pointerMode.ts): a finger's press puts the page in touch mode,
// the mouse's press or move takes it out, and a pen's or a tap's mouse echo says nothing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PointerMode, ECHO_MS, ECHO_PX } from '../../../src/ui/pointerMode.ts';

/** A pointer event as the rules read it, `over` laid on a still mouse move at 100, 100 at time 0. */
const seen = (over = {}) => ({ type: 'mouse', kind: 'move', x: 100, y: 100, time: 0, moved: false, ...over });

test('a finger\'s press says touch, its move and lift say nothing', () => {
  const mode = new PointerMode();
  assert.equal(mode.judge(seen({ type: 'touch', kind: 'down' })), true);
  assert.equal(mode.judge(seen({ type: 'touch', kind: 'move', moved: true })), null);
  assert.equal(mode.judge(seen({ type: 'touch', kind: 'up' })), null);
});

test('the mouse\'s press, and its move that moves, say the mouse', () => {
  const mode = new PointerMode();
  assert.equal(mode.judge(seen({ kind: 'down' })), false);
  assert.equal(mode.judge(seen({ moved: true })), false);
  assert.equal(mode.judge(seen()), null);
});

test('a pen says nothing', () => {
  const mode = new PointerMode();
  assert.equal(mode.judge(seen({ type: 'pen', kind: 'down' })), null);
  assert.equal(mode.judge(seen({ type: 'pen', moved: true })), null);
});

test('a mouse event where a finger just lifted is its echo', () => {
  const mode = new PointerMode();
  mode.judge(seen({ type: 'touch', kind: 'down', time: 10 }));
  mode.judge(seen({ type: 'touch', kind: 'up', time: 60 }));
  assert.equal(mode.judge(seen({ moved: true, time: 80, x: 102 })), null);
  assert.equal(mode.judge(seen({ kind: 'down', time: 90 })), null);
});

test('the mouse moved away from the tap, or long after it, is the mouse', () => {
  const mode = new PointerMode();
  mode.judge(seen({ type: 'touch', kind: 'up', time: 0 }));
  assert.equal(mode.judge(seen({ moved: true, time: 20, x: 100 + ECHO_PX + 1 })), false);
  const later = new PointerMode();
  later.judge(seen({ type: 'touch', kind: 'up', time: 0 }));
  assert.equal(later.judge(seen({ kind: 'down', time: ECHO_MS + 1 })), false);
});
