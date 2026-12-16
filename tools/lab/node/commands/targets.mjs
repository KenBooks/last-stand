// `npm run lab -- targets`: the foes each ranger skill outlines in red as it's held (page/targets.ts), and with
// `--crowd n` what outlining them costs with n foes round the aim (page/targetsCrowd.ts).
import { asText, fixtureFrom, problemsIn, textWithPictureFiles } from '../commandKit.mjs';
import { COMMON_OPTIONS, SETUP_OPTIONS } from '../optionKit.mjs';

/** `lab targets`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'each ranger skill held at a foe 12 m off (Nockshot, Briarflight, Lancewood Shot, Hailfletch, '
    + 'Snarebloom Arrow, Strawman), on a line clear of props, foes stood on the aim, 3 m behind it on the line, 2.5 m '
    + 'beside it and 10.8 m off it: the foes it outlines in red as those it would strike '
    + '(combat/skills/targetOutline.ts) held to those it should, the far one never, and none left a second after the '
    + 'key is let go; `--canary` turns the outlines off. `--crowd n`: n husks stood round the aim instead, each skill '
    + 'held at them and each frame read against as many idle: the foes its previews test held to a budget (the '
    + 'foes near each step of a path, from the foe grid), the frame\'s and the hero\'s time said beside;'
    + ' with it `--canary` tests every foe, and Strawman held is pictured',
  help: 'the foes each ranger skill outlines as its targets while held (--crowd n: their cost in a crowd)',
  options: {
    canary: { kind: 'switch', help: 'the outlines turned off: every case must catch it' },
    crowd: { kind: 'number', usage: 'n', help: 'n husks round the aim, each skill timed held against idle' },
    ...SETUP_OPTIONS,
    ...COMMON_OPTIONS,
    class: { ...COMMON_OPTIONS.class, default: 'ranger' },
  },
  each(side, options) {
    const fixture = fixtureFrom(options);
    const canary = Boolean(options.canary);
    if (options.crowd === undefined) return side.command('targets', { fixture, canary });
    return side.command('targetsCrowd', { fixture, crowd: Math.round(options.crowd), canary });
  },
  finish(results, options, session) {
    return textWithPictureFiles(results, session.outFor('targets'));
  },
  textOf: asText,
  problemsOf: problemsIn,
};
