// The round table beside the hearth, a dialog so Escape and walking away both give back the camera.
import { G } from '../../../state';
import { stageCamera } from '../../../core/renderer';
import { villageUse } from '../../../game/villageUses';
import { isGuest, isHost } from '../../../net/role';
import { DAWN, GOAL, SEALS, SIDE } from '../../../data/wordwatch';
import { dialog } from '../../dialogs';
import { aboveKeyboard } from '../../aboveKeyboard';
import { drawModal } from '../../modalSheet';
import { screen } from '../../screenKit';
import { scrollToTop } from '../../kit/drawn';
import { WORDWATCH } from './sheet';
import { actor, keeper, legalClue, rivals, score, type View } from './rules';
import { connected, leave, move, mySeat, seated, sit, start, type Table } from './table';
import { animateCards, focusTable, hoverCard, showCards } from './board';

const rules = [
  'Seats',
  'Meet at this table in a party. The host deals and gives Sun clues. The first guest reads for Sun. With three players the two readers alternate clues. Alone, the Wisp gives you clues.',
  'With four, the second guest gives Moon clues and the last reads for Moon. Sun opens. Leaving breaks up the deal.',
  'The watch',
  'Find all eight of your seals. In practice and co-op you have six clues before dawn. In pairs, race the other guild with no time limit.',
  'Only keepers see the key. Give one word about the meanings of one to four cards, never a word on the table. For example, Orchard × 2 could mean Apple and Pear. Tap the number to change it.',
  'Turning a card',
  'Tap a word to reveal it. Keep picking your seals up to the clue number or stop after a hit. Fog ends your turn. An enemy seal scores for them and ends your turn.',
  'The first Crow ends a turn. Reveal the second and your side loses, even if the other side turned the first.',
];
const el = <T extends HTMLElement = HTMLElement>(name: string) => document.querySelector<T>('#wordwatch .ww-' + name)!;
const toggle = (name: string, on: boolean) => el(name).classList.toggle('hidden', !on);
const label = (name: string, value: string) => { el(name).textContent = value; };
const word = () => el<HTMLInputElement>('word');
const short = (name: string) => Array.from(name).slice(0, 12).join('');
let shown: Table = { seats: [] }, count = 1, panel = '';
const myTurn = (v: View) => !v.result && actor(v) === mySeat();

function details(name: string): void {
  panel = name;
  toggle('cover', !!panel);
  if (!panel) return;
  label('heading', name);
  const v = shown.game;
  const names = shown.seats.map((s, i) => {
    const role = shown.seats.length < 2 ? 'Reader' : i === 0 || i === 2 && shown.seats.length === 4 ? 'Keeper' : 'Reader';
    return (i >= 2 && shown.seats.length === 4 ? 'Moon' : 'Sun') + ' · ' + role + '    ' + s.name + (i === mySeat() ? ' (you)' : '');
  });
  const lines = name === 'Rules' ? rules : [...names, 'Recent plays', ...(v?.history.length ? v.history : ['No cards played yet.'])];
  el('info').replaceChildren(...lines.map(line => {
    const row = document.createElement('div');
    if (line.length < 20) row.className = 'ww-ink';
    row.textContent = line;
    return row;
  }));
  scrollToTop(el('sheet'));
}

