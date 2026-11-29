// Face harness, its one-time set-up (`npm run facelab -- --setup`): the face models fetched into tools/facelab/models,
// each checked against the SHA-256 it was pinned at, and the face model's pickles read once into plain arrays.
//   face_landmarker.task  MediaPipe's face landmarker (Apache-2.0): the 478 landmarks on every picture
//   resnet22.onnx         3DDFA_V2's network (MIT): each view's start for the 3D rebuild
//   bfm_noneck_v3.pkl, tri.pkl, param_mean_std_62d_120x120.pkl   the Basel Face Model as 3DDFA_V2 uses it, and its
//                         parameters' spread: under a research licence, so fetched, never committed or shipped
// The pickles are read by pickle.mjs (numbers only, never unpickled) into bfm.bin and bfm.json (its arrays' names,
// types, shapes and offsets), which the rebuild reads.
import { createHash } from 'crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import { readPickle } from './pickle.mjs';

// 3DDFA_V2's files on Hugging Face, at the revision they were pinned from
const HF = 'https://huggingface.co/Stable-Human/3ddfa_v2/resolve/17a696712794fd5e0f8eb4cb04f2d2a2721baee9/';
const MEDIAPIPE = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/';
const FILES = [
  { name: 'face_landmarker.task', from: MEDIAPIPE,
    sha256: '64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff' },
  { name: 'resnet22.onnx', from: HF, sha256: 'ed2707e21d5db6e336a8a5ff559745cc0a85c061cdb878f0349fe05a0772f4b9' },
  { name: 'bfm_noneck_v3.pkl', from: HF, sha256: '89ac96480eddc331120f2c8401737c55a5fcc97b10f8a64574e63976c3d246ca' },
  { name: 'tri.pkl', from: HF, sha256: '0562a594d8369f7d1c86306522ff76fd3a2c81cf90ba9443893c1191ad0abbb8' },
  { name: 'param_mean_std_62d_120x120.pkl', from: HF,
    sha256: '090d7150f77cb66c29ddae21e4508fbde59123dcd1dea7facc24a7ed06d1c795' },
];

/** a file's SHA-256, hex */
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

/**
 * Every model fetched (or kept, where its file is there with the pinned hash) and the face model's arrays written.
 * @param {string} models the models' folder
 */
export async function setup(models) {
  mkdirSync(models, { recursive: true });
  for (const file of FILES) await fetchPinned(models, file);
  convertFaceModel(models);
  console.log('facelab: ready');
}

/** a model's file, fetched unless it is there already with its pinned hash; a mismatch is refused */
async function fetchPinned(models, { name, from, sha256: pinned }) {
  const path = join(models, name);
  if (existsSync(path) && sha256(readFileSync(path)) === pinned) return;
  const answer = await fetch(from + name);
  if (!answer.ok) throw new Error(`facelab: couldn't fetch ${name} (${answer.status})`);
  const bytes = Buffer.from(await answer.arrayBuffer());
  const found = sha256(bytes);
  if (found !== pinned) throw new Error(`facelab: ${name} isn't the file pinned (sha256 ${found}, not ${pinned})`);
  writeFileSync(path, bytes);
  console.log(`facelab: ${name} (${(bytes.length / 1e6).toFixed(1)} MB)`);
}

/**
 * The face model's arrays out of its pickles into bfm.bin (each little-endian, one after another) and bfm.json:
 * the mean shape `u`, the shape and expression bases `w_shp`, `w_exp` (vertices x 3 rows, C order), the 68 landmarks'
 * coordinate rows `keypoints`, the triangles `tri` (n x 3), and the 62 parameters' `mean` and `std`.
 */
function convertFaceModel(models) {
  const face = readPickle(readFileSync(join(models, 'bfm_noneck_v3.pkl')));
  const triangles = readPickle(readFileSync(join(models, 'tri.pkl')));
  const spread = readPickle(readFileSync(join(models, 'param_mean_std_62d_120x120.pkl')));
  // (tri.pkl is 3 x n: its transpose, a triangle a row)
  const arrays = {
    u: face.u, w_shp: face.w_shp, w_exp: face.w_exp, keypoints: face.keypoints, tri: transposed(triangles),
    mean: spread.mean, std: spread.std,
  };
  const index = {};
  const parts = [];
  let offset = 0;
  for (const [name, array] of Object.entries(arrays)) {
    const bytes = Buffer.from(array.data.buffer, array.data.byteOffset, array.data.byteLength);
    index[name] = { dtype: array.dtype, shape: array.shape, offset, length: array.data.length };
    parts.push(bytes);
    offset += bytes.length;
  }
  writeFileSync(join(models, 'bfm.bin'), Buffer.concat(parts));
  writeFileSync(join(models, 'bfm.json'), JSON.stringify(index, null, 1));
  console.log(`facelab: the face model's arrays (bfm.bin, ${(offset / 1e6).toFixed(1)} MB)`);
}

/** a 2D array transposed (C order in, C order out) */
function transposed(array) {
  const [rows, columns] = array.shape;
  const out = new array.data.constructor(array.data.length);
  for (let r = 0; r < rows; r++) for (let c = 0; c < columns; c++) out[c * rows + r] = array.data[r * columns + c];
  return { dtype: array.dtype, shape: [columns, rows], data: out };
}
