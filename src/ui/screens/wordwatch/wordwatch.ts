// The round table beside the hearth, a dialog so Escape and walking away both give back the camera.
import { seatSpot } from '../../../world/seats';
import { BREW_IDS, BREWS, TABLES, type BrewId } from '../../../data/tavern';
import { drinkChoice } from '../../../game/drinkChoice';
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
import { host, locked, myPlace, ready, connected, leave, move, mySeat, seated, sit, start, type Table } from './table';
import { watchSounds } from '../../../core/sounds/wordwatch';
import { instructions, jobs, seatChoices, standings } from './panels';
import { clearTable, grid, type Perspective, looking, setLook, turnView, dealing, animateCards, focusTable, hoverCard, showCards } from './board';

const el = <T extends HTMLElement = HTMLElement>(name: string) => document.querySelector<T>('#wordwatch .ww-' + name)!;
const toggle = (name: string, on: boolean) => el(name).classList.toggle('hidden', !on);
const label = (name: string, value: string) => { el(name).textContent = value; };
const word = () => el<HTMLInputElement>('word');
const short = (name: string) => Array.from(name).slice(0, 12).join('');
let shown: Table = { seats: [] }, count = 1, panel = '';
const myTurn = (v: View) => !v.result && actor(v) === mySeat();

let order: BrewId | undefined, orderedAt = 0, collectedAt = 0;
function sitOnStool(): void {
  const me = myPlace();
  if (!me || G.player.sitting.guided) return;
  const t = TABLES.partyTable;
  const seats = G.arena.rooms.tavern.seats.filter(s => s.entry && Math.abs(Math.hypot(s.ax - t.x, s.az - t.z) - 1.09) < 0.02);
  const spot = seats[me.chair] && seatSpot(seats[me.chair], t.x, t.z, G.player.radius);
  if (spot) {
    G.player.walkTo = null;
    G.player.sitting.takeSeat(G.player, spot);
  }
}

function drinks(): void {
  if (order) return;
  el('orders').replaceChildren(...BREW_IDS.map(brew => {
    const b = document.createElement('button');
    b.className = 'ww-button ww-order';
    b.textContent = BREWS[brew].def.name + '   ·   ' + BREWS[brew].gives;
    b.onclick = () => {
      if (order || !G.arena.rooms.tavern.serveAle?.(G.player, brew)) {
        label('panel-title', 'Bertram is away');
        return;
      }
      order = brew;
      orderedAt = performance.now();
      collectedAt = 0;
      label('drinks', 'Pouring…');
      details('');
    };
    return b;
  }));
}
function service(): void {
  if (!order) return;
  const now = performance.now();
  if (drinkChoice.shown) {
    drinkChoice.choose('drink');
    clearOrder();
  } else if (now - orderedAt > 90000) clearOrder();
  else if (now - collectedAt > 1500 && G.arena.rooms.tavern.tavern?.().collectOrder(order)) {
    collectedAt = now;
    label('drinks', 'Served');
  }
}
function clearOrder(): void { order = undefined; label('drinks', 'Drinks'); }
function exitSeat(): void {
  if (locked() && (isHost() || isGuest())) details('End this deal?');
  else close();
}

const views = { board: 'board', angle: 'angle', look: 'room' } as const;
function syncView(): void {
  const playing = !!shown.game, free = looking();
  toggle('brand', innerWidth >= 830 && innerHeight >= 480);
  toggle('grid', playing && !free);
  toggle('seats', !playing && !free && !locked());
  toggle('wings', playing && !free && innerWidth - grid().w > 280 && innerHeight >= 490);
  toggle('resume', free);
  toggle('play', !free);
  toggle('kicker', innerHeight > 560);
}
function chooseView(view: Perspective): void {
  hoverCard(-1);
  setLook(view);
  for (const [name, mode] of Object.entries(views)) {
    el(name).classList.toggle('active', mode === view);
    el(name).setAttribute('aria-pressed', String(mode === view));
  }
  syncView();
}
function cameraControls(): void {
  for (const [name, mode] of Object.entries(views)) el(name).onclick = () => chooseView(mode);
  el('resume').onclick = () => chooseView('board');
  let drag: { x: number; y: number } | undefined;
  addEventListener('pointerdown', e => {
    if (!seated() || panel || !looking() || e.clientY < innerHeight * 0.16 || e.clientY > innerHeight * 0.84) return;
    drag = { x: e.clientX, y: e.clientY };
  }, true);
  addEventListener('pointermove', e => {
    if (!drag || !seated() || panel || !looking()) return;
    turnView(e.clientX - drag.x, e.clientY - drag.y);
    drag = { x: e.clientX, y: e.clientY };
  }, true);
  for (const event of ['pointerup', 'pointercancel', 'blur']) addEventListener(event, () => { drag = undefined; }, true);
  addEventListener('wheel', e => {
    if (!seated() || panel || !looking()) return;
    e.preventDefault();
    e.stopPropagation();
    turnView(0, 0, e.deltaY);
  }, { capture: true, passive: false });
}

