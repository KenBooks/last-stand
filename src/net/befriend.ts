// Asking a partner in the room to be friends, from his card in Play together (from play: "possible to add as a friend
// while in a party, currently no way (need to leave the room)": a friend was added by a code typed in the Friends tab,
// which a room's view has none of). The ask goes straight to his game (`ctl` `fr?`) with the asker's friend code, so
// a code is given only by its owner's own click, and his game shows Accept and Decline on the asker's card. Accept
// asks the service to be friends by that code and sends his own back (`fry`), and the asker's game asks by it in turn:
// both asked, the service makes them friends at once (server/saves/friends.mjs). Decline, or a partner signed out of
// cloud saves, says why (`frn`). Friends are an account's: nothing here has a gameplay effect.
import * as api from '../loot/cloudApi';
import { signedIn } from '../loot/cloud';
import { friendsView, refreshFriends } from './friends';
import { onMessages } from './messages';
import { sendPeer } from './session';

/** Where an ask between this game and a partner's stands: we asked him, or he asked us (his code kept to answer). */
type Ask = { phase: 'asked' } | { phase: 'asks'; code: string };

/** the asks under way, by the partner's id in the room */
const asks = new Map<string, Ask>();
/** what the last answer said, by the partner's id ('' none) */
const notes = new Map<string, string>();
const listeners = new Set<() => void>();
const changed = (): void => { for (const fn of listeners) fn(); };

/** why a partner's game said no, as the asker is told it */
const WHY: Record<string, string> = {
  declined: 'Not now, they said.',
  'signed-out': 'They aren\'t signed in to cloud saves, which friends need.',
  failed: 'Their game couldn\'t reach the friends list.',
};

/** Calls `fn` whenever an ask changes. */
export function onBefriend(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** The ask with partner `id`: 'asked' (we wait for his answer), 'asks' (he waits for ours), or null. */
export const befriendPhase = (id: string): Ask['phase'] | null => asks.get(id)?.phase ?? null;
/** The partners whose ask waits for our answer, the first first. */
export const befriendAsking = (): string[] =>
  [...asks].flatMap(([id, ask]) => (ask.phase === 'asks' ? [id] : []));
/** What the last answer from partner `id` said ('' nothing). */
export const befriendNote = (id: string): string => notes.get(id) ?? '';

/** Asks partner `id` to be friends: our code to his game. Signed out, there's no code to give. */
export function askBefriend(id: string): void {
  const code = friendsView()?.code;
  if (!code || asks.has(id)) return;
  asks.set(id, { phase: 'asked' });
  notes.delete(id);
  sendPeer({ t: 'fr?', code }, id);
  changed();
}

/** Our answer to partner `id`'s ask: yes asks the service by his code and sends ours back. */
export async function answerBefriend(id: string, yes: boolean): Promise<void> {
  const ask = asks.get(id);
  if (ask?.phase !== 'asks') return;
  asks.delete(id);
  const code = friendsView()?.code;
  if (!yes || !code) {
    sendPeer({ t: 'frn', why: yes ? 'signed-out' : 'declined' }, id);
    changed();
    return;
  }
  try {
    await api.askFriend(ask.code);
    sendPeer({ t: 'fry', code }, id);
    notes.set(id, 'Friends once their game answers.');
  } catch {
    sendPeer({ t: 'frn', why: 'failed' }, id);
    notes.set(id, 'The friends list couldn\'t be reached.');
  }
  void refreshFriends(true);
  changed();
}

/** A code as a partner's game sends it: a short string, or nothing. */
const codeOf = (raw: unknown): string | null => (typeof raw === 'string' && raw.length <= 24 ? raw : null);

// (a partner's ask, his yes with his code, and his no)
onMessages(['fr?', 'fry', 'frn'], (m, from) => {
  if (m.t === 'fr?') {
    const code = codeOf(m.code);
    if (!code) return;
    if (!signedIn() || !friendsView()) {
      sendPeer({ t: 'frn', why: 'signed-out' }, from);
      return;
    }
    asks.set(from, { phase: 'asks', code });
  } else if (m.t === 'fry') {
    const code = codeOf(m.code);
    if (asks.get(from)?.phase !== 'asked' || !code) return;
    asks.delete(from);
    void api.askFriend(code).then(
      () => notes.set(from, 'Friends now.'),
      () => notes.set(from, 'The friends list couldn\'t be reached.'),
    ).then(() => refreshFriends(true)).then(changed);
  } else {
    if (asks.get(from)?.phase !== 'asked') return;
    asks.delete(from);
    notes.set(from, WHY[String(m.why)] ?? WHY.declined);
  }
  changed();
});
