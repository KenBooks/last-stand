// tools/lab `posetape`: every foe's pose written down as a wave comes at the hero (each call to a foe model's
// `animate`: what it was given, and every node it may move before and after), for Bulwark's port of the poses
// (`src/motion/poses/`) to replay with no browser (`cargo run --profile harness --bin poses -- <tape>`): there the
// port is held to the page's nodes call for call, and timed natively. The first stage of the crowd in the engine
// (Bulwark's docs/crowd.md: posing in script and writing every joint was 24 of 40 ms at ten times wave 36's foes).
import { G } from '../../../src/state';
import { Mesh, type Node } from '../../../src/engine/api/index.ts';
import type { AnimState, Model } from '../../../src/types';
import type { Enemy } from '../../../src/entities/enemy';
import type { BiomeId } from '../../../src/data/biomes';
import type { Lab, Report } from './lab';
import { waveCome } from './perfWave';
import { heroUnhurt } from './crowdTimes';
import { TapeWriter, base64Of } from './tapeWriter';

/** What `lab posetape` takes. */
export interface PoseTapeOptions {
  /** the battleground the wave comes in */
  biome: BiomeId;
  /** the wave that comes (36 by default) */
  wave?: number;
  /** frames written down once it has come */
  frames?: number;
  /** the canary: one call's nodes given back moved, which the replay must find unlike the port's */
  canary?: boolean;
}

/** What `lab posetape` gives back: its report and the tape, base64 (node writes it to a file). */
export interface PoseTapeReport extends Report {
  tape: string;
}

/** the tape's first eight bytes (its format's name and version) */
const MAGIC = 'POSES1\0\0';
const WAVE = 36;
const FRAMES = 120;
/** the canary's call, and how far it moves its first node's place's x */
const CANARY_CALL = 200;
const CANARY_MOVE = 0.01;

/** the rig's joints by name, in the order the port's `Named` takes them */
const NAMED = [
  'root', 'body', 'hips', 'spine', 'chest', 'neck', 'head', 'thighL', 'thighR', 'kneeL', 'kneeR', 'ankleL', 'ankleR',
  'shoulderL', 'shoulderR', 'elbowL', 'elbowR', 'handL', 'handR',
] as const;
/** euler orders as the port numbers them (`Order::from_index`) */
const ORDERS = ['XYZ', 'YXZ', 'ZXY', 'ZYX', 'YZX', 'XZY'];

/** One body's rig as the replay builds it: its kind, its nodes depth first with their parents, its named joints and
 *  parts by their index among them, its shoulders' rest. */
interface Rig {
  kind: string;
  nodes: Node[];
  parents: number[];
  named: number[];
  parts: [string, number[]][];
  shoulderRests: number[];
}

/** One call as made: its body, what it was given, its nodes before and after. */
interface Call {
  rig: number;
  given: AnimState;
  before: number[];
  after: number[];
}

/** A body's part's nodes, one or a list. */
function nodesOfPart(part: Node | readonly Node[]): readonly Node[] {
  return Array.isArray(part) ? part : [part as Node];
}

/** Every node a pose may move: the model's own under its root, its meshes left out but those its parts name. */
function poseNodes(model: Model): { nodes: Node[]; parents: number[] } {
  const named = new Set<Node>();
  for (const part of Object.values(model.poseParts ?? {})) for (const node of nodesOfPart(part)) named.add(node);
  const nodes: Node[] = [];
  const parents: number[] = [];
  const walk = (node: Node, parent: number): void => {
    const index = nodes.length;
    nodes.push(node);
    parents.push(parent);
    for (const kid of node.children) {
      const child = kid as Node;
      if (child instanceof Mesh && !named.has(child)) continue;
      walk(child, index);
    }
  };
  walk(model.root, -1);
  return { nodes, parents };
}

/** A body's rig, as the replay builds it. */
function rigOf(foe: Enemy): Rig {
  const model = foe.model;
  const { nodes, parents } = poseNodes(model);
  const joints = model.joints as unknown as Record<string, Node | undefined> | undefined;
  const named = NAMED.map((name) => {
    const node = joints?.[name];
    return node ? nodes.indexOf(node) : -1;
  });
  const parts: [string, number[]][] = Object.entries(model.poseParts ?? {}).map(([name, part]) => {
    return [name, nodesOfPart(part).map((node) => nodes.indexOf(node))];
  });
  const shoulderRests: number[] = [];
  for (const name of ['shoulderL', 'shoulderR']) {
    const rest = joints?.[name]?.userData.rest as { x: number; y: number; z: number } | undefined;
    shoulderRests.push(rest ? 1 : 0, rest?.x ?? 0, rest?.y ?? 0, rest?.z ?? 0);
  }
  return { kind: foe.type, nodes, parents, named, parts, shoulderRests };
}

/** A rig's nodes as the replay reads them: each one's place, angles, their order, quaternion and size. */
function stateOf(rig: Rig): number[] {
  const out: number[] = [];
  for (const node of rig.nodes) {
    const { position: p, rotation: r, quaternion: q, scale: s } = node;
    out.push(p.x, p.y, p.z, r.x, r.y, r.z, ORDERS.indexOf(r.order), q.x, q.y, q.z, q.w, s.x, s.y, s.z);
  }
  return out;
}

/** Records every foe's pose into `calls`: each foe's model wrapped the first frame it's seen. */
class Recorder {
  readonly rigs: Rig[] = [];
  readonly calls: Call[] = [];
  private readonly wrapped = new WeakSet<Model>();
  private readonly undo: (() => void)[] = [];
  on = false;