function details(name: string): void {
  if (name && panel !== name) watchSounds.turn();
  panel = name;
  toggle('cover', !!panel);
  if (!panel) return;
  label('panel-title', name);
  toggle('end', name === 'End this deal?');
  toggle('orders', name === 'Drinks' && !order);
  toggle('tabs', name === 'Rules');
  if (name === 'Rules') return instructions();
  if (name === 'Drinks') drinks();
  const v = shown.game;
  const names = shown.seats.map(s => (shown.seats.length === 1 ? 'Reader' : jobs(shown.seats.length)[s.role] ?? 'Choosing')
    + '    ·    ' + s.name + (s.id === myPlace()?.id ? ' (you)' : ''));
  const lines = name === 'End this deal?' ? ['Leaving ends this round for everyone. You can stay and finish the watch.']
    : name === 'Drinks' ? [order ? 'Bertram has your order. Your drink will arrive at your seat.' : 'Order a free brew for your next run. You drink it here when it arrives.']
    : ['At the table', ...names, 'Recent plays', ...(v?.history.length ? v.history : ['No cards played yet.'])];
  el('info').replaceChildren(...lines.map(line => {
    const row = document.createElement('div');
    row.className = line === 'Recent plays' || line === 'At the table' ? 'ww-ink' : 'ww-copy';
    row.textContent = line;
    return row;
  }));
  scrollToTop(el('paper'));
}

function update(t: Table): void {
  const v = t.game, before = shown.game;
  shown = t;
  showCards(v);
  if (!v || !before) focusTable();
  sitOnStool();
  if (v) standings(v);
  if (!v) {
    for (const card of el('grid').querySelectorAll('button')) card.removeAttribute('aria-label');
    seatChoices(t);
  }
  const clue = !!v && myTurn(v) && !v.left;
  document.getElementById('wordwatch')!.classList.remove('typing');
  syncView();
  toggle('word', clue);
  toggle('number', clue);
  toggle('hint', !clue);
  word().value = '';
  count = 1;
  label('number', '× 1');
  const deal = host() && (!isHost() || ready(t.seats)) && !locked();
  toggle('go', !v || v.result ? deal : clue || myTurn(v) && v.left < v.count);
  label('go', !v ? 'Deal' : v.result ? isHost() ? 'Roles' : 'Again' : clue ? 'Give clue' : 'Stop');
  if (!v) {
    label('score', 'Ember & Oak   ·   ' + t.seats.length + ' / 4 seated');
    label('turn', !t.seats.length ? 'Waiting for the host at this table' :
      locked() ? 'Shuffling the deck…' : t.seats.length === 4 ? 'Sun and Moon · Two pairs' : 'Co-operative watch');
    label('hint', deal ? 'Ready to play' : isGuest() ? 'Host deals' : 'Waiting for players');
  } else {
    el('turn').classList.toggle('moon', v.turn === 'moon');
    el('turn').classList.toggle('sun', v.turn === 'sun');
    const who = myTurn(v) ? 'You' : short(v.seats[actor(v)].name);
    const sun = 'Sun ' + score(v, 'sun') + '/' + GOAL;
    const other = rivals(v) ? 'Moon ' + score(v, 'moon') + '/' + GOAL : 'Clue ' + v.calls + '/' + DAWN;
    const role = t.seats.length > 1 ? jobs(t.seats.length)[mySeat()] : 'Reader';
    label('score', role + '    ·    ' + sun + '    ·    ' + other + '    ·    Crows ' + score(v, 'crow') + '/2');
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
  if (G.player.sitting.guided) G.player.sitting.stand();
  clearOrder();
  if (looking()) chooseView('board');
  clearTable(false);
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
      b.addEventListener('click', () => { if (!panel && !dealing() && !looking()) move({ kind: 'pick', index }); });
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
  el('leave').onclick = exitSeat;
  el('end').onclick = close;
  el('drinks').onclick = () => details('Drinks');
  cameraControls();
  aboveKeyboard(document.getElementById('wordwatch')!, word());
  window.addEventListener('resize', () => { if (seated()) { focusTable(); syncView(); } });
  drawModal('wordwatch', WORDWATCH);
}

villageUse('wordwatch', { use: open, shows: seated, leave: close });
dialog({ open: seated, close: () => panel ? details('') : exitSeat() });
screen({ init, frame() {
  if (!seated()) return;
  if (G.mode !== 'menu' || G.arena.room !== 'tavern' || !connected()) close();
  else {
    sitOnStool();
    service();
    clearTable(true);
    animateCards();
  }
} });
