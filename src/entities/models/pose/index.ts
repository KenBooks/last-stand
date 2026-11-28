// A foe's pose as a program (docs: Bulwark's docs/crowd.md, its first stage): its kind's pose script compiled once
// (`script.ts`) and bound to one body's nodes, run in script (`run.ts`) where the engine's crowd doesn't pose it. The
// engine is handed the same program and runs it on the body's joints itself.
import type { Node } from '../../../engine/api/index.ts';
import type { LegIK } from '../ik';
import type { Joints } from '../rig';
import { lookAt } from './humanoid';
import { POSE_INPUTS, actionConstants } from './inputs';
import { ScriptPose } from './run';
import { compilePose, type CompiledPose } from './script';

/** One body's pose program: the kind's compiled script, the body's nodes in its order, its legs, and its outputs. */
export interface FoePose {
  readonly compiled: CompiledPose;
  readonly nodes: readonly Node[];
  readonly legs: LegIK | null;
  readonly script: ScriptPose;
  /** the outputs as last written, in `compiled.outputs`' order */
  readonly outputs: Float64Array;
}

/** A rig's joints by their names, for a pose script (its proportions left out). */
export function jointsByName(j: Joints): Record<string, Node> {
  const named: Record<string, Node> = {};
  for (const [name, value] of Object.entries(j)) if (name !== 'P' && value) named[name] = value as Node;
  return named;
}

/** `text` compiled (its actions named `actions`) and bound to a body's nodes by name, and its legs: the head's look
 *  at its target after it, as `Enemy.animate` looks after the model's pose. */
export function foePose(text: string, named: Readonly<Record<string, Node>>, legs: LegIK | null,
  actions: readonly string[]): FoePose {
  const names = { inputs: POSE_INPUTS, constants: actionConstants(actions) };
  const compiled = compilePose(`${text}\n${lookAt()}`, names);
  const nodes = compiled.nodes.map((name) => {
    const node = named[name];
    if (!node) throw new Error(`pose script: the body has no node '${name}'`);
    return node;
  });
  if (compiled.walks && !legs) throw new Error('pose script: it asks for legs the body hasn\'t');
  const script = new ScriptPose(compiled, nodes, legs);
  return { compiled, nodes, legs, script, outputs: new Float64Array(compiled.outputs.length) };
}
