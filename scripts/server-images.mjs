// `npm run check:images`: every module a server's image runs is in the image. Dokci builds the server stack
// (server/relay/compose.yaml: the relay, the fight service, the traces, the saves) from Dockerfiles that copy their
// files by name, and the services' tests run from the source folder, where every file is. So a new module a service
// imports but its Dockerfile doesn't copy, or a package it imports that its image doesn't install, passes every test
// and fails only in production, at the deploy after the merge (#1286 broke that deploy another way: the fight build,
// which the PR checks now run as `npm run fight:build`).
//
// For each image, read from the compose files: the files its last stage holds (each `COPY` without `--from`, by
// name, a `COPY --from=` as a folder made by an earlier stage, a package.json written by `RUN echo`), then follow
// every module it holds through its relative imports, its `new URL('./x', import.meta.url)` and its
// `${HERE}name` paths, and fail naming each one missing, and each bare import that isn't Node's own or a dependency of
// the image's package.json. A static read, about a second: no Docker.
import { existsSync, readFileSync } from 'node:fs';
import { builtinModules } from 'node:module';
import { dirname, join, normalize, posix, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
/** the compose files Dokci builds, from the root (.dokci/project.yaml's composeFiles) */
export const COMPOSE_FILES = ['server/relay/compose.yaml', 'server/game-preview/compose.yaml'];
/** a module's own files: what an image's code imports and runs */
const MODULE = /\.(mjs|js|cjs)$/;

const toPosix = (path) => path.split(sep).join('/');

/** Each built service of a compose file: its build context and Dockerfile, both from the root. */
export function buildsOf(composeText, composeDir) {
  const builds = [];
  const blocks = composeText.split(/^\s*build:\s*$/m).slice(1);
  for (const block of blocks) {
    const context = block.match(/^\s*context:\s*(\S+)\s*$/m)?.[1] ?? '.';
    const dockerfile = block.match(/^\s*dockerfile:\s*(\S+)\s*$/m)?.[1] ?? 'Dockerfile';
    const contextDir = toPosix(normalize(join(composeDir, context)));
    builds.push({ context: contextDir, dockerfile: toPosix(normalize(join(contextDir, dockerfile))) });
  }
  return builds;
}

/** The last stage of a Dockerfile: what its image holds, by path in its workdir. */
export function finalStage(dockerText) {
  const lines = dockerText.split(/\r?\n/).map((line) => line.trim()).filter((line) => line && !line.startsWith('#'));
  const lastFrom = lines.findLastIndex((line) => /^FROM\s/i.test(line));
  const stage = { copies: [], folders: [], written: [] };
  for (const line of lines.slice(lastFrom + 1)) {
    const copy = line.match(/^COPY\s+(.+)$/i);
    const echo = line.match(/^RUN\s+echo\s+'(.*)'\s*>\s*(\S+)$/i);
    if (copy) {
      const words = copy[1].split(/\s+/);
      const fromStage = words.some((word) => word.startsWith('--from='));
      const paths = words.filter((word) => !word.startsWith('--'));
      const destination = paths.pop();
      if (fromStage) stage.folders.push(posix.normalize(destination));
      else stage.copies.push(...paths.map((source) => ({ source, destination })));
    }
    if (echo) stage.written.push({ path: posix.normalize(echo[2]), text: echo[1] });
  }
  return stage;
}

/** What a module asks for: its relative paths (imports and the files it opens by name) and its bare imports. */
export function wantsOf(code) {
  const relative = new Set();
  const bare = new Set();
  const specifiers = /(?:\bfrom\s+|\bimport\s*\(\s*|\bimport\s+)(['"])([^'"]+)\1/g;
  for (const match of code.matchAll(specifiers)) {
    const specifier = match[2];
    if (specifier.startsWith('.')) relative.add(specifier);
    else bare.add(specifier);
  }
  for (const match of code.matchAll(/new URL\(\s*(['"])(\.[^'"]*)\1\s*,\s*import\.meta\.url/g)) {
    if (MODULE.test(match[2])) relative.add(match[2]);
  }
  for (const match of code.matchAll(/`\$\{HERE\}([^`$]+)`/g)) relative.add(`./${match[1]}`);
  return { relative: [...relative], bare: [...bare] };
}

/** The package a bare import names: `ws`, `@scope/name`, from `ws/lib/x` or `@scope/name/x`. */
const packageOf = (specifier) => specifier.split('/').slice(0, specifier.startsWith('@') ? 2 : 1).join('/');
const isNodes = (specifier) => specifier.startsWith('node:') || builtinModules.includes(specifier);

/** Every problem of one image: a module it runs that asks for a file or a package the image hasn't got. */
export function imageProblems({ context, dockerfile }, read = (path) => readFileSync(join(ROOT, path), 'utf8')) {
  const stage = finalStage(read(dockerfile));
  /** the image's files, by path in its workdir, each with where it came from in the repo */
  const files = new Map();
  for (const { source, destination } of stage.copies) {
    const into = destination.endsWith('/') ? posix.join(destination, posix.basename(source)) : destination;
    files.set(posix.normalize(into), posix.join(context, source));
  }
  const held = (path) => files.has(path)
    || stage.folders.some((folder) => path.startsWith(`${folder}/`))
    || stage.written.some((written) => written.path === path);
  const manifest = stage.written.find((written) => written.path === 'package.json')?.text
    ?? (files.has('package.json') ? read(files.get('package.json')) : '{}');
  const dependencies = new Set(Object.keys(JSON.parse(manifest).dependencies ?? {}));
  const problems = [];
  for (const [path, source] of files) {
    if (!MODULE.test(path)) continue;
    const wants = wantsOf(read(source));
    for (const want of wants.relative) {
      const target = posix.normalize(posix.join(posix.dirname(path), want));
      if (!held(target)) problems.push(`${dockerfile}: ${source} needs ${want}, which the image doesn't copy`);
    }
    for (const want of wants.bare) {
      if (isNodes(want) || dependencies.has(packageOf(want))) continue;
      problems.push(`${dockerfile}: ${source} imports '${want}', which isn't a dependency of the image's package.json`);
    }
  }
  return problems;
}

/** Every problem of every image Dokci builds. */
export function allProblems() {
  const problems = [];
  for (const compose of COMPOSE_FILES) {
    const text = readFileSync(join(ROOT, compose), 'utf8');
    for (const build of buildsOf(text, posix.dirname(compose))) {
      if (!existsSync(join(ROOT, build.dockerfile))) problems.push(`${compose}: no ${build.dockerfile}`);
      else problems.push(...imageProblems(build));
    }
  }
  return problems;
}

const ranAlone = process.argv[1] && relative(process.argv[1], fileURLToPath(import.meta.url)) === '';
if (ranAlone) {
  const problems = allProblems();
  for (const problem of problems) console.error(problem);
  if (problems.length) process.exit(1);
  console.log('every server image holds what it runs');
}
