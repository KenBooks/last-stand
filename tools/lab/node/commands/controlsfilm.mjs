// One uninterrupted recording per action, on a fresh page.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { COMMON_OPTIONS } from '../optionKit.mjs';
import { asText, problemsIn } from '../commandKit.mjs';
import { graphics, record } from '../controlCapture.mjs';

const takes = ['switch', 'board', 'combat', 'rebind', 'camera'];

/** Record Ranger controls through the browser compositor with trusted input markers. */
export default {
  summary: 'record live Ranger controls with FFmpeg (switch, board, combat, rebind or camera)',
  argument: 'take',
  help: 'record one real-time Ranger take in tools/lab/out/controlsfilm using Chrome and FFmpeg',
  options: { ...COMMON_OPTIONS, class: { ...COMMON_OPTIONS.class, default: 'ranger' } },
  check(options) {
    if (options.class !== 'ranger' || !takes.includes(options._[0])) throw Error('Ranger only: ' + takes.join(', '));
  },
  async each(side, options) {
    const take = options._[0];
    const before = !side.isRepo;
    const page = side.page;
    const folder = join(side.outDir, 'controlsfilm');
    mkdirSync(folder, { recursive: true });
    const path = join(folder, (before ? 'main-' : '') + take);
    const info = await graphics(page);
    writeFileSync(path + '-gpu.json', JSON.stringify(info, null, 2));
    if (!info.engine || /swiftshader|llvmpipe/i.test(info.engine + info.renderer)) throw Error('No hardware adapter');
    await page.evaluate(async take => {
      window.__lab.begin();
      const film = await import('/tools/lab/page/controlFilm.ts');
      await film.readyFilm(window.__lab, take);
    }, take);
    let result;
    const timing = await record(page, path, async () => {
      result = await page.evaluate(async ({ take, before }) => {
        const film = await import('/tools/lab/page/controlFilm.ts');
        return film.playFilm(window.__lab, take, before);
      }, { take, before });
    });
    const text = [timing, info.renderer, ...result.events].join('\n');
    writeFileSync(path + '.txt', text);
    return { text, problems: result.problems };
  },
  textOf: asText,
  problemsOf: problemsIn,
};
