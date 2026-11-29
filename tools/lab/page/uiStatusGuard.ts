// tools/lab ui `statusGuard`: a second effect's tooltip in the hero's own words (from play: "tooltips need to be
// relevant to the current class being played"). His guard broken in a run, the mouse moved onto its icon: the tooltip
// must name it, and its words speak of raising a shield exactly when he holds one (a warrior with a shield is told he
// can't raise it; a mage or a ranger, with none, never hears of one). Pictured round the icon with the tooltip open,
// one picture a class (`--class warrior`, `mage`, `ranger`). Its canary judges the other hero's words (the shield's
// where he has none, none where he has one), which must be found.
import type { Lab, PagePoint, Pictured } from './lab';
import type { Found, Planted } from './uiKit';
import { G } from '../../../src/state';
import { BLOCK } from '../../../src/data/balance';
import { STATUS } from '../../../src/data/statusEffects';
import { NO_WAYS, statusWords } from '../../../src/ui/statusWords';
import { hideTooltip } from '../../../src/ui/tooltip';
import { iconAt, tooltipName } from './uiStatus';

/** the screen round the icon pictured with the tooltip open (css px) */
const PICTURED = { width: 420, height: 220 };
/** the canary's plant */
export const STATUS_GUARD_CANARY: Planted = {
  name: 'the other hero\'s words',
  what: 'a broken guard\'s words for a hero with the other hand (a shield or none)',
};

let tooltipShot: Pictured | null = null;

/** The state's picture of the broken guard's tooltip, taken as its check opened it. */
export const statusGuardPictures = async (): Promise<Pictured[]> => (tooltipShot ? [tooltipShot] : []);

/** In a run, his guard broken as a blow past his block breaks it (the state takes a few frames of it). */
export async function openStatusGuard(lab: Lab): Promise<void> {
  tooltipShot = null;
  G.player.guardBroken = G.time + BLOCK.guardBreak;
  await lab.step(1);
}

/** His guard whole again and the tooltip put away. */
export async function closeStatusGuard(lab: Lab): Promise<void> {
  G.player.guardBroken = -1;
  hideTooltip();
  await lab.step(1);
}

/** What the open tooltip says the effect does, or '' while it's hidden. */
function shownWords(): string {
  const tip = document.querySelector<HTMLElement>('#tooltip');
  if (!tip || tip.classList.contains('hidden')) return '';
  return tip.querySelector('.tt-desc')?.textContent ?? '';
}

/** A broken guard's words read against his shield: a shield spoken of exactly when he holds one. */
function wordsFault(words: string, shield: boolean): string | null {
  const spoken = /shield/i.test(words);
  if (spoken === shield) return null;
  const holds = shield ? 'holds a shield' : 'holds no shield';
  return `the broken guard's words ${spoken ? 'speak of' : 'never name'} a shield, and he ${holds}: "${words}"`;
}

/** The mouse moved onto the broken guard's icon: its tooltip's name and words read, and pictured. */
export async function statusGuardShown(canary: boolean, lab: Lab): Promise<Found> {
  const problems: string[] = [];
  const say = (problem: string): number => problems.push(`statusGuard: ${problem}`);
  const icon = iconAt('guardBroken');
  if (!icon) return { lines: ['  no broken guard\'s icon'], problems: ['statusGuard: the row shows no broken guard'] };
  await lab.mouseTo(icon);
  await lab.step(1);
  const name = tooltipName();
  const words = shownWords();
  const clip = { x: Math.max(0, icon.x - 60), y: Math.max(0, icon.y - PICTURED.height + 40), ...PICTURED };
  tooltipShot = await lab.screen('statusGuard: the broken guard\'s tooltip', [], clip);
  await lab.mouseTo(away());
  hideTooltip();
  const shield = G.player.gear.shield;
  if (name !== STATUS.guardBroken.name) say(`the tooltip names "${name}", not ${STATUS.guardBroken.name}`);
  const fault = wordsFault(words, shield);
  if (fault) say(fault);
  if (canary) {
    const other = statusWords('guardBroken', { ...NO_WAYS, shield: !shield });
    const planted = wordsFault(other, shield);
    if (planted) say(`${planted} (${STATUS_GUARD_CANARY.name} planted)`);
  }
  const lines = [`  ${shield ? 'with' : 'without'} a shield: ${name || 'no tooltip'}, "${words}"`];
  return { lines, problems };
}

/** A point over the world, off the HUD, where the mouse is left. */
const away = (): PagePoint => ({ x: innerWidth / 2, y: innerHeight / 3 });
