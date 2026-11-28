// A foe's body joined to the engine's crowd (`engine/crowd.ts`, Bulwark's crowd.rs): its pose program run by the
// engine on its joints, every foe in one call a frame, where the script ran its `animate` a body at a time (posing
// in script and writing every joint was 24 of 40 ms of a frame at ten times wave 36's foes: Bulwark's
// docs/crowd.md). Its glows and particles stay the page's (`Model.look`), from the pose's outputs. `--tune
// crowdPoses.on=0` poses every body in script again.
import { tunable } from '../../../core/tuning';
import { engineCrowd, type CrowdBody } from '../../../engine/crowd';
import type { Model } from '../../../types';
import { footShape } from '../ik';
import { POSE_INPUTS } from './inputs';
import { namedAmong, poseNodes, programOn } from './rigNodes';

/** Whether a foe's pose is the engine's crowd's (read as each body joins). */
export const CROWD_POSES = tunable('crowdPoses', { on: 1 });
/** the most outputs a foe's pose writes (its glows) */
const OUTPUTS_MOST = 4;
/** the kinds refused already, said once each */
const refused = new Set<string>();

/**
 * `model`'s body joined to the engine's crowd: its body, or `later` while it isn't in the engine yet (not shown),
 * or none where it's posed in script (no program or look of its own, the crowd off, no engine, refused).
 */
export function joinCrowd(model: Model, kind: string): CrowdBody | 'later' | null {
  const pose = model.pose;
  const j = model.joints;
  if (!CROWD_POSES.on || !pose || !j || !model.look || pose.compiled.outputs.length > OUTPUTS_MOST) return null;
  if (refused.has(kind)) return null;
  const crowd = engineCrowd(POSE_INPUTS.length, OUTPUTS_MOST);
  if (!crowd) return null;
  const { nodes, parents } = poseNodes(model);
  const program = programOn(model, nodes);
  if (!program) return null;
  const feet = pose.compiled.walks ? [footShape(j.ankleL, j.root), footShape(j.ankleR, j.root)] : null;
  try {
    const body = crowd.add({
      program, nodes, parents, named: namedAmong(model, nodes), thigh: j.P.thighL, shin: j.P.shinL,
      feet: feet?.flatMap((foot) => [foot.sole, foot.toe, foot.heel]) ?? null,
    });
    return body ?? 'later';
  } catch (error) {
    refused.add(kind);
    console.warn(`crowd: ${kind} posed in script: ${String(error)}`);
    return null;
  }
}
