// `npm run lab -- marks`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, picturePairs, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS, SETUP_OPTIONS } from '../optionKit.mjs';

/** `lab marks`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'a skill\'s mark on the ground where it landed (Glacial Nova\'s frost by default, laid by the engine\'s '
    + 'lit shader: `fx/marks.ts`): the ground pictured straight down with the marks and without them at one moment, '
    + 'the pixels they change held to where it was laid (within 0.5 m), then its life let run out and none of it left '
    + '(`--canary`: every mark laid 2 m east, which must be read); a cast that leaves several (Starfall, a trail) '
    + 'judged by their discs\' union, and every cast\'s count held against the level\'s pool; `--stand step` casts '
    + 'beside a step of the lab\'s own taller than a mark\'s box on level ground, whose top must be covered nearly as '
    + 'well as the floor; with `--ab` main\'s side pictures its old mesh decal at the same moment',
  help: 'a skill cast from above and its mark read off the frame: its share of the picture, its middle against '
    + 'where it was laid, and nothing left once its life is over',
  options: {
    ...COMMON_OPTIONS,
    class: { ...COMMON_OPTIONS.class, default: 'mage' },
    gear: SETUP_OPTIONS.gear,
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
    at: {
      kind: 'number',
      usage: 'frames',
      help: 'frames after the press the marks are read and pictured at (140): sooner for a trail, whose marks '
        + 'are gone by then',
    },
    stand: {
      kind: 'choice',
      usage: 'open|step',
      choices: ['open', 'step'],
      help: 'where he casts from: the open (the default), or beside a step of the lab\'s own 0.8 m high, past what '
        + 'a mark\'s box reaches on level ground (`--canary` there: the box at its middle\'s ground alone)',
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
      at: options.at,
      gear: options.gear,
      stand: options.stand,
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
