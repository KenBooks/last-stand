// Switch input while Controls stays open, as on a laptop with a touch screen.
import { SKILL_KEYS } from '../../../../src/loot/loadout';
import type { Lab, Pictured } from '../lab';
import { caught, type Found, type Steps } from '../uiKit';
import { keyboardWhole } from '../uiKeyboard';
import { closePause, openPause, pauseShown } from '../uiPause';

const STALE = { name: 'wrong controls', what: 'the keyboard kept after a tap' };
const PANEL = '#pause .controls-help';
// Both the dev shortcuts and the extra title row are absent in production.
const DEV_ROWS = '#pause .dv-help, #pause .dv-mode-label';
let gestures: Pictured;
const layouts: Pictured[] = [];

/** Check the same open tab at desktop, phone and tablet sizes without booting the village for each one. */
const SIZES = [[1024, 700], [1920, 1080], [844, 390], [1180, 820], [820, 1180], [3840, 2160], [1280, 720, 3]];

/** The visible title takes no action. Find its new centre after each change in menu height. */
function titleCentre() {
  const box = document.querySelector('#pause .pb-title')!.getBoundingClientRect();
  if (!box.width || !box.height) throw new Error('controlsInput: the pause title is hidden');
  const at = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
  if (!document.elementFromPoint(at.x, at.y)?.closest('#pause .pb-title')) {
    throw new Error('controlsInput: the pause title is covered');
  }
  return at;
}

function controls(touch: boolean): Found {
  const found = pauseShown('controls');
  const panel = document.querySelector(PANEL)!;
  const keyboard = panel.querySelector('.kb');
  const mouse = panel.querySelector('.ms');
  const guide = panel.querySelector('.thumb-guide');
  const input = touch ? 'touch' : 'mouse';
  const correct = touch ? guide && !keyboard && !mouse : keyboard && mouse && !guide;
  if (document.body.classList.contains('touch') !== touch) found.problems.push(`input did not change to ${input}`);
  if (!correct) found.problems.push(`${STALE.name} for ${input}`);
  if (touch && guide) {
    const diagram = guide.querySelector('.thumb-skills');
    if (!guide.querySelector('.thumb-stick') || !diagram || diagram.children.length !== SKILL_KEYS.length) {
      found.problems.push('incomplete touch diagram');
    }
    if (guide.scrollWidth > guide.clientWidth + 1) found.problems.push('touch guide too wide');
  }
  found.lines.push(`  ${input}: ${keyboard ? 'keyboard and mouse' : 'gestures'}`);
  return found;
}

async function sizes(lab: Lab): Promise<Found> {
  const original = { width: innerWidth, height: innerHeight, ratio: devicePixelRatio };
  const lines: string[] = [];
  const problems: string[] = [];
  try {
    for (const [width, height, ratio = 1] of SIZES) {
      await lab.showOn({ width, height, ratio });
      const label = `${width}x${height}@${ratio}`;
      const touch = controls(true);
      if (height === 390 || height === 1180) {
        layouts.push(await lab.screen(height === 390 ? 'controlsPhone' : 'controlsPortrait'));
      }
      await lab.click(titleCentre());
      const mouse = controls(false);
      const keys = keyboardWhole();
      lines.push(`  ${label} touch ${touch.lines[0]}, mouse ${mouse.lines[0]}`);
      for (const issue of [...touch.problems, ...mouse.problems, ...keys.problems]) {
        problems.push(`${label}: ${issue}`);
      }
      await lab.tap(titleCentre());
    }
  } finally {
    await lab.showOn(original);
  }
  return { lines, problems };
}

/** Compare the visible hold cues with the hero's current bindings, including rebound skills. */
function holdCues(lab: Lab): string[] {
  const problems: string[] = [];
  for (const key of SKILL_KEYS) {
    const skill = lab.player.skillAt(key)?.def;
    const held = !!(skill?.channel || skill?.draw || skill?.aimed);
    const selector = key === 'mouse0' ? '.ms-label.lb' : key === 'mouse2' ? '.ms-label.rb'
      : `.kb-key[title^="${key.toUpperCase()}:"]`;
    const cap = document.querySelector(`${PANEL} ${selector}`);
    if (!cap || !!cap.querySelector('em') !== held) problems.push(`incorrect hold cue on ${key}`);
  }
  return problems;
}

async function switchToTouch(canary: boolean, lab: Lab): Promise<Found> {
  layouts.length = 0;
  const mouse = controls(false);
  const keys = keyboardWhole();
  keys.problems.push(...holdCues(lab));
  const panel = document.querySelector(PANEL)!;
  const before = canary ? panel.cloneNode(true) : null;
  await lab.tap(titleCentre());
  if (before) panel.replaceWith(before);
  const touch = controls(true);
  gestures = await lab.screen('controlsTouch');
  const fit = canary ? { lines: [], problems: [] } : await sizes(lab);
  await lab.click(titleCentre());
  const back = controls(false);
  return {
    lines: [...mouse.lines, ...keys.lines, ...touch.lines, ...fit.lines, ...back.lines],
    problems: [...mouse.problems, ...keys.problems, ...touch.problems, ...fit.problems, ...back.problems],
  };
}

const STATE: Steps = {
  order: 145,
  async open(lab) {
    openPause('controls', false);
    document.querySelectorAll(DEV_ROWS).forEach(row => row.classList.add('hidden'));
    await lab.click(titleCentre());
  },
  check: switchToTouch,
  async pictures(lab) {
    return [gestures, await lab.screen('controlsMouse'), ...layouts];
  },
  close() {
    document.querySelectorAll(DEV_ROWS).forEach(row => row.classList.remove('hidden'));
    closePause();
  },
  canary: caught(STALE),
};
export default STATE;
