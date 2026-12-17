// `npm run lab -- rainboss`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab rainboss`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'Hailfletch held on every boss (#1520): each stood alone where the rain is aimed, its arrows counted a '
    + 'volley; more than its own ground\'s share of a shower (its radius and an arrow\'s strike over the area\'s) is a '
    + 'problem, and so is none at all (`--canary`: arrows strike wherever their point meets a body, as they did, and a '
    + 'tall boss catches a whole shower before it spreads)',
  help: 'the ranger\'s Hailfletch (--class ranger) held over each boss in turn, stood alone and kept from striking: '
    + 'the arrows that strike it a volley against the share of the area its ground covers',
  options: {
    ...COMMON_OPTIONS,
    class: { ...COMMON_OPTIONS.class, default: 'ranger' },
    foes: {
      kind: 'list',
      usage: 'a,b',
      help: 'the bosses, by id (every boss by default)',
    },
    canary: {
      kind: 'switch',
      help: 'the arrows strike wherever their point meets a body (`RAIN_STRIKE.underSpot` 0): a boss over its share '
        + 'must be caught',
    },
  },
  each(side, options) {
    const command = { foes: options.foes ?? [], canary: Boolean(options.canary) };
    return side.command('rainBoss', command);
  },
  textOf: asText,
  problemsOf: problemsIn,
};
