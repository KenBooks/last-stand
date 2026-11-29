// Facelab's 3D rebuild: the Basel Face Model (BFM) as 3DDFA_V2 uses it, read from the arrays `--setup` wrote out of its
// pickles (bfm.bin, bfm.json: setup.mjs). A face is the mean shape plus a weighted sum of 40 ways real faces differ
// (from 200 laser scans) and 10 ways expressions move it; its units are micrometres, x to his left, y up, z forwards.
// Under a research licence: fetched into tools/facelab/models, never committed or shipped.

import { readBytes, readJson } from '../files';

/** the models' folder, set by the harness */
let modelsFolder = '';

/** Where the face models are, before the face model is first read. */
export function useFaceModel(folder: string): void {
  modelsFolder = folder;
}

/** an array's place in bfm.bin */
interface ArrayEntry {
  dtype: string;
  shape: number[];
  offset: number;
  length: number;
}

/** The face model: its mean, its bases and its parameters' spread. */
export interface FaceModel {
  /** vertices */
  count: number;
  /** the mean shape, x y z per vertex */
  mean: Float32Array;
  /** the shape basis: (vertex coordinate) x 40, row by row */
  shapeBasis: Float32Array;
  /** the expression basis: (vertex coordinate) x 10 */
  expressionBasis: Float32Array;
  /** the 68-point scheme's vertices */
  landmarks: Int32Array;
  /** triangles, three vertex indices each */
  triangles: Int32Array;
  /** the network's 62 parameters' mean and spread (pose 12, shape 40, expression 10) */
  parameterMean: Float32Array;
  parameterSpread: Float32Array;
}

/** the face model, read once */
let loaded: Promise<FaceModel> | null = null;

/** The face model (bfm.bin), read once. */
export function faceModel(): Promise<FaceModel> {
  loaded ??= readFaceModel();
  return loaded;
}

/** the arrays out of bfm.bin */
async function readFaceModel(): Promise<FaceModel> {
  const index = await readJson<Record<string, ArrayEntry>>(`${modelsFolder}/bfm.json`);
  const bytes = await readBytes(`${modelsFolder}/bfm.bin`);
  if (!index || !bytes) throw new Error('facelab: no face model (bfm.bin): run `npm run facelab -- --setup`');
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  const floats = (name: string) => new Float32Array(buffer, index[name].offset, index[name].length);
  const ints = (name: string) => new Int32Array(buffer, index[name].offset, index[name].length);
  const keypoints = ints('keypoints');
  // (the keypoints are coordinate rows, three a landmark: the vertex is the first's over 3)
  const landmarks = Int32Array.from({ length: keypoints.length / 3 }, (_, i) => Math.floor(keypoints[i * 3] / 3));
  const mean = floats('u');
  return {
    count: mean.length / 3, mean, shapeBasis: floats('w_shp'), expressionBasis: floats('w_exp'), landmarks,
    triangles: ints('tri'), parameterMean: floats('mean'), parameterSpread: floats('std'),
  };
}

/** The shape's coefficients' spread (sd of the 40) and the expression's (10). */
export function spreads(model: FaceModel): { shape: Float64Array; expression: Float64Array } {
  return {
    shape: Float64Array.from(model.parameterSpread.subarray(12, 52)),
    expression: Float64Array.from(model.parameterSpread.subarray(52, 62)),
  };
}

/**
 * The mesh for shape coefficients `a` (40) and expression `e` (10, or none), x y z per vertex in micrometres; only
 * the vertices `subset` names when it's given (in its order).
 */
export function faceShape(
  model: FaceModel, a: ArrayLike<number>, e?: ArrayLike<number> | null, subset?: Int32Array,
): Float64Array {
  const count = subset ? subset.length : model.count;
  const out = new Float64Array(count * 3);
  for (let k = 0; k < count; k++) {
    const vertex = subset ? subset[k] : k;
    for (let axis = 0; axis < 3; axis++) {
      const row = vertex * 3 + axis;
      let value = model.mean[row];
      const shapeRow = row * 40;
      for (let j = 0; j < 40; j++) value += model.shapeBasis[shapeRow + j] * a[j];
      if (e) {
        const expressionRow = row * 10;
        for (let j = 0; j < 10; j++) value += model.expressionBasis[expressionRow + j] * e[j];
      }
      out[k * 3 + axis] = value;
    }
  }
  return out;
}
