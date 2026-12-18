// Four armies on an eight-square centre with three ranks of approach on each edge.
// A seat's local files always run left to right, and rank zero is its back rank.
import type { Kind } from './rules.ts';
import type { GhostLevel } from './ghost.ts';

export const SIDES = ['Ruby', 'Sapphire', 'Emerald', 'Silver'];
export const WIDTH = 14;
export function square(x: number, y: number): number {
  return x >= 0 && y >= 0 && x < WIDTH && y < WIDTH &&
    ((x >= 3 && x < 11) || (y >= 3 && y < 11)) ? y * WIDTH + x : -1;
}
export function home(side: number, file: number, rank: number) {
  const x = file + 3;
  return [square(x, 13 - rank), square(rank, x), square(13 - x, rank), square(13 - rank, 13 - x)][side];
}
export const label = (at: number) => 'abcdefghijklmn'[at % WIDTH] + (14 - Math.floor(at / WIDTH));
export interface Man { side: number; kind: Kind; moved?: boolean }
export interface Step { from: number; to: number; rook?: number; land?: number }
const lines = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
const leaps = [[1,2],[2,1],[1,-2],[2,-1],[-1,2],[-2,1],[-1,-2],[-2,-1]];
const forward = [[0,-1],[1,0],[0,1],[-1,0]];
const value = { p: 1, b: 3, n: 3, r: 5, q: 9, k: 20 };
const fileOf = (i: number) => i % WIDTH;
const rowOf = (i: number) => Math.floor(i / WIDTH);
const rankOf = (side: number, at: number) => [13 - rowOf(at), fileOf(at), rowOf(at), 13 - fileOf(at)][side];

export class FourGame {
  board: (Man | null)[] = Array(WIDTH * WIDTH).fill(null);
  turn = 0;
  out = new Set<number>();
  ply = 0;
  last?: Step;
  quiet = 0;
  result: number | null | undefined;
  teams: boolean;
  constructor(teams = false) {
    this.teams = teams;
    for (let side = 0; side < 4; side++) for (let file = 0; file < 8; file++) {
      this.board[home(side, file, 0)] = { side, kind: 'rnbqkbnr'[file] as Kind };
      this.board[home(side, file, 1)] = { side, kind: 'p' };
    }
  }
  get over() { return this.result !== undefined || this.out.size >= 3 || this.quiet >= 200; }
  get winner() { return this.out.size === 3 ? this.turn : this.result ?? null; }
  allied(a: number, b: number) { return this.teams ? a % 2 === b % 2 : a === b; }

  // Generate attacks separately: pawns guard empty diagonals, kings never castle to attack.
  private targets(from: number, attacks: boolean): Step[] {
    const man = this.board[from]!;
    const { side, kind } = man;
    const x = fileOf(from), y = rowOf(from);
    const moves: Step[] = [];
    const add = (to: number) => {
      const target = this.board[to];
      if (to >= 0 && (attacks || !target || (!this.allied(target.side, side) && target.kind !== 'k'))) moves.push({ from, to });
    };
    if (kind === 'p') {
      const [dx, dy] = forward[side];
      for (const sign of [-1, 1]) {
        const to = square(x + dx + sign * dy, y + dy + sign * dx);
        if (attacks || this.board[to]) add(to);
      }
      if (!attacks) for (let n = 1; n <= (man.moved ? 1 : 2); n++) {
        const to = square(x + n * dx, y + n * dy);
        if (to < 0 || this.board[to]) break;
        add(to);
      }
    } else {
      for (const [dx, dy] of kind === 'n' ? leaps : lines) {
        if ((kind === 'b' && !(dx && dy)) || (kind === 'r' && dx && dy)) continue;
        for (let n = 1; ; n++) {
          const to = square(x + dx * n, y + dy * n);
          if (to < 0) break;
          add(to);
          if (this.board[to] || kind === 'n' || kind === 'k') break;
        }
      }
      if (!attacks && kind === 'k' && !man.moved && from === home(side, 4, 0) && !this.check(side)) {
        for (const dir of [-1, 1]) {
          const rook = home(side, dir < 0 ? 0 : 7, 0), r = this.board[rook];
          if (r?.side !== side || r.kind !== 'r' || r.moved) continue;
          const land = home(side, 4 + dir, 0), to = home(side, 4 + 2 * dir, 0);
          if (this.board[land] || this.board[to] || (dir < 0 && this.board[home(side, 1, 0)])) continue;
          if (this.safe({ from, to: land })) moves.push({ from, to, rook, land });
        }
      }
    }
    return moves;
  }

