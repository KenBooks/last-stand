// `npm run lab -- tavern`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { picturePairs, asText, problemsIn, textWithMoments } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';
import { labError } from '../errors.mjs';

/** `lab tavern`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'the tavern\'s keeper and his ale (`--class`: his tasks run and pictured; talked to by E, the card within '
    + 'the window and a free beer its first reply; the beer poured and slid across, waiting on the bar, taken up by E and '
    + 'put down or drunk by its choice, standing still with W held or sat on a bar stool, the mug in his hand and its rim '
    + 'at his lips at each swallow; the ale\'s health boost through a run; his shirt\'s stripes across its seams; every '
    + 'mug accounted for every '
    + 'frame, taken empty, set down, collected, washed, dried and shelved, running out of clean mugs and of all of them; '
    + 'his planted feet never sliding, his hands never jumping, his body never in a counter, no mug in the air; the '
    + 'drink through the eyes, the mug in view at every beat; engine pipeline requests on the frames drawn; '
    + '`--parts eyes,seated,touch,cost,boost,ways,turnback,pickups,broomback` for focused checks; `--canary` plants regressions; '
    + 'in co-op `coop --scenarios tavern`; in full in `commands/tavern.md`)',
  help: "the tavern's keeper and his ale: his tasks, the beer poured, slid across and drunk standing still, every mug "
    + 'accounted for every frame, his feet, hands and body against the counters, and the drink through the eyes',
  options: {
    canary: { kind: 'switch', help: 'the ale made a cast he may walk through, which must be caught' },
    looks: { kind: 'switch', help: 'the keeper pictured from the angles of Kenneth\'s round 3 alone (page/keeperLooks.ts)' },
    round5: {
      kind: 'switch',
      help: 'with --looks: round 5\'s moments alone as the player sees them; with --canary too, as they were before it',
    },
    round7: {
      kind: 'switch',
      help: 'with --looks: round 7\'s moments alone as the player sees them (the bottles tidied, his quiet tasks, the '
        + 'bar\'s call once he\'s served the hero and as a talk opens)',
    },
    round6: {
      kind: 'switch',
      help: 'with --looks: round 6\'s moments alone as the player sees them (the bar wiped, the turn beside the old one, '
        + 'a stool sat with a mug, walking while drinking)',
    },
    parts: {
      kind: 'list',
      usage: 'a,b',
      choices: ['eyes', 'seated', 'touch', 'cost', 'boost', 'ways', 'turnback', 'pickups', 'broomback'],
      help: 'run only the named checks: first-person or seated drinking, touch buttons, room costs, ale in a run, or '
        + 'his walks with a hero in his way (his gait, hands and the furniture read as in his day), or him called back '
        + 'as he walks, or a dirty mug taken up at every spot round every table, his body read against every bench and '
        + 'stool (round 9)',
    },
    scenarios: {
      kind: 'list',
      usage: 'a,b',
      choices: [
        'smallTable-0', 'smallTable-90', 'smallTable-180', 'smallTable-270',
        'longTable-west-north', 'longTable-west-middle', 'longTable-west-south',
        'longTable-east-north', 'longTable-east-middle', 'longTable-east-south', 'longTable-north', 'longTable-south',
        'partyTable-0', 'partyTable-90', 'partyTable-180', 'partyTable-270',
      ],
      help: 'with --parts pickups: only the named spots a mug is left at, while tuning one (every one by default)',
    },
    ...COMMON_OPTIONS,
  },
  check({ parts, looks, round5, round6, round7, canary, scenarios }) {
    if (scenarios && !parts?.includes('pickups')) throw labError('tavern: --scenarios names pickups\' spots: give --parts pickups');
    if (parts && (looks || round5 || round6 || round7)) {
      throw labError('tavern: --parts cannot be combined with --looks, --round5, --round6 or --round7');
    }
    if (parts?.includes('cost') && canary) throw labError('tavern: the cost check has no separate canary');
  },
  each(side, options) {
    const { canary, looks, round5, round6, round7, parts, scenarios } = options;
    return side.command('tavern', {
      canary: Boolean(canary), looks: Boolean(looks), round5: Boolean(round5), round6: Boolean(round6),
      round7: Boolean(round7), parts, scenarios,
    });
  },
  // (its moments written: the keeper's tasks, the talk, the steps of a mug's round, the drink and its first person)
  finish(results, options, session) {
    return textWithMoments(results, session.outFor('tavern'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
  countsCompiles: true,
};
