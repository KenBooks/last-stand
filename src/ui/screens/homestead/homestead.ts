// Every player may invite, independently of who hosts the game. The owner
// manages keys in Play together. At the door a guest chooses where to go.
import { sfx } from '../../../core/audio';
import { wasPressed } from '../../../core/input';
import { guests, invitations } from '../../../game/home';
import { enterRoom, roomHere } from '../../../game/rooms';
import { followHome, inviteHome } from '../../../net/homeVisits';
import { session } from '../../../net/session';
import { G } from '../../../state';
import { dialog } from '../../dialogs';
import { screen } from '../../screenKit';
import { drawModal } from '../../modalSheet';
import { HOME_SHEET } from './homesteadSheet';

const el = (id: string) => document.getElementById(id)!;
type Mode = 'door' | 'guests';
let mode: Mode | null = null;
let entries: string[] = [];
let last = '';
let waiting: typeof G.player | null = null;

export const homesteadOpen = (): boolean => !!mode;

export function closeHomestead(): void {
  if (!mode) return;
  mode = null;
  entries = [];
  if (waiting && G.mode === 'menu') waiting.idle = false;
  waiting = null;
  el('homestead').classList.add('hidden');
}

function pick(index: number): void {
  const id = entries[index];
  if (!mode || id === undefined) return;
  if (mode === 'door') {
    if (id && !invitations.has(id)) return;
    sfx.click();
    closeHomestead();
    enterRoom('records', id);
  } else if (session.peers.has(id)) {
    sfx.click();
    inviteHome(id, !guests.has(id));
    redraw();
  }
}

function redraw(): void {
  const door = mode === 'door';
  const list = el('home-rows');
  list.replaceChildren();
  entries.forEach((id, i) => {
    const own = !id, invited = guests.has(id);
    const name = door ? invitations.get(id)?.name : session.peers.get(id)?.tag;
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'home-row' + (own ? ' mine' : '') + (!door && invited ? ' invited' : '');
    row.disabled = !own && !name;
    row.innerHTML = '<span class="home-key"></span><span class="home-name"></span><span class="home-action"></span>';
    row.children[0].textContent = String(i + 1);
    row.children[1].textContent = own ? 'My Homestead' : name || 'Invitation ended';
    row.children[2].textContent = row.disabled ? '—' : door ? (own ? 'Enter' : 'Visit') : invited ? 'Revoke' : 'Invite';
    row.onclick = () => pick(i);
    list.append(row);
  });
}

function destinations(): string[] {
  const order = (id: string) => session.peers.get(id)?.slot ?? 4;
  const ids = mode === 'door' ? [...invitations.keys()] : [...session.peers.keys()];
  const sorted = ids.sort((a, b) => order(a) - order(b)).slice(0, 3);
  return mode === 'door' ? ['', ...sorted] : sorted;
}

export function showHomestead(which: Mode): void {
  mode = which;
  entries = destinations();
  if (!entries.length) { closeHomestead(); return; }
  const door = mode === 'door';
  if (door && !G.player.idle) {
    waiting = G.player;
    waiting.idle = true;
  }
  el('home-title').textContent = door ? 'Whose home will you enter?' : 'Invite guests';
  el('home-help').textContent = door
    ? 'Press a number or choose a name.'
    : 'Guests can see your records and displays until you revoke the invitation or either of you leaves the party.';
  el('homestead').querySelector('button.home-close')!.textContent = door ? 'Cancel' : 'Done';
  last = entries.join('|');
  redraw();
  el('homestead').classList.remove('hidden');
}

dialog({
  open: homesteadOpen, close: closeHomestead,
  keys() {
    for (let i = 0; i < entries.length; i++) if (wasPressed(String(i + 1)) || wasPressed('numpad' + (i + 1))) {
      pick(i);
      break;
    }
  },
});

screen({
  init() {
    drawModal('homestead', HOME_SHEET);
    const box = el('homestead');
    box.addEventListener('pointerdown', e => e.stopPropagation());
    box.querySelector<HTMLButtonElement>('.home-close')!.onclick = () => { sfx.click(); closeHomestead(); };
  },
  frame() {
    followHome();
    if (!mode) return;
    if (G.mode !== 'menu' || (mode === 'door' && roomHere())) { closeHomestead(); return; }
    const next = destinations();
    if (last === next.join('|')) return;
    last = next.join('|');
    // Never move a different house under a key already on screen.
    if (mode === 'door') {
      for (const id of next) if (!entries.includes(id) && entries.length < 4) entries.push(id);
    } else {
      if (!next.length) { closeHomestead(); return; }
      entries = next;
    }
    redraw();
  },
});
