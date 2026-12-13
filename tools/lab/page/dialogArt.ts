// Sample the engine's actual artwork, not the picture key or the clock.
// The surroundings of the dialog include a moving village, so crop to the art.
import { boxOf, type Lab, type Pictured, type Report } from './lab';
import coop from './uiStates/coop';
import homestead from './uiStates/homestead';

const scenes = [
  { name: 'camp', state: coop, selector: '.coop-create .coop-camp', control: '#btn-coop-host' },
  { name: 'house', state: homestead, selector: '.home-scene', control: '.home-row' },
];

export async function checkDialogArt(lab: Lab, { canary, film }: { canary: boolean; film: boolean }): Promise<Report> {
  const moments: Pictured[] = [], lines: string[] = [], problems: string[] = [];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  for (const { name, state, selector, control } of scenes) {
    for (const reduced of [true, false]) {
      try {
        await lab.reduceMotion(reduced || canary);
        await state.open(lab);
        await lab.step(36);
        const area = () => boxOf(document.querySelector(selector)!);
        const button = () => boxOf(document.querySelector(control)!);
        const { x, y, width, height } = area();
        if (width < 100 || height < 35) {
          problems.push(name + ': illustration missing (use a desktop viewport)');
          continue;
        }
        const position = () => [area(), button()].map(r => [r.x, r.y, r.width, r.height].join(',')).join('/');
        const start = position();
        const record = film && !reduced;
        // In the ordinary check sample only the focus of each illustration.
        // A moving cloud over the moon mustn't pass for a dancing fire.
        const clip = film ? { x, y, width, height } : { x: x + width * .42, y, width: width * .16, height };
        const count = record ? 120 : 6;
        const seen = new Set<string>();
        for (let i = 0; i < count; i++) {
          if (i) await lab.step(record ? 2 : 9);
          if (position() !== start) {
            problems.push(name + ': illustration or control moved');
            break;
          }
          const id = name + (reduced ? '-still-' : '-') + String(i).padStart(3, '0');
          const picture = await lab.screenNow(id, [], clip);
          seen.add(picture.tiles[0].png);
          if (record || !i) moments.push(picture);
        }
        const moving = seen.size > count / 2;
        if (reduced && seen.size !== 1) problems.push(name + ': moved under reduced motion');
        if (!reduced && moving === canary) problems.push(name + (canary ? ': freeze missed' : ': motion missing'));
        lines.push(name + (reduced ? ' reduced' : canary ? ' frozen canary' : ' moving')
          + ' ' + seen.size + ' distinct ' + (seen.size === 1 ? 'frame' : 'frames') + ' of ' + count);
      } finally {
        await state.close(lab);
        await lab.reduceMotion(still);
      }
    }
  }
  return { moments, problems, text: lines.join('\n') };
}
