// `npm run lab -- yard`: every skill the hero can cast, cast in the village's training yard at its dummies, empty
// spots and past its fence (page/yard.ts; in full: commands/yard.md).
import { asText, fixtureFrom, picturePairs, problemsIn, textWithPictureFiles } from '../commandKit.mjs';
import { COMMON_OPTIONS, SETUP_OPTIONS } from '../optionKit.mjs';

/** `lab yard`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'every skill the hero can cast with his gear, cast in the training yard at each dummy, four empty spots '
    + 'and past its fence: each must land where aimed, strike the dummy aimed at and send nothing past the fence',
  help: 'every skill the hero can cast with his gear (--class, --gear), cast in the village\'s training yard as the '
    + 'player casts it, at each of its three dummies, at four empty spots and 2 m past its far fence: each must land '
    + 'where it was aimed (an area, an arrival, a lure, a lit strike, a shot\'s line), register on the dummy aimed '
    + 'at, and send nothing past the fence\'s fade band',
  options: {
    skills: { kind: 'list', usage: 'a,b', help: 'only these skills (impl or name; every castable one by default)' },
    canary: { kind: 'switch', help: 'every frame\'s aim pinned to the yard\'s middle: the landings must catch it' },
    pictures: { kind: 'switch', help: 'the yard from above as each skill with a landing is aimed at each dummy' },
    ...SETUP_OPTIONS,
    ...COMMON_OPTIONS,
  },
  each: (side, options) => side.command('yard', {
    fixture: fixtureFrom(options),
    skills: options.skills ?? [],
    canary: Boolean(options.canary),
    pictures: Boolean(options.pictures),
  }),
  finish: (results, _options, session) => textWithPictureFiles(results, session.outFor('yard')),
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
