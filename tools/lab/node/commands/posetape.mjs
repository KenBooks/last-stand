// `npm run lab -- posetape`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { REPO } from '../paths.mjs';
import { asText, problemsIn } from '../commandKit.mjs';
import { SETUP_OPTIONS, COMMON_OPTIONS } from '../optionKit.mjs';

/** Each side's text under its name, and each side's tape written in `dir` as `<filePrefix><biome>-<wave>.poses`. */
function textWithTapes(results, dir, name) {
  mkdirSync(dir, { recursive: true });
  const parts = [];
  for (const [side, result] of results) {
    const lines = [`${side.name}\n${asText(result)}`];
    if (result?.tape) {
      const file = join(dir, `${side.filePrefix}${name}.poses`);
      writeFileSync(file, Buffer.from(result.tape, 'base64'));
      lines.push(`tape: ${relative(REPO, file)} (Bulwark: cargo run --profile harness --bin poses -- <tape>)`);
    }
    parts.push(lines.join('\n'));
  }
  return parts.join('\n\n');
}

/** `lab posetape`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'every foe\'s pose written down as a wave comes at the hero (what each call to a foe model\'s animate '
    + 'was given, every node it may move before and after), a tape Bulwark\'s port of the poses replays and is '
    + 'held to',
  help: 'a wave set off and let come (`--wave`, 36), then every foe model\'s animate written down for `--frames` '
    + 'frames (120): what it was given and every node under its root it may move (its joints, and the meshes its '
    + 'poseParts name) before and after, into tools/lab/out/poses/<biome>-<wave>.poses: Bulwark\'s `cargo run '
    + '--profile harness --bin poses -- <tape>` replays every call with its port, holds its nodes to the page\'s and '
    + 'times it (docs/crowd.md, its first stage)',
  options: {
    biome: {
      kind: 'choice',
      choices: ['crypt', 'forest'],
      usage: 'crypt|forest',
      help: 'the battleground the wave comes in (the crypt by default)',
    },
    wave: { kind: 'number', usage: 'n', help: 'the wave that comes (36 by default)' },
    frames: { kind: 'number', usage: 'n', help: 'frames written down once it has come (120 by default)' },
    canary: {
      kind: 'switch',
      help: 'plant a fault the replay must catch: every call\'s first node given back moved by 0.01',
    },
    ...SETUP_OPTIONS,
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('poseTape', {
      biome: options.biome ?? 'crypt',
      wave: options.wave,
      frames: options.frames,
      canary: Boolean(options.canary),
    });
  },
  finish(results, options, session) {
    const name = `${options.biome ?? 'crypt'}-${options.wave ?? 36}${options.canary ? '-canary' : ''}`;
    return textWithTapes(results, session.outFor('poses'), name);
  },
  textOf: asText,
  problemsOf: problemsIn,
};
