// The worker-imports gate's walk: every module an entry loads, by its relative imports followed, and why each
// one is the page's (its place among the page's own modules, or the page's globals it names).
import { readFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { domNamesIn, globsOf, importsOf } from './source.mjs';

/**
 * The page's own modules, by their path under `src` (posix): each a test and the name it's reported by.
 * The engine's API (`engine/api/`) is plain maths, geometry and materials, and runs in workers already.
 */
export const PAGE_MODULES = [
  { name: 'the engine\'s bridge', test: (path) => path.startsWith('engine/') && !path.startsWith('engine/api/') },
  { name: 'core/audio', test: (path) => path === 'core/audio.ts' },
  { name: 'core/input', test: (path) => path === 'core/input.ts' },
  { name: 'core/renderer', test: (path) => path === 'core/renderer.ts' },
  { name: 'events', test: (path) => path === 'events.ts' },
  { name: 'net', test: (path) => path.startsWith('net/') },
  { name: 'state', test: (path) => path === 'state.ts' },
  { name: 'ui', test: (path) => path.startsWith('ui/') },
];

/** The extensions a relative specifier may leave out, tried in this order. */
const RESOLVED = ['', '.ts', '.tsx', '.mjs', '.js', '/index.ts'];

/**
 * @typedef {object} Disk the files as the walk reads them: a test plants its own
 * @property {(file: string) => string} read a file's text
 * @property {(file: string) => boolean} isFile whether a file is there
 * @property {string[]} files every file there, absolute
 */

/**
 * The repository's files as the walk reads them, `files` (posix, from `root`) the ones that are there: asked of a
 * set, never of the disk, as asking the disk for each import's every spelling was half the gate's time.
 * @param {string} root
 * @param {string[]} files
 * @returns {Disk}
 */
export function diskOf(root, files) {
  const present = new Set(files.map((file) => resolve(root, file)));
  return { read: (file) => readFileSync(file, 'utf8'), isFile: (file) => present.has(file), files: [...present] };
}

/** A path with its separators made `/`. */
const posix = (path) => path.split('\\').join('/');

/**
 * A glob's pattern as a test of a whole path (posix): `**` any folders, `*` any name's part, `{a,b}` either.
 * @param {string} pattern absolute, posix
 * @returns {RegExp}
 */
function globTest(pattern) {
  let source = '';
  for (let at = 0; at < pattern.length; at += 1) {
    const char = pattern[at];
    if (pattern.startsWith('**/', at)) {
      source += '(?:.*/)?';
      at += 2;
    } else if (pattern.startsWith('**', at)) {
      source += '.*';
      at += 1;
    } else if (char === '*') source += '[^/]*';
    else if (char === '{') source += '(?:';
    else if (char === '}') source += ')';
    else if (char === ',') source += '|';
    else source += char.replace(/[.+?^$()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${source}$`);
}

/**
 * The files one `import.meta.glob` call in `from` loads: those its relative patterns match, less those a `!`
 * pattern does (an alias's or a bare pattern is the bundler's, never followed).
 * @param {string} from the calling file
 * @param {string[]} patterns as written
 * @param {Disk} disk
 * @returns {string[]}
 */
export function globbed(from, patterns, disk) {
  const tests = (negated) => patterns
    .filter((pattern) => pattern.startsWith('!') === negated)
    .map((pattern) => (negated ? pattern.slice(1) : pattern))
    .filter((pattern) => pattern.startsWith('.'))
    .map((pattern) => globTest(posix(resolve(dirname(from), pattern))));
  const kept = tests(false), left = tests(true);
  const matches = (file, all) => all.some((test) => test.test(posix(file)));
  return disk.files.filter((file) => matches(file, kept) && !matches(file, left) && file !== from);
}

/**
 * The file a relative specifier names, or null where none is (or the specifier asks a bundler for something else:
 * `?worker`, `?raw`, `?url`).
 * @param {string} from the importing file
 * @param {string} spec the specifier as written
 * @param {Disk} disk
 * @returns {string | null}
 */
export function resolveImport(from, spec, disk) {
  if (!spec.startsWith('.') || spec.includes('?')) return null;
  const base = resolve(dirname(from), spec);
  for (const ending of RESOLVED) {
    const candidate = resolve(base + ending);
    if (disk.isFile(candidate)) return candidate;
  }
  // (`./x.js` written for `./x.ts`)
  const asTs = base.replace(/\.js$/, '.ts');
  return asTs !== base && disk.isFile(asTs) ? asTs : null;
}

/**
 * Why a module is the page's: its place among the page's modules and the page's globals it names, empty if neither.
 * @param {string} path the module's path under `src`, posix
 * @param {string} text its source
 * @returns {string[]}
 */
export function pageReasons(path, text) {
  const places = PAGE_MODULES.filter((module) => module.test(path)).map((module) => module.name);
  return [...places, ...domNamesIn(text)];
}

/**
 * @typedef {object} Reached
 * @property {string} path the module, under `src`, posix
 * @property {string[]} reasons why it's the page's (empty: it isn't)
 * @property {string[]} chain the shortest way the entry imports it, the entry first and the module last
 * @property {string[]} imports the modules it loads, by path under `src`
 */

/**
 * @typedef {object} Scanned
 * @property {string} path the module, under `src`, posix
 * @property {string[]} imports the files it loads
 * @property {string[]} reasons why it's the page's (empty: it isn't)
 */

/**
 * A reader of modules that reads and scans each file once, however many entries reach it: entries share most of
 * their graph, and scanning it again for each took the gate from under a second to eight.
 * @param {string} srcRoot `src`, which paths are reported under
 * @param {Disk} disk
 * @returns {(file: string) => Scanned}
 */
export function moduleReader(srcRoot, disk) {
  const scanned = new Map();
  return (file) => {
    let found = scanned.get(file);
    if (found) return found;
    const text = disk.read(file);
    const path = relative(srcRoot, file).split('\\').join('/');
    const imported = importsOf(text).map((spec) => resolveImport(file, spec, disk)).filter((to) => to !== null);
    const imports = [...imported, ...globsOf(text).flatMap((patterns) => globbed(file, patterns, disk))];
    found = { path, imports, reasons: pageReasons(path, text) };
    scanned.set(file, found);
    return found;
  };
}

/**
 * @typedef {object} Reached
 * @property {string} path the module, under `src`, posix
 * @property {string[]} reasons why it's the page's (empty: it isn't)
 * @property {string[]} chain the shortest way the entry imports it, the entry first and the module last
 */

/**
 * Every module an entry loads, itself first, each with the shortest chain of imports that reaches it.
 * @param {string} entry the entry's file
 * @param {(file: string) => Scanned} read a `moduleReader`
 * @returns {Reached[]}
 */
export function walk(entry, read) {
  const start = resolve(entry);
  const parents = new Map([[start, null]]);
  const queue = [start];
  for (let at = 0; at < queue.length; at += 1) {
    for (const found of read(queue[at]).imports) {
      if (parents.has(found)) continue;
      parents.set(found, queue[at]);
      queue.push(found);
    }
  }
  return queue.map((file) => {
    const chain = [];
    for (let step = file; step !== null; step = parents.get(step)) chain.unshift(read(step).path);
    const { path, reasons, imports } = read(file);
    return { path, reasons, chain, imports: imports.map((to) => read(to).path) };
  });
}

/**
 * The entries the gate reads: the houses' room builders and every worker's module, under `src`.
 * @param {string[]} files the repository's files, posix, from its root
 * @returns {string[]}
 */
export function entriesIn(files) {
  const builder = /^src\/world\/houses\/[^/]+\.ts$/;
  const worker = /^src\/.+\.worker\.ts$/;
  return files.filter((file) => !file.endsWith('.test.ts') && (builder.test(file) || worker.test(file))).sort();
}

/** The repository's root, two folders above this module. */
export const ROOT = fileURLToPath(new URL('../..', import.meta.url));
