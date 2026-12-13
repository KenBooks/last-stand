// Start through the actual War Table so main remembers where the run began.
// End a Gauntlet with its normal results screen, or hold Abandon over a live Custom Battle.
import { G } from '../../../src/state';
import { trialOver } from '../../../src/game/run';
import { ABANDON_HOLD_MS } from '../../../src/ui/menus';
import { tableCover } from '../../../src/ui/warTableReturn';
import { openCustomBattle } from './customBattle';
import { middleOf, realWait, type Lab, type Pictured, type Report } from './lab';

export async function tableReturn(lab: Lab, canary: boolean, film = false): Promise<Report> {
  const lines: string[] = [], problems: string[] = [], moments: Pictured[] = [];
  const click = (selector: string) => lab.clickOn(document.querySelector<HTMLElement>(selector)!);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  for (const route of ['win', 'abandon', 'reduced'] as const) {
    // Canary forces an instant cut where the win check expects a fade.
    await lab.reduceMotion(route === 'reduced' || (canary && route === 'win'));
    await openCustomBattle(lab);
    if (route !== 'abandon') await click('.war-mode[data-m="gauntlet"]');
    await lab.step(18);
    await click('#btn-start');
    await lab.until(() => G.mode === 'run' && !!G.run?.training, 900, 'no War Table battle');
    await lab.step(90);
    if (route === 'abandon') {
      await lab.step(1, () => ({ keys: ['escape'] }));
      await lab.step(20);
      const at = middleOf(document.getElementById('btn-abandon')!);
      await lab.mouseDown(at);
      await realWait(ABANDON_HOLD_MS + 300);
      await lab.mouseUp(at);
    } else {
      trialOver(90, true, 10, 20);
      await lab.step(30);
      if (!G.run?.trialEnd?.won) throw new Error('Gauntlet result missing');
      if (route === 'win') moments.push(await lab.screenNow('result'));
      await click('#btn-summary');
    }
    let before = 0, after = 0, covered = false, largest = 0, last = 0;
    for (let frame = 0; frame < 120; frame++) {
      await lab.step(1);
      const menu = G.mode === 'menu', alpha = tableCover();
      if (route === 'win' && film && frame % 3 === 0)
        moments.push(await lab.screenNow('return-' + String(frame / 3).padStart(3, '0')));
      largest = Math.max(largest, Math.abs(alpha - last));
      last = alpha;
      if (route === 'reduced') {
        if (!menu || alpha) problems.push('Reduced motion delayed the return');
        break;
      }
      if (menu && !covered) {
        covered = true;
        if (alpha < 0.999) problems.push(route + ': exposed the scene change');
      }
      if (menu && !alpha) break;
      if (alpha > 0 && alpha < 1) {
        if (menu) after++; else before++;
        if (route === 'win' && (menu ? after === 24 : before === 12))
          moments.push(await lab.screenNow(menu ? 'arriving' : 'departing'));
      }
    }
    lines.push(`${route}: ${before} frames out, ${after} in, largest opacity step ${largest.toFixed(3)}`);
    if (route !== 'reduced' && (!covered || before < 10 || after < 20 || largest > 0.12))
      problems.push(route + ': abrupt or absent fade');
    if (G.mode !== 'menu' || G.arena.room !== 'records' || G.run || tableCover()) throw new Error(route + ': no return to the table');
    if (route === 'win') moments.push(await lab.screenNow('homestead'));
  }
  await lab.reduceMotion(reduced);
  return { text: lines.join('\n'), moments, problems };
}
