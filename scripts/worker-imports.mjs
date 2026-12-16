// `npm run check:worker-imports`: what the houses' room builders (`src/world/houses/*.ts`) and every worker's
// module (`*.worker.ts`) load of the page's own modules (#1506: the rooms are to be built in a worker, which has
// none of them). Each entry's relative imports are followed, type-only ones left out; a module is the page's by its
// place (the engine's bridge, the renderer, input, audio, state, events, net, ui) or by naming the DOM or storage.
//
// Each entry gets its count, the page's modules among them and its crossings: where a module that isn't the page's
// imports one that is, the places to untangle. A held entry fails on any of them (every worker, by its path, but
// those `workerImports/entries.mjs` lets off); the rest are a warning in the PR checks' summary, never a failure.
// `--entry <path>` lists every page module one entry reaches.
import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { ENTRIES, policyOf } from './workerImports/entries.mjs';
import { crossingLine, fails, headline, judge, summary } from './workerImports/gate.mjs';
import { diskOf, entriesIn, moduleReader, ROOT, walk } from './workerImports/graph.mjs';

const HOUSES = 'src/world/houses/';

function readOptions() {
  const { values } = parseArgs({ options: { entry: { type: 'string' } } });
  return { entry: values.entry?.split('\\').join('/') ?? null };
}

/** What the houses' builders load all together, and how much of it is the page's. */
function unionOfHouses(walks) {
  const together = new Map();
  for (const [entry, reached] of walks) {
    if (!entry.startsWith(HOUSES)) continue;
    for (const module of reached) together.set(module.path, module);
  }
  const page = [...together.values()].filter((module) => module.reasons.length > 0).length;
  return { modules: together.size, page };
}

/** The entries the policy names that aren't in the tree any more: the list only names what is. */
function namedButGone(entries) {
  const present = new Set(entries);
  return Object.keys(ENTRIES).filter((entry) => !present.has(entry));
}

function report(verdicts, union, gone) {
  for (const verdict of verdicts) {
    console.log(headline(verdict));
    for (const module of verdict.crossings) console.log(`  ${crossingLine(module)}`);
    for (const path of verdict.stale) console.log(`  ${path} is allowed but no longer reached: take it off`);
  }
  console.log(`all the houses' builders: ${union.modules} modules, ${union.page} the page's`);
  for (const entry of gone) console.log(`${entry} is named in workerImports/entries.mjs but isn't in the tree`);
}

function reportToCi(verdicts, union) {
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${summary(verdicts, union)}\n`);
  if (!process.env.GITHUB_ACTIONS) return;
  for (const verdict of verdicts.filter((each) => each.page.length > 0 && !fails(each))) {
    console.log(`::warning title=Worker imports::${headline(verdict)}`);
  }
}

function listEntry(entry, read) {
  const reached = walk(join(ROOT, entry), read);
  const verdict = judge(entry, reached, policyOf(entry));
  console.log(headline(verdict));
  for (const module of verdict.page) console.log(`  ${crossingLine(module)}`);
}

function main() {
  const started = performance.now();
  const options = readOptions();
  // (with the files not yet added, as git would: a module written beside its importer is read before its commit)
  const listed = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], {
    cwd: ROOT, encoding: 'utf8',
  });
  const files = listed.split('\0').filter(Boolean);
  const read = moduleReader(join(ROOT, 'src'), diskOf(ROOT, files));
  if (options.entry) {
    listEntry(options.entry, read);
    return;
  }
  const entries = entriesIn(files);
  const walks = new Map(entries.map((entry) => [entry, walk(join(ROOT, entry), read)]));
  const verdicts = entries.map((entry) => judge(entry, walks.get(entry), policyOf(entry)));
  const union = unionOfHouses(walks);
  const gone = namedButGone(entries);
  report(verdicts, union, gone);
  reportToCi(verdicts, union);
  const failed = verdicts.filter(fails);
  const took = `${((performance.now() - started) / 1000).toFixed(1)} s`;
  if (failed.length || gone.length) {
    console.log(`${failed.length + gone.length} held entries broken (${took}): scripts/AGENTS.md says the rule`);
    process.exitCode = 1;
  } else {
    console.log(`no held entry reaches the page (${verdicts.length} entries read, ${took})`);
  }
}

main();
