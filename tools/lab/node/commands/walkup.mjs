// `npm run lab -- walkup`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab walkup`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the walk up to each house\'s door alone, its frames by the browser\'s clock split into the engine\'s '
    + 'draw, the house loaded near its door and the rest: a round of one house in seconds (`--houses records`)',
  help: 'the hero stood 11 m from a house\'s door and the village\'s frames stepped for the 1.5 s his run takes there, '
    + 'each frame timed by its parts (the bridge\'s draw and its records written, NEAR_FRAMES in '
    + 'src/game/roomsAhead.ts, the rest), the frames over a 144 Hz frame counted and the slowest said: no hold, no '
    + 'opening and no ledger, which `ui --states roomsHeld` reads (commands/walkup.md)',
  options: {
    houses: {
      kind: 'list',
      usage: 'a,b',
      choices: ['library', 'merchant', 'records', 'tavern'],
      help: 'the houses walked up to (every one by default)',
    },
    canary: { kind: 'switch', help: 'every tenth frame held 12 ms more, which the walk must find' },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('walkup', { houses: options.houses ?? [], canary: Boolean(options.canary) });
  },
  textOf: asText,
  problemsOf: problemsIn,
};
