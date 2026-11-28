// three's WebGPU side, for the fight with nothing drawn: its node language and materials as stand-ins (what the
// battlegrounds' builders make their looks of, never compiled: ../../nodeStandIn.ts), and nothing to draw over a frame.
import * as THREE from 'three';
import { nodeLanguage, nodeMaterials } from '../../nodeStandIn';
import type * as Real from '../../../core/webgpu';

export const gpu: typeof Real.gpu = nodeMaterials as unknown as typeof Real.gpu;
export const tsl: typeof Real.tsl = nodeLanguage as unknown as typeof Real.tsl;
export const stillNodes: typeof Real.stillNodes = new WeakSet();
export const drawOverFrame: typeof Real.drawOverFrame = () => undefined;
export const copyCanvasInto: typeof Real.copyCanvasInto = () => false;
export const labelsMaterial: typeof Real.labelsMaterial = () => ({ material: new THREE.MeshBasicMaterial(), setAtlas: () => undefined });
