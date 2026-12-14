// `npm run lab -- biomeintro`: its command line (help, options) and its work on a side (node/commands/AGENTS.md).
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { asText, problemsIn, textWithPictureFiles } from '../commandKit.mjs';
import { labError } from '../errors.mjs';
import { COMMON_OPTIONS } from '../optionKit.mjs';

/** `lab biomeintro`, as the command line reads it and each side runs it (node/commands/AGENTS.md). */
export default {
  summary: 'Crypt and Thornwood first visits, camera motion, brightness, countdown, pause and return, '
    + 'first-person keyboard and touch skips, reduced motion and screen sizes (`--canary`: ignored holds only, '
    + '`--film`: both scenes through the return to play at 30 fps)',
  help: 'Check and picture the first solo visit to both battlegrounds and the return to play.',
  options: {
    canary: { kind: 'switch', help: 'Run only the ignored keyboard and touch hold checks.' },
    film: { kind: 'switch', help: 'Write 30 fps frames to out/biomeintro-film/<biome>-%04d.jpg.' },
    ...COMMON_OPTIONS,
  },
  check(options) {
    if (options.film && options.canary) throw labError('biomeintro: --film needs the uninterrupted scenes');
  },
  async each(side, options, session) {
    if (options.film) {
      // Stream one frame at a time. Returning two entire films in the report overwhelms the browser.
      const dir = session.outFor('biomeintro-film');
      mkdirSync(dir, { recursive: true });
      await side.page.exposeFunction('__labIntroFrame', (biome, index, jpeg) => {
        if (!['crypt', 'forest'].includes(biome) || !Number.isSafeInteger(index)) throw labError('Bad film frame');
        const file = `${side.filePrefix ?? ''}${biome}-${String(index).padStart(4, '0')}.jpg`;
        writeFileSync(join(dir, file), Buffer.from(jpeg, 'base64'));
      });
    }
    return side.command('biomeIntroHere', { canary: Boolean(options.canary), film: Boolean(options.film) }, {
      ms: 120_000, at: 'the two battlegrounds', setBy: 'biomeintro.mjs',
    });
  },
  finish(results, options, session) {
    if (options.film) return results.map(([side, result]) => `${side.name}\n${asText(result)}`).join('\n');
    return textWithPictureFiles(results, session.outFor('biomeintro'));
  },
  textOf: asText,
  problemsOf: problemsIn,
};