  /** Every foe standing that isn't wrapped yet, wrapped. */
  wrapNew(): void {
    for (const foe of G.enemies) {
      if (this.wrapped.has(foe.model) || !foe.model.joints) continue;
      this.wrap(foe);
    }
  }

  private wrap(foe: Enemy): void {
    const model = foe.model;
    this.wrapped.add(model);
    const rig = this.rigs.length;
    this.rigs.push(rigOf(foe));
    const animate = model.animate;
    const recorder = this;
    model.animate = function (given: AnimState): void {
      if (!recorder.on) {
        animate.call(model, given);
        return;
      }
      const before = stateOf(recorder.rigs[rig]);
      animate.call(model, given);
      const after = stateOf(recorder.rigs[rig]);
      recorder.calls.push({ rig, given: { ...given, action: given.action ? { ...given.action } : null }, before, after });
    };
    this.undo.push(() => {
      model.animate = animate;
    });
  }

  /** Every wrap taken off again. */
  uninstall(): void {
    for (const undo of this.undo.splice(0).reverse()) undo();
  }
}

/** The action names on the tape, each written once where it's first met. */
function actionNames(calls: Call[]): string[] {
  const names: string[] = [];
  for (const call of calls) {
    const name = call.given.action?.name;
    if (name && !names.includes(name)) names.push(name);
  }
  return names;
}

/** `text`'s length (u32) and its bytes. */
function writeText(writer: TapeWriter, text: string): void {
  writer.u32(text.length);
  writer.text(text);
}

/**
 * The tape: `MAGIC`; the action names (their count, each a text: a u32 length and its bytes); the rigs (each: its
 * kind (a text), its nodes' count, each node's parent as i32, its named joints (i32, -1 none), its parts (their
 * count, each its name and its nodes' count and indices, u32), its shoulders' rests (for each, 1 or 0 and x, y, z,
 * f64)); then the calls (each: its rig (u32); t, dt, phase, move, hit, dead (f64); its action's name's index + 1
 * (u32, 0 none), its share through and the share its blow lands at (f64); its nodes before and after, 14 f64 each).
 */
function tapeOf(recorder: Recorder): Uint8Array {
  const writer = new TapeWriter();
  writer.text(MAGIC);
  const names = actionNames(recorder.calls);
  writer.u32(names.length);
  for (const name of names) writeText(writer, name);
  writer.u32(recorder.rigs.length);
  for (const rig of recorder.rigs) {
    writeText(writer, rig.kind);
    writer.u32(rig.nodes.length);
    for (const parent of rig.parents) writer.i32(parent);
    for (const index of rig.named) writer.i32(index);
    writer.u32(rig.parts.length);
    for (const [name, indices] of rig.parts) {
      writeText(writer, name);
      writer.u32(indices.length);
      for (const index of indices) writer.u32(index);
    }
    writer.f64s(rig.shoulderRests);
  }
  writer.u32(recorder.calls.length);
  for (const call of recorder.calls) {
    const given = call.given;
    writer.u32(call.rig);
    writer.f64s([given.t, given.dt, given.phase, given.move, given.hit, given.dead]);
    const action = given.action;
    writer.u32(action ? names.indexOf(action.name) + 1 : 0);
    writer.f64s([action?.t ?? 0, action?.hit ?? 0]);
    writer.f64s(call.before);
    writer.f64s(call.after);
  }
  return writer.done();
}

/** The calls counted by kind, in a line. */
function summaryOf(recorder: Recorder): string {
  const counts = new Map<string, number>();
  for (const call of recorder.calls) {
    const kind = recorder.rigs[call.rig].kind;
    counts.set(kind, (counts.get(kind) ?? 0) + 1);
  }
  const kinds = [...counts].map(([kind, count]) => `${kind} ${count}`).join(', ');
  const nodes = recorder.rigs.map((rig) => rig.nodes.length);
  const most = Math.max(0, ...nodes);
  const actions = actionNames(recorder.calls).join(', ') || 'none';
  return `${recorder.calls.length} calls on ${recorder.rigs.length} bodies (${kinds}), up to ${most} nodes a body; `
    + `actions: ${actions}`;
}

/** The first node's place's x of the `CANARY_CALL`th call moved a little, as a port that went wrong would. */
function plantCanary(recorder: Recorder): void {
  const call = recorder.calls[CANARY_CALL] ?? recorder.calls[recorder.calls.length - 1];
  if (call) call.after[0] += CANARY_MOVE;
}

/** `lab posetape`: a wave comes at the hero and every foe's pose is written down for `frames` frames. */
export async function poseTape(lab: Lab, options: PoseTapeOptions): Promise<PoseTapeReport> {
  const recorder = new Recorder();
  const frames = options.frames ?? FRAMES;
  // (a wave 36 brings him down before it has all come: the lab's hold of his health refills him a frame at a time)
  const hurtBack = heroUnhurt();
  try {
    if (G.arena.biome !== options.biome) G.arena.setBiome(options.biome);
    await lab.setup({ at: [0, 0], facing: 0 });
    await waveCome(lab, options.wave ?? WAVE);
    recorder.wrapNew();
    recorder.on = true;
    await lab.step(frames, () => {
      recorder.wrapNew();
      return {};
    });
  } finally {
    recorder.on = false;
    recorder.uninstall();
    hurtBack();
  }
  if (!recorder.calls.length) return { text: 'no foe was posed', problems: ['posetape: no calls'], tape: '' };
  if (options.canary) plantCanary(recorder);
  return { text: summaryOf(recorder), problems: [], tape: base64Of(tapeOf(recorder)) };
}

