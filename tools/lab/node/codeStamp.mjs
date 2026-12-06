// The lab's Node code, by a hash of it (tools/lab): the command line sends its own with every command, and a server
// that loaded other code restarts before it runs one. (`node --watch` restarted the server on a change to its code,
// until one day it didn't: the server ran the old code, which dropped an option the command line had just learnt.)
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** the lab's own folder */
export const LAB = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** The modules in `folder` (under the lab's), relative to the lab's folder. */
function modulesIn(folder) {
  return readdirSync(join(LAB, folder)).filter((name) => name.endsWith('.mjs')).map((name) => `${folder}/${name}`);
}

/**
 * The files of the lab's Node code, relative to its folder: the command line, every module of the Node side and
 * every command's.
 */
export function codeFiles() {
  return ['lab.mjs', ...modulesIn('node'), ...modulesIn('node/commands')].sort();
}

/** a state module's place in the run, as commands/ui.mjs reads it */
const ORDER_LINE = /^\s*order:\s*(\d+)/m;

/**
 * What the Node side reads of the UI's states as it loads (commands/ui.mjs: the folder's modules by name, each one's
 * `order: n` line), as text. It's part of the stamp: a state added while a server was up was left out of its
 * `--states` without a word, the command line knowing it and the server not (`ui --states pauseReport,...` ran the
 * rest alone).
 */
function uiStatesRead() {
  const folder = join(LAB, 'page/uiStates');
  const names = readdirSync(folder).filter((name) => name.endsWith('.ts')).sort();
  const placed = names.map((name) => {
    const order = ORDER_LINE.exec(readFileSync(join(folder, name), 'utf8'));
    return `${name}:${order ? order[1] : ''}`;
  });
  return placed.join(',');
}

/** A short hash of the lab's Node code as it is on disk now, and of what it reads of the UI's states. */
export function codeStamp() {
  const hash = createHash('sha1');
  hash.update(uiStatesRead());
  for (const file of codeFiles()) {
    hash.update(file);
    hash.update(readFileSync(join(LAB, file)));
  }
  return hash.digest('hex').slice(0, 12);
}
