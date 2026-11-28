// What a foe's pose program reads a frame: Last Stand's own slots (the engine knows them only by number), written from
// the `AnimState` a model's `animate` is given, and the actions' numbers its scripts compare against.
import type { AnimState } from '../../../types';

/** The input slots in order, by the names the pose scripts read them by. */
export const POSE_INPUTS = ['t', 'dt', 'phase', 'move', 'hit', 'dead', 'action', 'actionT', 'actionHit'] as const;

/** the action names given a number, in the order first met (0 is none) */
const actionNumbers = new Map<string, number>();

/** An action's number (1 on: the order its name was first asked for), the same everywhere in this page. */
export function actionNumber(name: string): number {
  let number = actionNumbers.get(name);
  if (number === undefined) {
    number = actionNumbers.size + 1;
    actionNumbers.set(name, number);
  }
  return number;
}

/** The constants a pose script names its actions by: `attack`, `slam`... each its number. */
export function actionConstants(names: readonly string[]): Record<string, number> {
  const constants: Record<string, number> = {};
  for (const name of names) constants[name] = actionNumber(name);
  return constants;
}

/** `st` written into a pose's inputs (`POSE_INPUTS`); an action's unset share to its blow is NaN (`either` reads it). */
export function writePoseInputs(st: AnimState, row: Float64Array): void {
  const action = st.action;
  row[0] = st.t;
  row[1] = st.dt;
  row[2] = st.phase;
  row[3] = st.move;
  row[4] = st.hit;
  row[5] = st.dead;
  row[6] = action ? actionNumber(action.name) : 0;
  row[7] = action?.t ?? 0;
  row[8] = action?.hit ?? NaN;
}
