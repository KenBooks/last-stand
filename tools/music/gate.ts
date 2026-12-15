// `npm run check:music`: the music's gate, run on every PR (`.github/workflows/pr-checks.yml`). Every track in
// `TRACKS` checked to be packaged as `make` packages it (src/audio/music/AGENTS.md), by its files and their headers
// alone: no decoding, no ffmpeg, well under a second. Each finding names the file and the rule it breaks; it exits 1
// on any.
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import type { TrackDef } from '../../src/data/music.ts';
import { checkFiles, checkPieces, type Finding, RULES } from './check.ts';

const USAGE = `usage: npm run check:music -- [--root <dir>] [--rules]
  --root   the repository to check (the one it's run from by default)
  --rules  every rule in a line`;

interface Options {
  root: string;
  rules: boolean;
}

function readOptions(args: string[]): Options {
  const { values } = parseArgs({
    args,
    options: {
      root: { type: 'string' },
      rules: { type: 'boolean' },
      help: { type: 'boolean', short: 'h' },
    },
  });
  if (values.help) {
    console.log(USAGE);
    process.exit(0);
  }
  return { root: values.root ?? process.cwd(), rules: values.rules === true };
}

/** The tracks the tree's own `src/data/music.ts` names. */
async function tracksOf(root: string): Promise<{ tracks: Record<string, TrackDef>; cues: readonly string[] }> {
  const url = pathToFileURL(join(root, 'src/data/music.ts')).href;
  const data = (await import(url)) as { TRACKS: Record<string, TrackDef>; FILM_CUES?: readonly string[] };
  return { tracks: data.TRACKS, cues: data.FILM_CUES ?? [] };
}

/** The files git has committed under `root` (none where it isn't a repository). */
function committed(root: string): string[] {
  const run = spawnSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8', maxBuffer: 2 ** 28 });
  if (run.status !== 0) return [];
  return run.stdout.split('\0').filter(Boolean);
}

function report(findings: Finding[]): void {
  for (const found of findings) console.log(`  ${found.file}: [${found.rule}] ${found.message}`);
}

/** Runs the gate as `args` (the command line after `npm run check:music --`) asks. */
export async function main(args: string[]): Promise<void> {
  const options = readOptions(args);
  if (options.rules) {
    for (const [rule, says] of Object.entries(RULES)) console.log(`  ${rule}: ${says}`);
    return;
  }
  const started = performance.now();
  const { tracks, cues } = await tracksOf(options.root);
  const findings = [...checkFiles({ root: options.root, tracks, cues }), ...checkPieces(committed(options.root))];
  const ids = [...Object.keys(tracks), ...cues];
  const took = `${((performance.now() - started) / 1000).toFixed(2)} s`;
  console.log(`music: ${ids.length} tracks (${ids.join(', ')})`);
  report(findings);
  if (findings.length === 0) {
    console.log(`  packaged as make packages them: passed in ${took}`);
    return;
  }
  console.log(`  ${findings.length} rules broken in ${took} (\`npm run check:music -- --rules\` says each; ` +
    'src/audio/music/AGENTS.md why)');
  process.exitCode = 1;
}
