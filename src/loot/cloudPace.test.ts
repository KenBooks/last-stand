// The cloud save's pace (cloudPace.ts): no write past what the saves service allows, the next one as soon as it does.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextWriteAt, recentWrites, WRITE_LIMITS } from './cloudPace.ts';

const SECOND = 1000;
const MINUTE = 60 * SECOND;
/** the most writes a minute the pace allows (one short of the service's 10) */
const PER_MINUTE = WRITE_LIMITS[0].most;

/** `count` writes `apart` ms apart, the last at `last`. */
const writes = (count: number, apart: number, last: number): number[] =>
  Array.from({ length: count }, (_, i) => last - (count - 1 - i) * apart);

test('a first write goes at once', () => {
  assert.equal(nextWriteAt([], 1_000_000), 1_000_000);
});

test('writes under the minute\'s limit go at once', () => {
  const now = 10 * MINUTE;
  assert.equal(nextWriteAt(writes(PER_MINUTE - 1, 3 * SECOND, now - SECOND), now), now);
});

test('a full minute waits for its oldest write to leave it', () => {
  const now = 10 * MINUTE;
  const times = writes(PER_MINUTE, 3 * SECOND, now - SECOND);
  assert.equal(nextWriteAt(times, now), times[0] + MINUTE);
});

test('two writes at once wait for the two oldest to leave the minute', () => {
  const now = 10 * MINUTE;
  const times = writes(PER_MINUTE, 3 * SECOND, now - SECOND);
  assert.equal(nextWriteAt(times, now, 2), times[1] + MINUTE);
});

test('a save every 3 s for ten minutes is paced to the ten minutes\' limit, never past any', () => {
  // (as the sync wrote before: 3 s after each save; each write here goes when the pace lets it)
  const made: number[] = [];
  let now = 0;
  for (let save = 0; save < 200; save++) {
    now += 3 * SECOND;
    const at = nextWriteAt(made, now);
    made.push(at);
    now = Math.max(now, at);
  }
  for (const { most, windowMs } of WRITE_LIMITS) {
    for (const time of made) {
      const inWindow = made.filter((other) => other >= time && other < time + windowMs).length;
      assert.ok(inWindow <= most, `${inWindow} writes within ${windowMs} ms of ${time}, past ${most}`);
    }
  }
});

test('writes older than the longest window count against nothing', () => {
  const now = 5 * 60 * MINUTE;
  assert.deepEqual(recentWrites([0, MINUTE, now - MINUTE], now), [now - MINUTE]);
  assert.equal(nextWriteAt(writes(400, SECOND, 2 * 60 * MINUTE), now), now);
});
