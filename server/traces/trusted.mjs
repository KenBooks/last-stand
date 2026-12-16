// Trusted addresses (server/traces/AGENTS.md, Trusted addresses): the addresses never held to an address's own
// daily limits on traces, bug reports and beats (the owner's and testers', testing), which the owner adds and removes
// in the dashboard's Readers section (web/src/app/readers/), with no Dokci setting and no deploy. Kept in the
// service's database (store.mjs), so a copy started beside this one reads the same list; Dokci's LS_TRACES_TRUSTED
// (TRUSTED_ADDRESSES) still counts beside it, shown on the page but changed only there.
//   GET    /traces/trusted            the addresses, the setting's, and the one asking (the owner's alone)
//   PUT    /traces/trusted/<address>?note=   an address added (or its note changed) -> 201 { address }
//   DELETE /traces/trusted/<address>  an address removed: held to the limits again from its next send -> 204
import { isIP } from 'node:net';
import { write } from './store.mjs';

/** a note on an address at most (whose it is: "home", "Ken's office") */
const NOTE_MOST = 60;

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
  const has = (address) => fromSetting.has(address)
    || db.prepare('SELECT 1 FROM trusted WHERE address = ?').get(address) !== undefined;

  const list = () => db.prepare('SELECT address, note, added FROM trusted ORDER BY added, address').all()
    .map((row) => ({ ...row }));

  function add(address, note) {
    write(db, () => db.prepare(`INSERT INTO trusted (address, note, added) VALUES (?, ?, ?)
      ON CONFLICT (address) DO UPDATE SET note = excluded.note`).run(address, note, new Date().toISOString()));
  }

  const remove = (address) => write(db, () => db.prepare('DELETE FROM trusted WHERE address = ?').run(address).changes > 0);

  /** `/traces/trusted[/<address>]`, the owner's alone (the caller checked). */
  function route(req, res, path, url, answer) {
    if (path === '/traces/trusted') {
      if (req.method !== 'GET') return answer(res, 405, 'GET, or PUT an address');
      return answer(res, 200, { addresses: list(), fromSetting: [...fromSetting].sort(), yours: addressOf(req) });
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

  return { has, list, route };
}
