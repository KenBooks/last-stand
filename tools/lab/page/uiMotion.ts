// tools/lab `ui --states kitMotion`: the UI kit's animations as the engine draws them (src/ui/kit/motion.ts), read
// off its frame with the motion the player asked for let back on (the lab runs with reduced motion, which stills
// them all, so no other state sees one). Each is read twice, moving and stilled, and the two held apart where it
// plays: the choice's frame lit to the accent as it unfolds (`dc-flare`) and the band of light swept across it
// (`dc-sweep`), each by its light at a moment of its own; and the save slots' screen fading in (`sv-in`, a rule's
// `enters`), by how far its first frame's picture stands from its picture at rest; and a save slot's pane gliding
// as the cloud moves it (the page's Web Animations, a rule's `animated`), by how far it's drawn from its place. Its
// canary reads the moving side stilled too: none must be found.
import * as renderer from '../../../src/core/renderer';
import { showDecision } from '../../../src/ui/hud';
import { decisionShown as drawnChoice } from '../../../src/ui/decisionPanel';
import { openSaves } from '../../../src/ui/saves';
import { drawnAt } from '../../../src/ui/kit/press';
import { closeDecision } from './uiDecision';
import { readOpaque, type Area } from './pixels';
import type { Lab } from './lab';
import type { Found } from './uiKit';

/** a reading, in levels of 255 */
type Reading = number;
/** a box as the kit draws it (css px) */
type Box = { x: number; y: number; w: number; h: number };

/** when each is read (s after it begins) and the least its moving reading must stand apart from its stilled one */
const FLARE = { at: 1.135, least: 6 };
const SWEEP = { at: 1.2, least: 6 };
const FADE = { at: 0.02, least: 12 };
/** the glide: the pane held this far down (css px, the UI's scale over it) while it plays, and the least it's drawn
 *  moved (px) */
const GLIDE = { down: 80, least: 40 };
/** a glide long enough to stand still while it's read (ms) */
const GLIDE_MS = 100_000;

/** The frame drawn as it stands, `area` read off it in the task that drew it. */
function drawnArea(lab: Lab, area: Area): ImageData {
  const drawing = lab.drawing;
  lab.drawing = true;
  try {
    renderer.render();
  } finally {
    lab.drawing = drawing;
  }
  return readOpaque(area);
}

/** `area`'s mean light as drawn now (each pixel's brightest channel). */
function lightOf(lab: Lab, area: Area): Reading {
  const image = drawnArea(lab, area);
  let sum = 0;
  for (let at = 0; at < image.data.length; at += 4) {
    sum += Math.max(image.data[at], image.data[at + 1], image.data[at + 2]);
  }
  return sum / (image.data.length / 4);
}

/** How far two pictures of one area stand apart: each pixel's largest channel's difference, on average. */
function apartOf(a: ImageData, b: ImageData): Reading {
  let sum = 0;
  for (let at = 0; at < a.data.length; at += 4) {
    const red = Math.abs(a.data[at] - b.data[at]);
    const green = Math.abs(a.data[at + 1] - b.data[at + 1]);
    const blue = Math.abs(a.data[at + 2] - b.data[at + 2]);
    sum += Math.max(red, green, blue);
  }
  return sum / (a.data.length / 4);
}

/** The lab's frames stepped till `seconds` have gone on its clock since `from` (ms). */
async function stepTill(lab: Lab, from: number, seconds: number): Promise<void> {
  const frame = window.__labClock.frame;
  const frames = Math.max(1, Math.round((from + seconds * 1000 - performance.now()) / frame));
  await lab.step(frames);
}

/** The choice's box as drawn whole, read once it's unfolded. */
async function choiceBox(lab: Lab): Promise<Box> {
  showDecision();
  await lab.step(240);
  const box = drawnChoice()?.box;
  closeDecision();
  await lab.step(2);
  if (!box) throw new Error('lab: kitMotion: the choice drew no box');
  return box;
}

/** The save slots' panes as drawn at rest, the screen opened and put away once: its first opening is built, and read
 *  first it stood apart from every opening after. */
async function savesPanes(lab: Lab): Promise<Area> {
  openSaves(true);
  await lab.step(60);
  const panes = document.querySelector('#saves .sv-panes');
  const drawn = panes ? drawnAt(panes) : null;
  openSaves(false);
  await lab.step(30);
  if (!drawn) throw new Error('lab: kitMotion: the save slots\' panes weren\'t drawn');
  return { left: drawn.x, top: drawn.y, width: drawn.w, height: drawn.h };
}

