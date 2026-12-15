// Notes' paths: a path an AGENTS.md or note names in backticks is a file or folder of the repo (#1073's review: a
// note still named a screen's folder and a menu that a PR had taken away). A path is read as the note writes it:
// from the root, from the note's own folder, or from `src` (the game's notes name its modules so: `game/run.ts`).
// What a note names as history (`server/previews`, "in git's history") is no longer there by design, so the rule is
// held against the base: a path dead in this tree that lived in the base's (its file deleted or moved, the note left
// naming it), or a path new to the note that names nothing, fails; a path already dead in the base may stay.
import { posix } from 'node:path';

/** the folders a path from the root starts with */
const ROOTS = ['.dokci', '.github', 'docs', 'public', 'scripts', 'server', 'src', 'tools'];
/** a backticked run that reads as a path: two parts or more, a file's extension or a folder's slash at its end */
const PATH = /^\.?[\w@-][\w.@-]*(?:\/[\w.@-]+)+(?:\/|\.\w+)$/;
/** a path written as a pattern, a placeholder or a choice, never one file */
const PATTERN = /[<>*{}|$]|\.\.\.|\/-|#/;
/** a path the repo doesn't hold by design: Bulwark's sources (another repo), what a build or a tool writes */
const ELSEWHERE = /\.(rs|wgsl)$|(^|\/)(dist|out|\.tmp|node_modules|pr-preview)\/|\.env$/;

/** Every run a note writes in backticks that reads as a path, with its line. */
export function pathsIn(text) {
  const found = [];
  const lines = text.split('\n');
  lines.forEach((line, index) => {
    for (const match of line.matchAll(/`([^`\s]+)`/g)) {
      const run = match[1].replace(/:\d+$/, '').replace(/[.,;)]+$/, '');
      if (PATTERN.test(run) || !PATH.test(run) || ELSEWHERE.test(run)) continue;
      found.push({ path: run, line: index + 1 });
    }
  });
  return found;
}

/** The places a note's path may mean, as the repo's paths (posix, from the root). */
export function readingsOf(note, path) {
  const folder = posix.dirname(note);
  const readings = [posix.normalize(posix.join(folder, path)), posix.normalize(posix.join('src', path))];
  const first = path.replace(/^\.\//, '').split('/')[0];
  if (ROOTS.includes(first)) readings.unshift(posix.normalize(path));
  return readings.map((reading) => reading.replace(/\/$/, ''));
}

/**
 * Whether a path names a file or folder of a tree: read from the root, the note's folder or `src`, or as the last
 * parts of one (notes shorten: `models/head.ts` is `src/entities/models/head.ts`, `page/jumps.ts` the lab's).
 */
export function namesSomething(note, path, tree) {
  if (readingsOf(note, path).some((reading) => tree.files.has(reading) || tree.folders.has(reading))) return true;
  return tree.tails.has(path.replace(/^\.\//, '').replace(/\/$/, ''));
}

/** A tree's files and folders from its list of files, and every run of last parts of each (its tails). */
export function treeOf(files) {
  const folders = new Set();
  const tails = new Set();
  for (const file of files) {
    const parts = file.split('/');
    for (let depth = 1; depth < parts.length; depth++) {
      const folder = parts.slice(0, depth).join('/');
      folders.add(folder);
      for (let from = 1; from < depth; from++) tails.add(parts.slice(from, depth).join('/'));
    }
    for (let from = 1; from < parts.length; from++) tails.add(parts.slice(from).join('/'));
  }
  return { files: new Set(files), folders, tails };
}

/**
 * The dead paths of a note: each one that names nothing in this tree, unless it named nothing in the base's tree
 * too and the base's note already named it (old history, kept). `baseText` null: the note is new.
 */
export function deadPaths({ note, text, tree, baseText, baseTree }) {
  const named = new Set(baseText === null ? [] : pathsIn(baseText).map((found) => found.path));
  const problems = [];
  for (const { path, line } of pathsIn(text)) {
    if (namesSomething(note, path, tree)) continue;
    const deadBefore = baseTree && !namesSomething(note, path, baseTree);
    if (deadBefore && named.has(path)) continue;
    const message = `\`${path}\` names no file or folder of the repo (from the root, the note's folder or src)`;
    problems.push({ line, message });
  }
  return problems;
}
