// The places' point lights and the GPU's wait, for the fight with nothing drawn: no light handed to an engine, and
// nothing ever waited for.
import type * as Real from '../../../core/webgpu';

export const rigPointLights: typeof Real.rigPointLights = () => undefined;
export const shownPointLights: typeof Real.shownPointLights = () => [];
export const shownPlace: typeof Real.shownPlace = () => undefined;
export const rigMorePointLights: typeof Real.rigMorePointLights = () => undefined;
export const pipelinesMade: typeof Real.pipelinesMade = () => ({ made: 0, atDraw: 0 });
export const gpuDone: typeof Real.gpuDone = async () => undefined;
