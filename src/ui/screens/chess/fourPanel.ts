// Four-player uses the same kit cards and camera as a duel. Never route a
// cross-board pick through the 8x8 picker, even during a camera transition.
import { SIDES, label } from '../../../chess/four';
import { GHOST_LEVELS } from '../../../chess/ghost';
import { G } from '../../../state';
import { Vec3 } from '../../../engine/api/index.ts';
import { chessPartners, partnerName } from '../../../net/chessMatch';
import { createFour, fourAvailable, fourMatch, inviteFour, moveFour } from '../../../net/fourChess';
import { movingSide, fourPoint, pickFour, TINTS } from '../../../world/fourBoard';
import { chessTable, fourSeats } from '../../../world/chessTable';
import { hitBody } from './chessMarks';
import { menuAction, seatRow } from './chessMenu';
import { elementAt } from '../../kit/forward';

type Card = (name: string, what: string, colour: string | null, press: (() => void) | null, on?: boolean) => HTMLElement;
type Match = NonNullable<ReturnType<typeof fourMatch>>;

export function fourOptions(card: Card) {
  if (G.arena.room !== 'home' && G.arena.room !== 'tavern') return [];
  if (!fourSeats().length) return [menuAction(card('More room needed', 'In Furnish, move the table away from walls and furniture until four chairs appear.', null, null), 'teams')];
  if (!fourAvailable()) return [card('Table in use', 'Wait for this game to end.', null, null)];
  return [
    menuAction(card('Free-for-all', 'Last king standing wins', '#edb363', () => createFour(false)), 'solo'),
    menuAction(card('Teams of two', 'Sit opposite your ally · First mate wins', TINTS[1], () => createFour(true)), 'teams'),
  ];
}

export function fourStatus(t: Match) {
  const g = t.game;
  if (t.phase === 'invite') return partnerName(t.leader) + ' invited you to play.';
  if (t.phase === 'waiting') return 'Waiting for ' + partnerName(t.leader) + ' to start…';
  if (t.phase === 'lobby') {
    if (t.invited.size) return 'Waiting for replies…';
    if (t.players.every(Boolean)) return 'All four seats are filled.';
    return chessPartners().length ? 'Invite friends · Wisps fill open seats' : 'Wisps fill open seats.';
  }
  if (g.over) return g.winner === null ? 'Draw' : g.teams
    ? SIDES[g.winner] + ' and ' + SIDES[g.winner + 2] + ' win!'
    : SIDES[g.winner] + ' wins!';
  const moving = movingSide(g);
  if (moving != null) return SIDES[moving] + ' moving…';
  return (g.turn === t.mine ? 'Your move' : SIDES[g.turn] + ' to move') + (g.check(g.turn) ? ' · Check!' : '');
}
export function fourHint(t: Match) {
  const m = t.game.last;
  if (m) return SIDES[t.game.board[m.to]?.side ?? 0] + '   ' + label(m.from) + ' → ' + label(m.to);
  return t.game.teams ? 'Opposite seats are allies · First mate wins · Unrated' : 'Last king standing · No stakes or rating changes';
}
export function fourCards(t: Match, card: Card) {
  if (t.mine < 0) return [];
  const g = t.game;
  const rows: HTMLElement[] = t.players.map((id, i) => {
    const wisp = t.phase === 'play' ? 'Wisp · ' + GHOST_LEVELS[t.level].difficulty : 'Wisp';
    const status = g.out.has(i) ? 'Out' : t.mine === i ? 'You' : id ? partnerName(id) : wisp;
    const active = t.phase === 'play' && !g.over && i === (movingSide(g) ?? g.turn);
    const team = g.teams ? i % 2 === t.mine % 2 ? 'Ally' : 'Rival' : '';
    return seatRow(TINTS[i], SIDES[i], status, active ? 'Move' : i === t.mine ? '' : team, active);
  });
  if (t.phase === 'lobby') {
    const full = t.invited.size >= t.players.filter(p => !p).length;
    for (const { id } of chessPartners()) {
      if (t.players.includes(id)) continue;
      const sent = t.invited.has(id);
      rows.unshift(menuAction(card(partnerName(id), sent ? 'Invited' : 'Invite to the table', null, sent || full ? null : () => inviteFour(id)), 'friends'));
    }
  }
  return rows;
}

export let selectedFour = -1;
let pointer = -1;
export function clearFour() { selectedFour = pointer = -1; }
function squareAt(e: PointerEvent) {
  if (elementAt(e.clientX, e.clientY)) return -1;
  const x = 2 * e.clientX / innerWidth - 1, y = 1 - 2 * e.clientY / innerHeight;
  const eye = new Vec3(x, y, -1).unproject(G.camera), far = new Vec3(x, y, 1).unproject(G.camera);
  const dir = far.clone().sub(eye).normalize(), table = chessTable()!;
  let best = -1, distance = Infinity;
  // At seat height the crown often projects over the next rank.
  fourMatch()!.game.board.forEach((p, at) => {
    if (!p) return;
    const foot = table.board.localToWorld(fourPoint(at));
    const t = hitBody(eye, dir, foot, table.heights[p.kind] * .82, .01);
    if (t !== null && t < distance) { best = at; distance = t; }
  });
  return best >= 0 ? best : pickFour(eye, far);
}
export function listenFour() {
  addEventListener('pointerdown', e => {
    const t = fourMatch();
    if (!t || t.phase !== 'play' || t.game.over || t.game.turn !== t.mine || movingSide(t.game) != null || !G.player.sitting.sat ||
        e.button !== 0 || !(e.target instanceof HTMLCanvasElement) || elementAt(e.clientX, e.clientY)) return;
    const at = squareAt(e);
    if (selectedFour >= 0 && t.game.legal(selectedFour).some(m => m.to === at)) {
      moveFour(selectedFour, at);
      clearFour();
    } else {
      selectedFour = at !== selectedFour && t.game.board[at]?.side === t.mine ? at : -1;
      pointer = selectedFour < 0 ? -1 : e.pointerId;
    }
  }, true);
  addEventListener('pointerup', e => {
    if (pointer !== e.pointerId) return;
    pointer = -1;
    const at = squareAt(e);
    if (at === selectedFour) return;
    if (fourMatch()?.game.legal(selectedFour).some(m => m.to === at)) moveFour(selectedFour, at);
    clearFour();
  }, true);
  addEventListener('pointercancel', e => { if (pointer === e.pointerId) clearFour(); }, true);
}