/** The choice read as it unfolds, at the flare's height (its frame's top, right of where the band then lies) and in
 *  the band's middle (its title's rows, faded in by then). */
async function choiceReadings(lab: Lab, box: Box): Promise<{ ring: Reading; band: Reading }> {
  const ring = { left: box.x + box.w * 0.72, top: box.y, width: box.w * 0.22, height: 4 };
  const band = { left: box.x + box.w * 0.46, top: box.y + box.h * 0.12, width: box.w * 0.08, height: box.h * 0.16 };
  const from = performance.now();
  showDecision();
  await stepTill(lab, from, FLARE.at);
  const lit = lightOf(lab, ring);
  await stepTill(lab, from, SWEEP.at);
  const swept = lightOf(lab, band);
  closeDecision();
  await lab.step(2);
  return { ring: lit, band: swept };
}

/** The save slots' panes' first frame against themselves at rest a second on: how far they have still to come. Read
 *  as a mean light, over the window's middle or the panes, a dark screen fading in over a scene as dark (the lobby
 *  after the hall of heroes) read 1.5 levels: the pictures are held apart pixel by pixel. */
async function savesReading(lab: Lab, panes: Area): Promise<Reading> {
  const from = performance.now();
  openSaves(true);
  await stepTill(lab, from, FADE.at);
  const first = drawnArea(lab, panes);
  await stepTill(lab, from, 1);
  const rest = drawnArea(lab, panes);
  openSaves(false);
  await lab.step(30);
  return apartOf(first, rest);
}

/** How far a save slot's pane is drawn from its place while the page glides it, as `moveSlots` in saves.ts does
 *  right after `render()` has written the panes again (that change wakes the kit's tree): held `GLIDE.down` down. With
 *  `still` the page doesn't glide it, as under reduced motion. */
async function glideReading(lab: Lab, still: boolean): Promise<Reading> {
  openSaves(true);
  await lab.step(30);
  const pane = document.querySelector<HTMLElement>('#saves .sv-pane');
  const rest = pane ? drawnAt(pane) : null;
  if (!pane || !rest) throw new Error('lab: kitMotion: no save slot\'s pane was drawn');
  const held = { transform: `translateY(${GLIDE.down}px)` };
  pane.dataset.labGlide = '1';
  const glide = still ? null : pane.animate([held, held], { duration: GLIDE_MS });
  await lab.step(3);
  const moved = (drawnAt(pane)?.y ?? rest.y) - rest.y;
  glide?.cancel();
  delete pane.dataset.labGlide;
  openSaves(false);
  await lab.step(30);
  return moved;
}

/** Every reading, moving (`still` false) or stilled. */
async function readAll(lab: Lab, box: Box, panes: Area, still: boolean):
  Promise<{ ring: Reading; band: Reading; fade: Reading; glide: Reading }> {
  await lab.reduceMotion(still);
  const choice = await choiceReadings(lab, box);
  const fade = await savesReading(lab, panes);
  const glide = await glideReading(lab, still);
  return { ...choice, fade, glide };
}

/** A line, and a problem where `moving` doesn't stand `least` apart from `stilled`. */
function judged(name: string, moving: Reading, stilled: Reading, least: number, found: Found): void {
  const apart = Math.abs(moving - stilled);
  found.lines.push(`  ${name}: ${moving.toFixed(1)} moving, ${stilled.toFixed(1)} stilled (${apart.toFixed(1)} apart)`);
  if (apart < least) {
    found.problems.push(`kitMotion: ${name} isn't drawn (${apart.toFixed(1)} levels apart, ${least} asked)`);
  }
}

/** The kit's animations read off the engine's frame, moving and stilled; with the canary, the moving side stilled
 *  too (each must then read as not drawn). The lab's reduced motion is put back after. */
export async function kitMotion(lab: Lab, canary: boolean): Promise<Found> {
  const found: Found = { lines: [], problems: [] };
  try {
    const panes = await savesPanes(lab);
    const box = await choiceBox(lab);
    const moving = await readAll(lab, box, panes, canary);
    const stilled = await readAll(lab, box, panes, true);
    judged('the choice\'s frame flaring as it opens', moving.ring, stilled.ring, FLARE.least, found);
    judged('the band of light swept across the choice', moving.band, stilled.band, SWEEP.least, found);
    const fading = 'the save slots fading in (its first frame from its rest)';
    judged(fading, moving.fade, stilled.fade, FADE.least, found);
    judged('a save slot gliding (px from its place)', moving.glide, stilled.glide, GLIDE.least, found);
  } finally {
    await lab.reduceMotion(true);
  }
  return found;
}
