// Compare daylight on one frozen frame per village view.
import { asText, picturePairs, problemsIn, textWithPictureFiles } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** The game's daylight against the old noon, with optional alternative palettes. */
export default {
  help: 'compare village daylight from above and over the shoulder at noon',
  summary: 'the village at noon from above and over the shoulder, against the old light on the same frame. '
    + 'Checks mean brightness and reports near-white pixels. --palettes adds seven tints, --canary dims the sky and sun.',
  options: {
    palettes: { kind: 'switch', help: 'picture the alternative daylight palettes as well' },
    canary: { kind: 'switch', help: 'check that a dim sky and sun fail the brightness comparison' },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('daylight', { palettes: Boolean(options.palettes), canary: Boolean(options.canary) });
  },
  finish(results, options, session) {
    return textWithPictureFiles(results, session.outFor('daylight'));
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
