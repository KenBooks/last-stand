// `npm run lab -- marker`: Hailfletch's marker over its area as the player holds it (page/marker.ts), filmed with
// `--film`.
import { asText, fixtureFrom, problemsIn } from '../commandKit.mjs';
import { COMMON_OPTIONS, SETUP_OPTIONS } from '../optionKit.mjs';
import { filmWritten } from '../sceneFilm.mjs';

/** the film's frame rate: a picture every other frame of the lab's 60 */
const FILM_RATE = 30;

/** A run's lines: what each side read, then the film written where one was asked. */
function said(results, options, dir) {
  const read = [...results].map(([side, result]) => `${side.filePrefix}${result?.text ?? 'nothing read'}`);
  if (!options.film) return read.join('\n');
  return [...read, filmWritten(results, dir, FILM_RATE)].join('\n');
}

/** `lab marker`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'Hailfletch held 3 s over the shoulder (the ranger): its marker over the area (fx/castMarker.ts) shown '
    + 'through the hold, one a cast, its arrow over the area\'s middle on the screen, bobbing up and down at least '
    + '4 px, and gone within 40 frames of the key let go; `--film` films the hold at 30 fps in out/marker/film; '
    + '`--canary` holds it still, which must be caught',
  help: 'Hailfletch\'s marker shown, placed, bobbing and gone (--class ranger)',
  options: {
    canary: { kind: 'switch', help: 'the marker held still: its bob must be caught' },
    film: { kind: 'switch', help: 'film the hold at 30 fps, in out/marker/film' },
    ...SETUP_OPTIONS,
    ...COMMON_OPTIONS,
  },
  each: (side, options) => side.command('marker', {
    fixture: fixtureFrom(options),
    canary: Boolean(options.canary),
    film: Boolean(options.film),
  }),
  finish: (results, options, session) => said(results, options, session.outFor('marker')),
  textOf: asText,
  problemsOf: problemsIn,
};
