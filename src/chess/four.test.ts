import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FourGame, home, square } from './four.ts';

test('cross has 160 cells and four independent back ranks', () => {
  assert.equal(Array.from({ length: 196 }, (_, i) => square(i % 14, Math.floor(i / 14))).filter(i => i >= 0).length, 160);
  const g = new FourGame();
  assert.equal(g.board.filter(Boolean).length, 64);
  assert.equal(g.move(home(1, 4, 1), home(1, 4, 2)), false);
  for (let side = 0; side < 4; side++) {
    assert.equal(g.turn, side);
    assert.ok(g.move(home(side, 4, 1), home(side, 4, 3)));
  }
  assert.equal(g.turn, 0);
});

test('opposite players can capture each other only in free-for-all', () => {
  for (const teams of [true, false]) {
    const g = new FourGame(teams);
    g.board[square(6, 6)] = { side: 0, kind: 'r' };
    g.board[square(6, 7)] = { side: 2, kind: 'b' };
    assert.equal(g.move(square(6, 6), square(6, 7)), !teams);
  }
});

test('all seats can castle and promote across the middle', () => {
  for (let i = 0; i < 4; i++) {
    const g = new FourGame();
    g.turn = i;
    g.board[home(i, 5, 0)] = g.board[home(i, 6, 0)] = null;
    assert.ok(g.move(home(i, 4, 0), home(i, 6, 0)));
    assert.equal(g.board[home(i, 5, 0)]?.kind, 'r');
    g.turn = i;
    g.board[home(i, 2, 6)] = { side: i, kind: 'p', moved: true };
    assert.ok(g.move(home(i, 2, 6), home(i, 2, 7)));
    assert.equal(g.board[home(i, 2, 7)]?.kind, 'q');
  }
});

test('mate eliminates a single army or wins for the opposite pair', () => {
  for (const teams of [true, false]) {
    const g = new FourGame(teams);
    g.board.fill(null);
    for (let i = 0; i < 4; i++) g.board[home(i, 4, 0)] = { side: i, kind: 'k' };
    g.board[square(2, 7)] = { side: 0, kind: 'r' };
    g.board[square(1, 5)] = { side: 0, kind: 'q' };
    assert.ok(g.move(square(1, 5), square(1, 7)));
    assert.equal(g.over, teams);
    if (teams) assert.equal(g.winner, 0);
    else {
      assert.ok(g.out.has(1));
      assert.equal(g.turn, 2);
      assert.ok(!g.board.some(p => p?.side === 1));
    }
  }
});

test('each Wisp level plays every seat without mutating the board while searching', () => {
  for (const teams of [true, false]) for (const level of ['wisp', 'shade', 'wraith', 'revenant'] as const) {
    const g = new FourGame(teams);
    for (let i = 0; i < 12; i++) {
      const before = structuredClone(g.board);
      const move = g.choose(level, () => .5)!;
      assert.deepEqual(before, g.board);
      assert.ok(g.move(move.from, move.to));
    }
  }
});

test('Expert saves an exposed queen instead of collecting a free pawn', () => {
  const g = new FourGame();
  g.board.fill(null);
  for (let i = 0; i < 4; i++) g.board[home(i, 4, 0)] = { side: i, kind: 'k' };
  const queen = square(7, 8), pawn = square(3, 5);
  g.board[queen] = { side: 0, kind: 'q' };
  g.board[square(5, 7)] = { side: 1, kind: 'n' };
  g.board[square(3, 6)] = { side: 0, kind: 'r' };
  g.board[pawn] = { side: 2, kind: 'p' };
  assert.equal(g.choose('shade', () => 0)!.to, pawn);
  assert.equal(g.choose('revenant', () => 0)!.from, queen);
});
