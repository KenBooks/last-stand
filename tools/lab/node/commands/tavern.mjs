// `npm run lab -- tavern`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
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
    film: { kind: 'choice', choices: ['barWipe', 'carry', 'turn'], usage: 'barWipe|carry|turn', help: 'record a wipe, long-table pickup or turns as a normal-speed MP4 (ffmpeg)' },
    canary: { kind: 'switch', help: 'the ale made a cast he may walk through, which must be caught' },
    looks: { kind: 'switch', help: 'the keeper pictured from the angles of Kenneth\'s round 3 alone (page/keeperLooks.ts)' },
    moments: {
      kind: 'list',
      usage: 'a,b',
      choices: ['chores', 'barWipe', 'furniture', 'carry', 'quiet', 'barCall', 'turn', 'barWipeAbove', 'heroDrink'],
      help: 'with --looks: only these moments, as the player sees them (page/keeperMoments.ts): his broom, rag, cask and '
        + 'mugs and the hero\'s put-down (chores; with --canary, as they were before Kenneth\'s notes), the bar wiped '
        + 'with the hero at it and from above, by the furniture, a mug carried, his quiet tasks, the bar\'s call, his '
        + 'turn beside the old one, the hero sat with a mug and walking as he drinks',
    },
    parts: {
      kind: 'list',
      usage: 'a,b',
      choices: ['eyes', 'seated', 'touch', 'cost', 'boost', 'ways', 'turnback', 'pickups', 'broomback', 'hops'],
      help: 'run only the named checks: first-person or seated drinking, touch buttons, room costs, ale in a run, or '
        + 'his walks with a hero in his way (his gait, hands and the furniture read as in his day), or him called back '
        + 'as he walks, or a dirty mug taken up at every spot round every table, his body read against every bench and '
        + 'stool, or short walks and pivots (hops)',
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
  check({ parts, looks, moments, canary, scenarios, film }) {
    if (film && (parts || looks || canary)) throw labError('tavern: --film runs on its own');
    if (scenarios && !parts?.includes('pickups')) throw labError('tavern: --scenarios names pickups\' spots: give --parts pickups');
    if (parts && (looks || moments)) throw labError('tavern: --parts cannot be combined with --looks or --moments');
    if (moments && !looks) throw labError('tavern: --moments names moments to picture: give --looks');
    if (parts?.includes('cost') && canary) throw labError('tavern: the cost check has no separate canary');
  },
  each(side, options) {
    const { canary, looks, moments, parts, scenarios } = options;
    return side.command('tavern', { canary: Boolean(canary), looks: Boolean(looks), moments, parts, scenarios, film: options.film });
  },
  // (its moments written: the keeper's tasks, the talk, the steps of a mug's round, the drink and its first person)
  finish(results, options, session) {
    if (options.film) {
      const dir = session.outFor('tavern');
      mkdirSync(dir, { recursive: true });
      return results.map(([side, report]) => {
        if (report.problems.length) return asText(report);
        const file = join(dir, `${side.filePrefix}${options.film}.mp4`);
        execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate',
          String(report.fps), '-vcodec', 'mjpeg', '-i', 'pipe:0', '-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2',
          '-c:v', 'libx264', '-threads', '2', '-crf', '17', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file],
        { input: Buffer.concat(report.frames.map((frame) => Buffer.from(frame, 'base64'))), timeout: 30000 });
        return `${side.name}: ${report.text}\n${file}`;
      }).join('\n');
    }
    return textWithMoments(results, session.outFor('tavern'), session.browser);
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
  countsCompiles: true,
};
