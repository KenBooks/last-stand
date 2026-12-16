// Public information only. Seat choices describe the two jobs before anyone receives a key.
import { GOAL, DAWN } from '../../../data/wordwatch';
import { roleAt, score, rivals, type View } from './rules';
import { capacity, host, resizeTable, claim, myPlace, ready, type Table } from './table';
import { watchSounds } from '../../../core/sounds/wordwatch';
import { scrollToTop } from '../../kit/drawn';

export const jobs = (n: number) => n >= 4 ? ['Sun keeper', 'Sun reader', 'Moon keeper', 'Moon reader']
  : ['Sun keeper', 'Sun reader', 'Second reader'];
const root = (name: string) => document.querySelector<HTMLElement>('#wordwatch .ww-' + name)!;
function line(cls: string, text = ''): HTMLDivElement {
  const d = document.createElement('div');
  d.className = 'ww-' + cls;
  d.textContent = text;
  return d;
}
function badge(mark: string) {
  const icon = line('badge');
  icon.dataset.mark = mark;
  return icon;
}

export function seatChoices({ seats }: Table): void {
  const n = seats.length, teams = root('roles'), me = myPlace();
  teams.replaceChildren();
  const limits = root('limits');
  limits.classList.toggle('hidden', !host());
  limits.replaceChildren(line('claim', 'Seats'), ...[4, 5, 6, 7, 8].map(max => {
    const b = document.createElement('button');
    b.className = 'ww-button ww-limit' + (capacity() === max ? ' active' : '');
    b.textContent = String(max);
    b.disabled = max < n;
    b.onclick = () => {
      if (!resizeTable(max)) root('ready').textContent = 'Choose a larger room at the campfire. Extra seats need the updated relay.';
    };
    return b;
  }));
  root('seats').querySelector('.ww-heading')!.textContent = n < 2 ? 'Gather your party' : 'Choose your role';
  if (n < 2) {
    teams.append(line('copy', n ? 'Invite your party to use this table. Two or three players work together. Four or more play in two teams.'
      : 'Waiting for your host to open the hearth table.'));
  } else for (const side of n >= 4 ? ['sun', 'moon'] : ['sun']) {
    const team = line('team ' + side);
    const title = line('team-head');
    title.append(badge(side), line('team-name', side === 'sun' ? 'Sun' : 'Moon'));
    team.append(title);
    for (const i of n >= 4 ? (side === 'sun' ? [0, 1] : [2, 3]) : seats.map((_, i) => i)) {
      const gives = i === 0 || n >= 4 && i === 2;
      const taken = seats.filter(s => s.role === i), mine = taken.some(s => s.id === me?.id);
      const full = taken.length >= (n > 4 ? 2 : 1);
      const button = document.createElement('button');
      button.className = 'ww-role' + (mine ? ' mine' : full ? ' occupied' : '');
      button.disabled = full && !mine;
      const names = taken.map(s => s.id === me?.id ? 'You' : Array.from(s.name).slice(0, 10).join('')).join(' + ');
      const action = [names, mine ? 'Release' : full ? '' : names ? 'Join' : 'Choose'].filter(Boolean).join('  ·  ');
      const job = gives ? 'Keeper' : n === 3 ? 'Reader ' + i : 'Reader';
      button.setAttribute('aria-label', jobs(n)[i] + ' · ' + action);
      button.append(line('job', job), line('task', gives ? 'See the key and give clues' : 'Use clues to pick cards'), line('claim', action));
      button.onclick = () => { watchSounds.seat(); claim(i); };
      team.append(button);
    }
    teams.append(team);
  }
  root('ready').textContent = ready(seats) ? 'Everyone has a role. The host can deal.'
    : n < 2 ? 'Seats fill as players arrive' : n === 3 ? 'Readers take turns with each new clue.'
    : 'Choose an open role to switch. Tap yours to release it.';
}

export function standings(v: View): void {
  const race = rivals(v);
  const pair = (i: number) => v.seats.filter((_, j) => Math.floor(roleAt(v.seats, j) / 2) === i / 2).map(s => Array.from(s.name).slice(0, 9).join('')).join('  /  ');
  root('gold').textContent = race ? pair(0) : 'Seals found';
  root('blue').textContent = race ? pair(2) : 'Before dawn';
  root('rival').textContent = race ? 'MOON' : 'CLUES';
  for (const [i, panel] of Array.from(root('wings').children).entries()) {
    const count = i ? race ? score(v, 'moon') : DAWN - v.calls : score(v, 'sun');
    const total = i && !race ? DAWN : GOAL;
    panel.querySelector('.ww-total')!.textContent = count + ' / ' + total;
    panel.classList.toggle('lit', race && v.turn === (i ? 'moon' : 'sun'));
    panel.querySelector('.ww-track')!.replaceChildren(...Array.from({ length: total }, (_, k) => line(k < count ? 'pip on' : 'pip')));
  }
}

const chapters = [
  ['How to play',
    ['Find eight seals', 'There are 25 word cards. Find all eight Suns before the sixth clue runs out. With four or more players, Sun and Moon race to eight instead. Sun goes first.'],
    ['1    Keeper gives a clue', 'Only keepers see the hidden seals. Link one to four of your words with one clue. Tap the number to say how many cards fit. Never use a word on the board.'],
    ['2    Reader makes a pick', 'Tap a card to reveal it. A match scores a point. Keep picking up to the clue number, or stop after a hit. A miss ends the turn.'],
    ['Try this clue', 'Orchard × 2 could mean APPLE and PEAR. Find APPLE first, then risk a second pick or stop.']],
  ['Seals',
    ['Sun', 'A Sun scores for Sun, whoever picks it. Finding the eighth wins immediately.'],
    ['Moon', 'Only in a team race. Picking a rival seal gives them a point and ends your turn.'],
    ['Fog', 'No points. The turn ends and the next keeper gives a new clue.'],
    ['Crow', 'The first Crow ends the turn. The side that reveals the second loses the game, even if the other side found the first.']],
  ['Seats & views',
    ['Solo and co-op', 'Alone, you read clues from the Wisp. With two, choose a keeper and a reader. A third player takes alternate clues as the second reader.'],
    ['Four to eight players', 'The host sets the seat limit. Each team needs a keeper and a reader. Up to two can share each job and take turns on alternate clues. Leaving ends the deal.'],
    ['Board, Tilt and Room', 'Pick words in Board. In Tilt or Room, drag to orbit and scroll to zoom. Return to Board to make a pick.'],
    ['At the table', 'Log lists the players and recent turns. Order a free brew from Bertram or use Emotes to wave, clap or cheer. See your hero in Room view.']],
] as const;

export function instructions(index = 0): void {
  const tabs = root('tabs'), info = root('info');
  tabs.replaceChildren(...chapters.map(([name], n) => {
    const b = document.createElement('button');
    b.className = 'ww-button' + (n === index ? ' active' : '');
    b.textContent = name;
    b.setAttribute('aria-pressed', String(n === index));
    b.onclick = () => { watchSounds.turn(); instructions(n); };
    return b;
  }));
  info.replaceChildren(...chapters[index].slice(1).map(entry => {
    const [title, copy] = entry;
    const row = line('lesson' + (title === 'Try this clue' ? ' example' : ''));
    const body = line('lesson-text');
    body.append(line('ink', title), line('copy', copy));
    if (index === 1) row.append(badge(title.toLowerCase()));
    row.append(body);
    return row;
  }));
  scrollToTop(root('paper'));
}
