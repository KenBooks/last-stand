// `npm run lab -- armik`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { asText, problemsIn } from '../commandKit.mjs';
import { SETUP_OPTIONS, COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab armik`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the engine\'s arm IK held to the script\'s: every solve done both ways as the hero stands, walks, '
    + 'attacks, casts each skill and sits, over the shoulder and through the eyes, every joint compared',
  help: 'every call to the arm IK (models/armIK.ts solveArm) solved by Bulwark\'s port (rustArms.ts) and by the '
    + 'script on the same arm, the script\'s posing it: the shoulder\'s place, the three joints\' turns and what the '
    + 'solve gives back compared, over range\'s scenarios, every skill the hero has cast, in third person and '
    + 'through the eyes, and sat on every seat sit tries',
  options: {
    views: {
      kind: 'list',
      usage: 'a,b',
      choices: ['top', 'third', 'first'],
      help: 'the views the scenarios run in (third,first by default)',
    },
    'no-sit': { kind: 'switch', help: 'leave the sitting out' },
    canary: { kind: 'switch', help: 'plant a fault it must catch: one call\'s engine answer spoilt by 0.01' },
    gear: SETUP_OPTIONS.gear,
    weapon: SETUP_OPTIONS.weapon,
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('armIk', {
      gear: options.gear,
      weapon: options.weapon,
      views: options.views,
      noSit: Boolean(options['no-sit']),
      canary: Boolean(options.canary),
    });
  },
  textOf: asText,
  problemsOf: problemsIn,
};