function update(t: Table): void {
  const v = t.game, before = shown.game;
  shown = t;
  showCards(v);
  if (!v || !before) focusTable();
  const clue = !!v && myTurn(v) && !v.left;
  document.getElementById('wordwatch')!.classList.remove('typing');
  toggle('grid', !!v);
  toggle('word', clue);
  toggle('number', clue);
  toggle('hint', !clue);
  word().value = '';
  count = 1;
  label('number', '× 1');
  const deal = !isGuest() && (!isHost() || t.seats.length > 1);
  toggle('go', !v || v.result ? deal : clue || myTurn(v) && v.left < v.count);
  label('go', !v ? 'Deal' : v.result ? 'Again' : clue ? 'Give clue' : 'Stop');
  if (!v) {
    label('score', 'Ember & Oak   ·   ' + t.seats.length + ' / 4 seated');
    label('turn', !t.seats.length ? 'Waiting for the host at this table' :
      t.seats.length === 4 ? 'Sun and Moon · Two pairs' : 'Co-operative watch');
    label('hint', deal ? 'Open Log to see seats' : isGuest() ? 'Host deals' : 'Invite your party to sit');
  } else {
    const who = myTurn(v) ? 'You' : short(t.seats[actor(v)].name);
    const sun = 'Sun ' + score(v, 'sun') + '/' + GOAL;
    const other = rivals(v) ? 'Moon ' + score(v, 'moon') + '/' + GOAL : 'Clue ' + v.calls + '/' + DAWN;
    label('score', sun + '     ·     ' + other + '     ·     Crows ' + score(v, 'crow') + '/2');
    label('turn', v.result || (v.left ? SEALS[v.turn] + '    ·    ' + v.clue.toUpperCase() + '  ×  ' + v.count :
      SEALS[v.turn] + '    ·    ' + (clue ? 'Give a clue' : who + ' is thinking')));
    label('hint', v.result ? 'Watch ended' : v.left ? (myTurn(v) ? 'Pick a word' : who + ' to read') + '  ·  ' + v.left + ' left' :
      keeper(v, mySeat()) ? 'Keep your key secret' : 'Wait for the clue');
    document.querySelectorAll<HTMLButtonElement>('#wordwatch .ww-card').forEach((button, i) => {
      const c = v.cards[i];
      button.setAttribute('aria-label', c.word + (c.seal ? ', ' + SEALS[c.seal] : '') + (c.shown ? ', revealed' : ''));
      button.disabled = !myTurn(v) || !v.left || c.shown;
    });
  }
  if (panel === 'Log') details(panel);
}

function submit(): void {
  const v = shown.game;
  if (!v || v.result) return start();
  if (!myTurn(v)) return;
  if (v.left) return move({ kind: 'pass' });
  const value = word().value.trim();
  if (!legalClue(v, value)) {
    label('turn', 'Use one new word · A–Z only');
    return;
  }
  word().blur();
  move({ kind: 'clue', word: value, count });
}

function open(): void {
  if (seated()) return;
  document.getElementById('wordwatch')!.classList.remove('hidden');
  sit(update);
}

function close(): void {
  if (!seated()) return;
  leave();
  details('');
  showCards();
  shown = { seats: [] };
  word().blur();
  document.getElementById('wordwatch')!.classList.add('hidden');
  for (const card of el('grid').querySelectorAll('button')) card.removeAttribute('aria-label');
  el('info').replaceChildren();
  stageCamera(null);
}

function init(): void {
  for (let row = 0; row < SIDE; row++) {
    const line = document.createElement('div');
    line.className = 'ww-line';
    for (let col = 0; col < SIDE; col++) {
      const index = row * SIDE + col;
      const b = document.createElement('button');
      b.className = 'ww-card';
      b.addEventListener('click', () => { if (!panel) move({ kind: 'pick', index }); });
      b.addEventListener('mouseenter', () => { if (!b.disabled) hoverCard(index); });
      b.addEventListener('mouseleave', () => hoverCard(-1));
      line.append(b);
    }
    el('grid').append(line);
  }
  el('rules').onclick = () => details('Rules');
  el('book').onclick = () => details('Log');
  el('back').onclick = () => details('');
  el('go').onclick = submit;
  el('number').onclick = () => { count = count % 4 + 1; label('number', '× ' + count); };
  word().onkeydown = e => {
    if (e.key === 'Enter') { e.preventDefault(); submit(); }
    if (e.key !== 'Escape') e.stopPropagation();
  };
  el('leave').onclick = close;
  aboveKeyboard(document.getElementById('wordwatch')!, word());
  window.addEventListener('resize', () => { if (seated()) focusTable(); });
  drawModal('wordwatch', WORDWATCH);
}

villageUse('wordwatch', { use: open, shows: seated, leave: close });
dialog({ open: seated, close: () => panel ? details('') : close() });
screen({ init, frame() {
  if (!seated()) return;
  if (G.mode !== 'menu' || G.arena.room !== 'tavern' || !connected()) close();
  else animateCards();
} });
