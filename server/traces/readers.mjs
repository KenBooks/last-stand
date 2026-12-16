// Readers (server/traces/AGENTS.md, Readers): collaborators who read the traces and the bug reports with a token of
// their own, which the owner makes and revokes in the dashboard's Readers section (web/src/app/readers/), signed in
// from Dokci, any number of them, with no Dokci setting and no deploy. Kept in the service's database (store.mjs) as a SHA-256 of the token
// alone, so the disk never holds one that reads; a copy started beside this one reads the same list.
//   GET    /traces/readers          who reads: names, when each was made and last read (the owner's alone: their
//                                   token, or their Dokci session with the dashboard's header, OWNER_HEADER)
//   PUT    /traces/readers/<name>   a reader made, or their token made again: -> 201 { name, token }, shown once
//   DELETE /traces/readers/<name>   a reader revoked: their token reads nothing from then on -> 204
// A reader's token reads by `Authorization: Bearer` alone: it never signs a Dokci link or a session's cookie (the
// owner's token is their only key), and it manages no readers.
import { createHash, randomBytes } from 'node:crypto';
import { write } from './store.mjs';

/** a reader's name: their GitHub login, or any short name */
export const READER_NAME = /^[A-Za-z0-9_-]{1,40}$/;
/** what a reader's token starts with, so one found somewhere says what it is */
const PREFIX = 'lsr_';
/** how often a reader's last read is written (ms): a dashboard's reads come many at once */
const LAST_READ_EVERY = 60_000;

const hashOf = (token) => createHash('sha256').update(token, 'utf8').digest('hex');

export function readersService({ log, db }) {
  /** Who `token` is, or null. Looked up by its hash: a token of 32 random bytes, so its hash's timing tells nothing. */
  function whoIs(token) {
    if (!token.startsWith(PREFIX)) return null;
    const row = db.prepare('SELECT name, last_read FROM readers WHERE hash = ?').get(hashOf(token));
    if (!row) return null;
    const now = Date.now();
    if (now - (row.last_read ? Date.parse(row.last_read) : 0) >= LAST_READ_EVERY) {
      write(db, () => db.prepare('UPDATE readers SET last_read = ? WHERE name = ?').run(new Date(now).toISOString(), row.name));
    }
    return row.name;
  }

  /** Whether any reader is kept (reading is on with readers alone, the owner's token unset). */
  const any = () => db.prepare('SELECT 1 FROM readers LIMIT 1').get() !== undefined;

  /** `name` made a reader, or their token made again (the old one then reads nothing): the new token. */
  function make(name) {
    const token = PREFIX + randomBytes(32).toString('base64url');
    write(db, () => db.prepare(`INSERT INTO readers (name, hash, made, last_read) VALUES (?, ?, ?, NULL)
      ON CONFLICT (name) DO UPDATE SET hash = excluded.hash, made = excluded.made, last_read = NULL`)
      .run(name, hashOf(token), new Date().toISOString()));
    return token;
  }

  /** `name` revoked: whether they were a reader. */
  const revoke = (name) => write(db, () => db.prepare('DELETE FROM readers WHERE name = ?').run(name).changes > 0);

  const list = () => db.prepare('SELECT name, made, last_read AS lastRead FROM readers ORDER BY name').all()
    .map((row) => ({ ...row }));

  /** `/traces/readers[/<name>]`, the owner's alone (the caller checked). */
  function route(req, res, path, answer) {
    if (path === '/traces/readers') {
      return req.method === 'GET' ? answer(res, 200, { readers: list() }) : answer(res, 405, 'GET, or PUT a name');
    }
    const name = decodeURIComponent(path.slice('/traces/readers/'.length));
    if (!READER_NAME.test(name)) return answer(res, 400, 'a name of letters, digits, - and _ (40 at most)');
    if (req.method === 'PUT') {
      const token = make(name);
      log('reader made', name);
      return answer(res, 201, { name, token });
    }
    if (req.method === 'DELETE') {
      if (!revoke(name)) return answer(res, 404, 'no such reader');
      log('reader revoked', name);
      return answer(res, 204, '');
    }
    return answer(res, 405, 'PUT or DELETE');
  }

  return { whoIs, any, make, revoke, list, route };
}
