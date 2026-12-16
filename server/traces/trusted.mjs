// Trusted addresses (server/traces/AGENTS.md, Trusted addresses): the addresses never held to an address's own
// daily limits on traces, bug reports and beats (the owner's and testers', testing), which the owner adds and removes
// in the dashboard's Readers section (web/src/app/readers/), with no Dokci setting and no deploy. Kept in the
// service's database (store.mjs), so a copy started beside this one reads the same list; Dokci's LS_TRACES_TRUSTED
// (TRUSTED_ADDRESSES) still counts beside it, shown on the page but changed only there.
//   GET    /traces/trusted            the addresses, the setting's, when each last sent, how many traces and bug
//                                     reports each sent over 24 h, 7 d and 30 d, and the one asking (the owner's alone)
// A trusted address's sends are its owner's or a tester's: only theirs are counted by address (each kept 30 days);
// no other address is written down.
//   PUT    /traces/trusted/<address>?note=   an address added (or its note changed) -> 201 { address }
//   DELETE /traces/trusted/<address>  an address removed: held to the limits again from its next send -> 204
import { isIP } from 'node:net';
import { write } from './store.mjs';

/** a note on an address at most (whose it is: "home", "Ken's office") */
const NOTE_MOST = 60;
/** how often a trusted address's last send is written (ms): a game beats once a minute, and sends traces in bursts */
const SEEN_EVERY = 60_000;
const DAY = 86_400_000;
/** the spans a trusted address's sends are counted over, and how long each send is kept (the longest) */
const SPANS = [DAY, 7 * DAY, 30 * DAY];
/** what's counted: a trace taken, a bug report taken */
const KINDS = ['trace', 'report'];

/** An address as the service compares them: trimmed, lower-cased (an IPv6's hex digits), or null when it isn't one. */
export function addressFrom(text) {
  const address = String(text).trim().toLowerCase();
  return isIP(address) ? address : null;
}

/**
 * The trusted addresses: `fromSetting` (TRUSTED_ADDRESSES, a Set) and the database's. `has` is asked as each upload,
 * report and beat is counted (a key's lookup); `route` serves the owner's calls, `addressOf` naming who asks.
 */
export function trustedService({ log, db, fromSetting, addressOf }) {
  /** address -> when its last send was written (ms), so a beat a minute writes at most once a minute */
  const written = new Map();

  const trusts = (address) => fromSetting.has(address)
    || db.prepare('SELECT 1 FROM trusted WHERE address = ?').get(address) !== undefined;

  /** Whether `address` is trusted: asked as each of its sends is counted, so a yes is its last send, kept. */
  function has(address) {
    const trusted = trusts(address);
    if (trusted) seen(address);
    return trusted;
  }

  /** A send of `kind` (KINDS) taken from `address`: counted if it's trusted, and nothing kept if it isn't. */
  function sent(address, kind, now = Date.now()) {
    if (!trusts(address)) return;
    write(db, () => db.prepare('INSERT INTO trusted_sends (address, kind, at) VALUES (?, ?, ?)').run(address, kind, now));
  }

  /** How many of each kind `address` sent over each span: { trace: [24 h, 7 d, 30 d], report: [...] }. */
  function counts(address, now = Date.now()) {
    const count = db.prepare('SELECT COUNT(*) AS n FROM trusted_sends WHERE address = ? AND kind = ? AND at > ?');
    return Object.fromEntries(KINDS.map((kind) => [kind, SPANS.map((span) => Number(count.get(address, kind, now - span).n))]));
  }

  /** The sends past the longest span dropped, and any of an address no longer trusted (hourly, with the rest). */
  function prune(now = Date.now()) {
    write(db, () => {
      db.prepare('DELETE FROM trusted_sends WHERE at <= ?').run(now - SPANS[SPANS.length - 1]);
      for (const { address } of db.prepare('SELECT DISTINCT address FROM trusted_sends').all()) {
        if (!trusts(address)) db.prepare('DELETE FROM trusted_sends WHERE address = ?').run(address);
      }
    });
  }

  function seen(address, now = Date.now()) {
    if (now - (written.get(address) ?? 0) < SEEN_EVERY) return;
    written.set(address, now);
    write(db, () => db.prepare(`INSERT INTO trusted_seen (address, at) VALUES (?, ?)
      ON CONFLICT (address) DO UPDATE SET at = excluded.at`).run(address, new Date(now).toISOString()));
  }

  /** When `address` last sent, or null. */
  const lastSeen = (address) => db.prepare('SELECT at FROM trusted_seen WHERE address = ?').get(address)?.at ?? null;

  const list = () => db.prepare(`SELECT t.address, t.note, t.added, s.at AS lastSeen FROM trusted t
    LEFT JOIN trusted_seen s ON s.address = t.address ORDER BY t.added, t.address`).all()
    .map((row) => ({ ...row, sends: counts(row.address) }));

  function add(address, note) {
    write(db, () => db.prepare(`INSERT INTO trusted (address, note, added) VALUES (?, ?, ?)
      ON CONFLICT (address) DO UPDATE SET note = excluded.note`).run(address, note, new Date().toISOString()));
  }

  /** `address` removed, its counts with it (unless the setting still trusts it). */
  const remove = (address) => write(db, () => {
    const removed = db.prepare('DELETE FROM trusted WHERE address = ?').run(address).changes > 0;
    if (removed && !fromSetting.has(address)) db.prepare('DELETE FROM trusted_sends WHERE address = ?').run(address);
    return removed;
  });

  /** `/traces/trusted[/<address>]`, the owner's alone (the caller checked). */
  function route(req, res, path, url, answer) {
    if (path === '/traces/trusted') {
      if (req.method !== 'GET') return answer(res, 405, 'GET, or PUT an address');
      const setting = [...fromSetting].sort()
        .map((address) => ({ address, lastSeen: lastSeen(address), sends: counts(address) }));
      return answer(res, 200, { addresses: list(), fromSetting: setting, yours: addressOf(req) });
    }
    const address = addressFrom(decodeURIComponent(path.slice('/traces/trusted/'.length)));
    if (!address) return answer(res, 400, 'an IPv4 or IPv6 address');
    if (req.method === 'PUT') {
      const note = String(url.searchParams.get('note') ?? '').trim().slice(0, NOTE_MOST);
      add(address, note);
      log('trusted', address);
      return answer(res, 201, { address });
    }
    if (req.method === 'DELETE') {
      if (!remove(address)) return answer(res, 404, 'not a trusted address (one in LS_TRACES_TRUSTED is changed in Dokci)');
      log('untrusted', address);
      return answer(res, 204, '');
    }
    return answer(res, 405, 'PUT or DELETE');
  }

  return { has, sent, counts, prune, list, route };
}
