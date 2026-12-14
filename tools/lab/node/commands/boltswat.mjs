// Record the same cast from a wide view or closer to the warrior.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { asText, problemsIn } from '../commandKit.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

export default {
  help: 'record the Witch’s bolt returning to her, or check an equipped control',
  summary: 'a Rift Witch casting at the bare-handed Warrior, her own bolt returning and striking her',
  options: {
    ...COMMON_OPTIONS,
    class: { ...COMMON_OPTIONS.class, default: 'warrior' },
    close: { kind: 'switch', help: 'camera closer to the warrior' },
    film: { kind: 'switch', help: 'write 60 fps JPEG frames of the cast and return' },
    canary: { kind: 'switch', help: 'equip the Warrior and check that the bolt stays hostile' },
  },
  each(side, options) {
    return side.command('boltswat', { film: !!options.film, close: !!options.close, canary: !!options.canary });
  },
  finish(results, options, session) {
    return results.map(([side, result], i) => {
      const angle = options.close ? 'close' : 'wide';
      const dir = join(session.outFor('boltswat'), (options.canary ? 'equipped-' : '') + angle + i);
      mkdirSync(dir, { recursive: true });
      for (const [index, frame] of result.frames.entries()) {
        if (frame) writeFileSync(join(dir, index + '.jpg'), Buffer.from(frame.split(',')[1], 'base64'));
      }
      return side.name + ' ' + result.text + ' in ' + dir;
    }).join('\n');
  },
  textOf: asText,
  problemsOf: problemsIn,
};
