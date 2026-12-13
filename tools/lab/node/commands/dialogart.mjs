import { asText, picturePairs, problemsIn, textWithPictureFiles } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

export default {
  summary: 'the campfire and cottage in Play together and the Homestead chooser, moving and still with reduced motion',
  help: 'Check the two dialog illustrations on screen and the controls beside them.',
  options: {
    canary: { kind: 'switch', help: 'freeze the moving scene and catch the missing motion' },
    film: { kind: 'switch', help: 'capture both illustrations at 30 fps for four seconds' },
    ...COMMON_OPTIONS,
  },
  each(side, options) {
    return side.command('dialogArt', { canary: !!options.canary, film: !!options.film });
  },
  finish(results, options, session) {
    return textWithPictureFiles(results, session.outFor('dialogart/frames'));
  },
  textOf: asText,
  problemsOf: problemsIn,
  pictures: picturePairs,
};
