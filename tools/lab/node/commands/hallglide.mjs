import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { COMMON_OPTIONS } from '../optionKit.mjs';
import { asText, problemsIn } from '../commandKit.mjs';

export default {
  summary: 'switch from above to the shoulder at the hall entrance and inside, checking for flashes',
  help: 'Check both hall glides for sudden brightness changes and the hall for lingering transparency.',
  options: {
    ...COMMON_OPTIONS,
    film: { kind: 'switch', help: 'save every frame as a numbered JPEG at 60 fps' },
    canary: { kind: 'switch', help: 'let the fog disappear early inside the hall, reproducing the flash' },
  },
  async each(side, options, session) {
    if (options.film) {
      const dir = session.outFor('hallglide');
      mkdirSync(dir, { recursive: true });
      await side.page.exposeFunction('__hallFrame', (i, jpeg) => {
        if (!Number.isSafeInteger(i)) throw new Error('Bad frame number');
        const file = (side.sha ? 'base-' : 'pr-') + String(i).padStart(4, '0') + '.jpg';
        writeFileSync(join(dir, file), Buffer.from(jpeg, 'base64'));
      });
    }
    return side.command('hallGlide', { film: !!options.film, canary: !!options.canary }, {
      ms: 75_000, at: 'switching views in the hall', setBy: 'hallglide.mjs',
    });
  },
  finish(results) { return results.map(([, report]) => asText(report)).join('\n'); },
  textOf: asText, problemsOf: problemsIn,
};
