// `npm run lab -- drag`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** the scenarios, as the page's measure runs them (page/crowdDrag.ts `DRAG_SCENARIOS`) */
const SCENARIOS = ['open', 'walk', 'spin', 'bulk', 'energy', 'knock', 'follow', 'blob', 'around', 'bodies', 'stray',
  'cost'];
const CHOICES = [...SCENARIOS, 'wasm'];

/** `lab drag`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'a hero walking and spinning through a crowd (how far, how slow, the blows taken, against the open '
    + 'ground), a brute against a husk, Steel Tempest from a deep bar (15 s at most), its knockback by size, a small '
    + 'foe\'s swing following him, foes closing in with no blob (by a boss too), a voidling round a brute, each '
    + 'foe\'s room against its drawn body, foes\' bolts and slams on each other with foes\' fire whole and off, and '
    + 'the cost a frame (`commands/drag.md`)',
  help: 'the crowd drag (CROWD_DRAG), the spin\'s energy, the warrior\'s knockback by size, a small foe\'s moving '
    + 'swing (STRIKE_MOVING), the foes\' room (FOE_SPACE) and their fire on each other (FRIENDLY_FIRE): '
    + 'commands/drag.md',
  options: {
    scenarios: {
      kind: 'list',
      usage: 'a,b',
      choices: CHOICES,
      default: SCENARIOS.join(','),
      help: `the scenarios: ${CHOICES.join(', ')}`,
    },
    canary: {
      kind: 'switch',
      help: 'the drag off, two bodies on each other, a husk\'s room twice its body and foes\' fire left on where '
        + 'the room says off: each must be caught',
    },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    const command = { scenarios: options.scenarios, canary: Boolean(options.canary) };
    return side.command('crowdDrag', command);
  },
  textOf: asText,
  problemsOf: problemsIn,
};
