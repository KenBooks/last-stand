// What the engine outlines, for the fight with nothing drawn: nothing is asked for, nothing written.
import type * as Real from '../../../engine/outlined';

export type { OutlineAsked, OutlinedMesh } from '../../../engine/outlined';
export const outlineForEngine: typeof Real.outlineForEngine = () => undefined;
export const writeOutlined: typeof Real.writeOutlined = () => undefined;
