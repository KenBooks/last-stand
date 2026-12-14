// `lab shownwhole --first`: a first visit's hero chosen on the hero selection screen, the village shown in the hall's
// place, must draw with no pipeline the boot never waited for. From the owner's report K74F-VDJ9 (a new preview, a
// first visit, Auto at Low): "I had white/blank scene again in village... only happens on cold startup": the village
// shown after the pick for 3.4 s with 16 of the plain levels' lit pipelines left out, the sky's colour in place of
// its ground and walls. The boot's last wait drew the hall alone, so nothing waited for the village's own, and on the
// owner's GPU they compiled behind the other heroes' warm-up, a stage at a time (`compileOnce`). The lab's GPU
// compiles them within a frame, so a frame left out says little here: what the village's frames set is read instead
// (`watchSet`), each pipeline by whether a wait under the loading screen saw it compiled (`PipelineAsked.waitedFor`).
// The village opens at one of its starts at random (`START_SPOTS`), the one the boot's last wait drew, and what it
// draws differs by start (the hall's columns under its opened roof from the fountain): the start the pick left him
// at is judged, the others said. The command's canary, a box asking for a pipeline of its own after the boot, must
// be read as never waited for too.
import type { Lab } from './lab';
import { G } from '../../../src/state';
import { Vec3 } from './sceneApi.ts';
import { START_SPOTS } from '../../../src/data/village';
import { groundHeight } from '../../../src/world/ground';
import { faceCamera } from '../../../src/core/renderer';
import { noteGpuFrame, qualityLevel, qualitySetting, sampleHallQuality } from '../../../src/core/quality';
import * as aside from '../../../src/engine/pipelinesAside';
import type { PipelineAsked } from '../../../src/engine/pipelinesAside';
import { hallFocus, hallHeroes, hallOpen } from '../../../src/game/hall';
import { heroShare } from '../../../src/game/warm';
import { closeHeroSelect, heroSelectOpen } from '../../../src/ui/heroSelect';

/** Something a player does, by name (`watch` in shownWhole.ts steps the page after it till it draws whole). */
export interface PickEvent { name: string; act: () => Promise<void> }

/** the most frames waited for the hero in focus to be ready to choose */
const READY_MOST = 1200;
/** the frames drawn at each start: the camera settles onto him there, and what it shows is drawn */
const START_FRAMES = 30;

/** A render pass's prototype, whose `setPipeline` the watch wraps. */
type PassPrototype = { setPipeline(pipeline: object): void };

/** The scene pipelines the frames' passes set while it's on, as the engine's census has each (`PipelineAsked`: a
 *  pipeline compiled aside is a stand-in holding it), and its `stop`. */
export interface SetWatch { asked: Set<PipelineAsked>; stop: () => void }

/** Watches the scene pipelines the frames set from now till `stop`. */
export function watchSet(): SetWatch {
  const holder = globalThis as unknown as { GPURenderPassEncoder?: { prototype: PassPrototype } };
  const prototype = holder.GPURenderPassEncoder?.prototype;
  const asked = new Set<PipelineAsked>();
  if (!prototype) return { asked, stop: () => undefined };
  const setPipeline = prototype.setPipeline;
  prototype.setPipeline = function (this: PassPrototype, pipeline: object): void {
    const census = (pipeline as { asked?: PipelineAsked }).asked;
    if (census) asked.add(census);
    setPipeline.call(this, pipeline);
  };
  const stop = (): void => {
    prototype.setPipeline = setPipeline;
  };
  return { asked, stop };
}

/** The parts of a layer the two rounds draw (Bulwark's `LAYER_PART`: 1 its whole pixels, 2 its ghosts), which the
 *  engine draws only while a room is opened whole, and the game opens none till their pipelines have compiled
 *  (`ROOMS` in src/engine/ahead.ts): asked behind the lobby by design, they never leave a draw out. */
const ROUNDS_PARTS = new Set([1, 2]);

/** Which part of a layer a pipeline draws, by its vertex stage's constant (0: none of a layer's, or the one round). */
function layerPart(pipeline: PipelineAsked): number {
  const vertex = (pipeline.descriptor as { vertex?: { constants?: Record<string, number> } }).vertex;
  return vertex?.constants?.LAYER_PART ?? 0;
}

