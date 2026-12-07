// `npm run lab -- navfield`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn } from '../commandKit.mjs';
import { labError } from '../errors.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** how many places the player stands at, how many rounds of them are timed, and the CPU as it is */
const PLACES = 96;
const ROUNDS = 5;
const UNSLOWED = 1;

/** `lab navfield`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the foes\' flow fields (their ways round what stands in the arena, world/navigation.ts): each size\'s '
    + 'field made for the player at places all over each biome, its props standing and a third of them broken, '
    + 'every field\'s directions hashed (with --ab: whether a change kept them to the bit) and its making timed by '
    + 'the browser\'s own clock',
  help: 'the foes\' flow fields (world/navigation.ts `getField`) made for the player at places all over each biome, '
    + 'for each size of foe, with the props standing and a third of them broken: the directions hashed, a line a '
    + 'group of places (with --ab the lines that differ are the fields a change moved), each place\'s field held to '
    + 'the one made there again in another order, and a field\'s making timed over rounds of every place; --canary '
    + 'moves the player a cell at one place the second time, which must be caught',
  options: {
    biomes: {
      kind: 'list',
      usage: 'a,b',
      choices: ['crypt', 'forest'],
      default: 'crypt,forest',
      help: 'the biomes: crypt, forest',
    },
    places: { kind: 'number', usage: 'n', help: `how many places the player stands at (${PLACES} by default)` },
    rounds: { kind: 'number', usage: 'n', help: `how many rounds of every place are timed (${ROUNDS} by default)` },
    throttle: { kind: 'number', usage: 'n', help: 'the CPU this many times slower as it\'s timed (4: a phone\'s)' },
    canary: { kind: 'switch', help: 'the player moved a cell at one place the second time: it must be found' },
    ...COMMON_OPTIONS,
  },
  check(options) {
    if (options.places !== undefined && !(options.places >= 4)) throw labError('navfield --places: 4 or more');
    if (options.rounds !== undefined && !(options.rounds >= 1)) throw labError('navfield --rounds: 1 or more');
    if (options.throttle !== undefined && !(options.throttle >= 1)) throw labError('navfield --throttle: 1 or more');
  },
  each(side, options) {
    return side.command('navField', {
      biomes: options.biomes,
      places: Math.round(options.places ?? PLACES),
      rounds: Math.round(options.rounds ?? ROUNDS),
      throttle: options.throttle ?? UNSLOWED,
      canary: Boolean(options.canary),
    });
  },
  textOf: asText,
  problemsOf: problemsIn,
};
