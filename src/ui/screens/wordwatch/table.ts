// One table per party. The host is always a keeper. A fresh deal is required after any seat change.
import { hostOf, partnersInTavern, selfId, sendPeer, session } from '../../../net/session';
import { isGuest, isHost } from '../../../net/role';
import { onMessages } from '../../../net/messages';
import { actor, deal, keeper, play, view, type Deal, type Move, type Seat, type View } from './rules';
import { SIDE, SEALS } from '../../../data/wordwatch';

export interface Table { seats: Seat[]; game?: View }
let sitting = false;
let owner = '';
let local = '';
let seats: Seat[] = [];
let master: Deal | undefined;
let refresh: (t: Table) => void;
let state: Table = { seats: [] };
let retry = 0;
export const mySeat = () => state.seats.findIndex(s => s.id === local);
export const seated = () => sitting;

function publish(): void {
  for (const { id } of seats) {
    const game = master && view(master, id);
    if (id === local) state = { seats, game };
    else sendPeer({ t: 'watchBoard', seats, game }, id);
  }
  refresh(state);
}

function request(kind: string, move?: Move): void {
  if (owner) sendPeer({ t: 'watchPlay', kind, move, round: state.game?.round, revision: state.game?.revision }, owner);
}

export function sit(update: typeof refresh): void {
  refresh = update;
  sitting = true;
  local = selfId() || 'solo';
  owner = isGuest() ? hostOf() : local;
  seats = isGuest() ? [] : [{ id: local, name: session.tag || 'You' }];
  state = { seats };
  if (isGuest()) request('sit');
  else if (!isHost()) master = deal(seats);
  retry = performance.now();
  if (!isGuest()) publish();
  else refresh(state);
}

export function leave(): void {
  if (!sitting) return;
  if (owner !== local) request('leave');
  else for (const s of seats.slice(1)) sendPeer({ t: 'watchBoard', closed: true }, s.id);
  sitting = false;
  master = undefined;
  seats = [];
  state = { seats };
}

export function start(): void {
  if (owner !== local || !sitting || (master && !master.result)) return;
  if (isHost() && seats.length < 2) return;
  master = deal(seats);
  publish();
}

export function move(m: Move): void {
  if (!state.game || actor(state.game) !== mySeat()) return;
  if (master) {
    if (play(master, local, state.game.revision, m)) publish();
  } else request('move', m);
}

function remove(id: string): void {
  if (!seats.some(s => s.id === id)) return;
  seats = seats.filter(s => s.id !== id);
  master = undefined;
  publish();
}

/** The guest accepts a view only from the room host. Bound even display-only strings and check the projection. */
function valid(seats: Seat[], game?: View): boolean {
  if (!Array.isArray(seats) || seats.length > 4 || seats[0]?.id !== owner ||
      !seats.every(s => s && typeof s.id === 'string' && typeof s.name === 'string' && s.name.length <= 64)) return false;
  const seat = seats.findIndex(s => s.id === local);
  if (seat < 1) return false;
  if (!game) return true;
  if (!Array.isArray(game.cards) || game.cards.length !== SIDE ** 2 || !Array.isArray(game.history)
      || game.history.length > 12 || !game.history.every(line => typeof line === 'string' && line.length <= 48)
      || ![game.round, game.result, game.clue].every(s => typeof s === 'string' && s.length <= 64)
      || ![game.left, game.calls, game.count, game.last, game.revision].every(Number.isSafeInteger)
      || !['sun', 'moon'].includes(game.turn)) return false;
  game.seats = seats;
  return !!seats[actor(game)] && game.cards.every(c => c && typeof c.word === 'string' && /^[a-z]{1,10}$/.test(c.word)
    && typeof c.shown === 'boolean' && (c.shown || keeper(game, seat) ? !!c.seal && Object.hasOwn(SEALS, c.seal) : c.seal === undefined));
}

onMessages(['watchPlay', 'watchBoard'], (m, from, player) => {
  if (!sitting || !player) return;
  if (m.t === 'watchBoard' && isGuest() && from === owner && from === hostOf()) {
    const list = m.seats as Seat[], game = m.game as View | undefined;
    if (m.closed) state = { seats: [] };
    else if (valid(list, game)) state = { seats: list, game };
    else return;
    refresh(state);
  }
  if (m.t !== 'watchPlay' || !isHost() || owner !== local) return;
  if (m.kind === 'leave') return remove(from);
  if (!partnersInTavern().some(s => s.id === from)) return;
  if (m.kind === 'sit') {
    if (seats.some(s => s.id === from) || seats.length >= 4 || master && !master.result) return;
    master = undefined;
    seats = [...seats, { id: from, name: player.tag || player.cls.name }];
    publish();
  } else if (m.kind === 'move' && master && m.round === master.round && play(master, from, Number(m.revision), m.move as Move)) {
    publish();
  }
});

/** A late host, a player walking out, or a host handover must never strand a live deal. */
export function connected(): boolean {
  if ((selfId() || 'solo') !== local || (isGuest() ? hostOf() : local) !== owner) return false;
  if (performance.now() - retry < 1000) return true;
  retry = performance.now();
  if (isGuest() && !state.seats.length) request('sit');
  if (isHost()) {
    const here = partnersInTavern();
    for (const s of seats.slice(1)) if (!here.some(p => p.id === s.id)) remove(s.id);
  }
  return true;
}