  private attacked(at: number, side: number) {
    return this.board.some((p, i) => p && !this.allied(p.side, side) && this.targets(i, true).some(m => m.to === at));
  }
  check(side: number) {
    return this.attacked(this.board.findIndex(p => p?.side === side && p.kind === 'k'), side);
  }
  private apply(m: Step) {
    const man = this.board[m.from]!;
    const kind = man.kind === 'p' && rankOf(man.side, m.to) >= 7 ? 'q' : man.kind;
    this.board[m.to] = { side: man.side, kind, moved: true };
    this.board[m.from] = null;
    if (m.rook !== undefined) {
      this.board[m.land!] = { side: man.side, kind: 'r', moved: true };
      this.board[m.rook] = null;
    }
  }
  private safe(move: Step) {
    const saved = this.board;
    this.board = saved.slice();
    this.apply(move);
    const ok = !this.check(this.turn);
    this.board = saved;
    return ok;
  }
  legal(from: number) {
    if (this.over || !Number.isInteger(from) || this.board[from]?.side !== this.turn) return [];
    return this.targets(from, false).filter(m => this.safe(m));
  }
  move(from: number, to: number) {
    const m = this.legal(from).find(step => step.to === to);
    if (!m) return false;
    this.quiet = this.board[to] || this.board[from]?.kind === 'p' ? 0 : this.quiet + 1;
    this.apply(m);
    this.last = m;
    this.ply++;
    do {
      do { this.turn = (this.turn + 1) % 4; } while (this.out.has(this.turn));
      if (this.over || this.board.some((p, sq) => p?.side === this.turn && this.legal(sq).length)) break;
      if (this.teams) {
        this.result = this.check(this.turn) ? (this.turn + 1) % 2 : null;
        break;
      }
      // A trapped army leaves the board. Re-evaluate threats before the next seat plays.
      this.out.add(this.turn);
      this.board = this.board.map(p => p?.side === this.turn ? null : p);
    } while (true);
    return true;
  }
  // Look at the most valuable exposed target, including a partner's in Teams.
  // A single pass over enemy attacks keeps Expert bounded on the main thread.
  private exposure() {
    let loss = 0;
    this.board.forEach((p, from) => {
      if (!p || this.allied(p.side, this.turn)) return;
      for (const { to } of this.targets(from, true)) {
        const target = this.board[to];
        if (target && this.allied(target.side, this.turn)) loss = Math.max(loss, value[target.kind]);
      }
    });
    return loss;
  }

  private pressure(from: number) {
    let threat = 0;
    for (const { to } of this.targets(from, true)) {
      const target = this.board[to];
      if (target && !this.allied(target.side, this.turn)) threat = Math.max(threat, value[target.kind]);
    }
    return threat;
  }

  choose(level: GhostLevel = 'shade', random = Math.random) {
    const easy = level === 'wisp', expert = level === 'revenant';
    const tactical = expert || level === 'wraith';
    let best: Step | undefined, score = -Infinity;
    for (let i = 0; i < this.board.length; i++) for (const step of this.legal(i)) {
      const saved = this.board, target = saved[step.to];
      this.board = saved.slice();
      this.apply(step);
      const piece = this.board[step.to]!;
      // Easy overlooks danger. Medium keeps the original capture/safety balance.
      // Hard also creates threats. Expert considers what the move leaves behind.
      const risk = expert ? this.exposure() : !easy && this.attacked(step.to, this.turn) ? value[piece.kind] : 0;
      const gain = (target ? value[target.kind] : 0) + value[piece.kind] - value[saved[i]!.kind]
        - risk * (expert ? 1 : .85) + (step.rook !== undefined ? .6 : 0)
        + (tactical ? this.pressure(step.to) * .1 : 0)
        + (rankOf(this.turn, step.to) - rankOf(this.turn, i)) * .04
        + random() * (easy ? 3 : tactical ? .07 : .3);
      if (gain > score) { score = gain; best = step; }
      this.board = saved;
    }
    return best;
  }
}
