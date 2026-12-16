// `npm run lab -- targets`: the foes each ranger skill outlines in red as it's held (page/targets.ts).
import { asText, fixtureFrom, problemsIn } from '../commandKit.mjs';
import { COMMON_OPTIONS, SETUP_OPTIONS } from '../optionKit.mjs';

/** `lab targets`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'each ranger skill held at a foe 12 m off (Nockshot, Briarflight, Lancewood Shot, Hailfletch, '
    + 'Snarebloom Arrow, Strawman), on a line clear of props, foes stood on the aim, 3 m behind it on the line, 2.5 m '
    + 'beside it and 10.8 m off it: the foes it outlines in red as those it would strike '
    + '(combat/skills/targetOutline.ts) held to those it should, the far one never, and none left a second after the '
    + 'key is let go; `--canary` turns the outlines off',
  help: 'the foes each ranger skill outlines as its targets while held',
  options: {
    canary: { kind: 'switch', help: 'the outlines turned off: every case must catch it' },
    ...SETUP_OPTIONS,
    ...COMMON_OPTIONS,
    class: { ...COMMON_OPTIONS.class, default: 'ranger' },
  },
  each: (side, options) => side.command('targets', {
    fixture: fixtureFrom(options),
    canary: Boolean(options.canary),
  }),
  textOf: asText,
  problemsOf: problemsIn,
};
