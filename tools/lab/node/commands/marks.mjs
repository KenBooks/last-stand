// `npm run lab -- marks`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, picturePairs, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab marks`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'a skill\'s mark on the ground where it landed (Glacial Nova\'s frost by default, laid by the engine\'s '
    + 'lit shader: `fx/marks.ts`): the ground pictured straight down with the marks and without them at one moment, '
    + 'the pixels they change held to where it was laid (within 0.5 m), then its life let run out and none of it left '
    + '(`--canary`: every mark laid 2 m east, which must be read); with `--ab` main\'s side pictures its old mesh '
    + 'decal at the same moment',
  help: 'a skill cast from above and its mark read off the frame: its share of the picture, its middle against '
    + 'where it was laid, and nothing left once its life is over',
  options: {
    ...COMMON_OPTIONS,
    class: { ...COMMON_OPTIONS.class, default: 'mage' },
    skill: {
      kind: 'text',
      usage: 'name',
      help: 'the skill cast (its impl or name: glacialNova by default)',
    },
    biome: {
      kind: 'choice',
      usage: 'crypt|forest',
      choices: ['crypt', 'forest'],
      help: 'the battleground it\'s cast in (the crypt by default): soot shows on the forest\'s grass',
    },
    canary: {
      kind: 'switch',
      help: 'every mark laid 2 m east of where it landed: the measure must read it there',
    },
  },
  each(side, options) {
    return side.command('marks', {
      skill: options.skill,
      biome: options.biome,
      canary: Boolean(options.canary),
    });
  },
  finish(results, options, session) {
    return textWithMoments(results, session.outFor('marks'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
