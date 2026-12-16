// Public information only. Seat choices describe the two jobs before anyone receives a key.
import { GOAL, DAWN } from '../../../data/wordwatch';
import { score, rivals, type View } from './rules';
import { claim, myPlace, ready, type Table } from './table';
import { watchSounds } from '../../../core/sounds/wordwatch';
import { scrollToTop } from '../../kit/drawn';

export const jobs = (n: number) => n === 4 ? ['Sun keeper', 'Sun reader', 'Moon keeper', 'Moon reader']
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
  root('seats').querySelector('.ww-heading')!.textContent = n < 2 ? 'Gather your party' : 'Choose your role';
  if (n < 2) {
    teams.append(line('copy', n ? 'Invite your party to use this table. Two or three players work together. Four play in pairs.'
      : 'Waiting for your host to open the hearth table.'));
  } else for (const side of n === 4 ? ['sun', 'moon'] : ['sun']) {
    const team = line('team ' + side);
    const title = line('team-head');
    title.append(badge(side), line('team-name', side === 'sun' ? 'Sun' : 'Moon'));
    team.append(title);
    for (const i of n === 4 ? (side === 'sun' ? [0, 1] : [2, 3]) : seats.map((_, i) => i)) {
      const gives = i === 0 || n === 4 && i === 2;
      const taken = seats.find(s => s.role === i), mine = taken && taken.id === me?.id;
      const button = document.createElement('button');
      button.className = 'ww-role' + (mine ? ' mine' : taken ? ' occupied' : '');
      button.disabled = !!taken && !mine;
      const action = mine ? 'Yours  ·  Release' : taken ? Array.from(taken.name).slice(0, 12).join('') : 'Choose';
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
  const pair = (i: number) => v.seats.slice(i, i + 2).map(s => Array.from(s.name).slice(0, 11).join('')).join('  /  ');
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
    ['Find eight seals', 'There are 25 word cards. Find all eight Suns before the sixth clue runs out. With four players, Sun and Moon race to eight instead. Sun goes first.'],
    ['1    Keeper gives a clue', 'Only keepers see the hidden seals. Link one to four of your words with one clue. Tap the number to say how many cards fit. Never use a word on the board.'],
    ['2    Reader makes a pick', 'Tap a card to reveal it. A match scores a point. Keep picking up to the clue number, or stop after a hit. A miss ends the turn.'],
    ['Try this clue', 'Orchard × 2 could mean APPLE and PEAR. Find APPLE first, then risk a second pick or stop.']],
  ['Seals',
    ['Sun', 'A Sun scores for Sun, whoever picks it. Finding the eighth wins immediately.'],
    ['Moon', 'Only in a four-player race. Picking a rival seal gives them a point and ends your turn.'],
    ['Fog', 'No points. The turn ends and the next keeper gives a new clue.'],
    ['Crow', 'The first Crow ends the turn. The side that reveals the second loses the game, even if the other side found the first.']],
  ['Seats & views',
    ['Solo and co-op', 'Alone, you read clues from the Wisp. With two, choose a keeper and a reader. A third player takes alternate clues as the second reader.'],
    ['Two teams of two', 'Choose a keeper and a reader for each team. The host can play either role. Only people who join this table play. Leaving ends the deal.'],
    ['Board, Tilt and Room', 'Pick words in Board. In Tilt or Room, drag to orbit and scroll to zoom. Return to Board to make a pick.'],
    ['At the table', 'Log lists the players and recent turns. Drinks orders a brew from Bertram. Your hero drinks it at the table.']],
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