/** Whether a wait under the loading screen saw it compiled (a commit before `waitedFor`: whether the boot asked). */
function waitedFor(pipeline: PipelineAsked): boolean {
  return (pipeline as { waitedFor?: boolean }).waitedFor ?? pipeline.booting;
}

/** Whether it draws a result kept (the sight map, a bake: `KEPT` in pipelinesAside.ts), made there and then if it's
 *  needed before it has compiled, never left out (read off the module whole: a commit without `KEPT` has none). */
function madeWhenNeeded(pipeline: PipelineAsked): boolean {
  const kept = (aside as { KEPT?: ReadonlySet<string> }).KEPT;
  const label = (pipeline.descriptor as { label?: string }).label ?? '';
  return kept?.has(label) ?? false;
}

/** The pipelines among `asked` no wait under the loading screen saw compiled, which a busy GPU leaves undrawn: the
 *  rooms' rounds aside, which nothing draws with till they've compiled, and what's made when needed. */
export const unwaitedFor = (asked: Iterable<PipelineAsked>): PipelineAsked[] => [...asked].filter((pipeline) =>
  !waitedFor(pipeline) && !ROUNDS_PARTS.has(layerPart(pipeline)) && !madeWhenNeeded(pipeline));

/** Whether the page opened on a first visit's hero selection screen, the hall in the village's place. */
export const onFirstHall = (): boolean => heroSelectOpen() && hallOpen();

/** A frame stepped with the browser let go first, so what compiles aside comes in on its own time. */
async function frame(lab: Lab): Promise<void> {
  await window.__labClock.realFrame();
  await lab.step(1);
}

/** Steps the page until the hero in focus is ready to be chosen. */
async function focusReady(lab: Lab): Promise<void> {
  for (let frames = 0; frames < READY_MOST; frames++) {
    const { player } = hallHeroes()[hallFocus()];
    if (heroShare(player.cls.model) >= 1) return;
    await frame(lab);
  }
  throw new Error('lab: shownwhole: the hero in focus on the hero selection screen never came ready');
}

/** The hero in focus chosen, as the screen's own choice chooses him: the hall taken down, the village shown. */
function chooseFocus(): void {
  const { id, profile } = hallHeroes()[hallFocus()];
  closeHeroSelect({ id, profile });
}

/** The first visit's pick: the hero in focus chosen as soon as he's ready, the warm-ups behind still running. */
export function firstPick(lab: Lab): PickEvent {
  const act = async (): Promise<void> => {
    await focusReady(lab);
    chooseFocus();
  };
  return { name: 'a first visit: the hero chosen, the village shown', act };
}

/** TM2G-6JPJ: a first visit's fast hall steps from Low to Medium before the pick. Keep the GPU's
 *  new pipelines pending until the pick so even a warm browser cache exercises the race. */
export async function previewHall(): Promise<void> {
  if (qualitySetting() !== 'auto' || qualityLevel() !== 'low') throw new Error('expected Auto at Low');
  for (let i = 0; i < 300 && qualityLevel() === 'low'; i++) {
    noteGpuFrame(4.85);
    sampleHallQuality(1 / 60);
  }
  if (qualityLevel() !== 'medium') throw new Error('expected the hall preview at Medium');
}

/** What the village's frames set at one of its starts, and which of those the boot never waited for. */
export interface AtStart { name: string; set: number; late: PipelineAsked[] }

/** Each of the village's starts stood at in turn, as the boot opens at one (`openAtOneOfTheStarts` in main.ts), its
 *  frames drawn and what they set read. */
export async function atEachStart(lab: Lab): Promise<AtStart[]> {
  const starts: AtStart[] = [];
  for (const start of START_SPOTS) {
    const [x, z] = start.at;
    G.player.place(new Vec3(x, groundHeight(x, z), z), start.facing);
    faceCamera(start.facing);
    const set = watchSet();
    try {
      for (let frames = 0; frames < START_FRAMES; frames++) await frame(lab);
    } finally {
      set.stop();
    }
    starts.push({ name: start.name, set: set.asked.size, late: unwaitedFor(set.asked) });
  }
  return starts;
}
