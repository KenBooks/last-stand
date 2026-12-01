// Facelab's 3D rebuild, each view's start: 3DDFA_V2's network (ECCV 2020; resnet22.onnx, MIT) regresses the face
// model's parameters from a 120x120 crop round a face (a 3x4 pose, 40 shape and 10 expression coefficients), run by
// onnxruntime-web (MIT) on its WebAssembly in the page. From a rough box round the face it is run again on a crop round
// its own landmarks, as 3DDFA_V2 tracks.

import * as ort from 'onnxruntime-web';
import { readBytes } from '../files';
import type { Mat3, Vec3 } from '../geometry';
import { Picture } from '../picture';
import { resize } from '../resample';
import { type FaceModel, faceShape } from './bfm';

/** A view's parameters as the network gives them. */
export interface Regressed {
  /** the pose: a 3x3 (scaled rotation) and a shift, in the crop's 120 px frame */
  R: Mat3;
  t: Vec3;
  a: Float64Array;
  e: Float64Array;
  /** the square crop it was run on, x0 y0 x1 y1 in the picture's pixels */
  roi: number[];
}

/** the network, loaded once */
let session: Promise<ort.InferenceSession> | null = null;

/** the network's session (one thread: no cross-origin isolation in the page) */
function network(models: string): Promise<ort.InferenceSession> {
  session ??= (async () => {
    ort.env.wasm.wasmPaths = '/__facelab/ort/';
    ort.env.wasm.numThreads = 1;
    const model = await readBytes(`${models}/resnet22.onnx`);
    if (!model) throw new Error('facelab: no resnet22.onnx: run `npm run facelab -- --setup`');
    return ort.InferenceSession.create(model, { executionProviders: ['wasm'] });
  })();
  return session;
}

/** The network on one picture. */
export class Regressor {
  constructor(private readonly model: FaceModel, private readonly models: string) {}

  /** the network on the square crop `roi` (zero outside the picture), its parameters */
  async run(picture: Picture, roi: number[]): Promise<Regressed> {
    const [sx, sy, ex, ey] = roi.map((v) => Math.round(v));
    const crop = new Picture(ex - sx, ey - sy, 3, true);
    for (let y = Math.max(0, sy); y < Math.min(picture.height, ey); y++) {
      for (let x = Math.max(0, sx); x < Math.min(picture.width, ex); x++) {
        for (let c = 0; c < 3; c++) crop.set(x - sx, y - sy, c, picture.at(x, y, c));
      }
    }
    const small = resize(crop, 120, 120, 'linear');
    // (its input is OpenCV's: blue, green, red planes, centred and scaled)
    const input = new Float32Array(3 * 120 * 120);
    for (let plane = 0; plane < 3; plane++) {
      for (let i = 0; i < 120 * 120; i++) input[plane * 14400 + i] = (small.data[i * 3 + (2 - plane)] - 127.5) / 128;
    }
    const net = await network(this.models);
    const result = await net.run({ input: new ort.Tensor('float32', input, [1, 3, 120, 120]) });
    const raw = result[net.outputNames[0]].data as Float32Array;
    const p = Array.from(raw, (v, i) => v * this.model.parameterSpread[i] + this.model.parameterMean[i]);
    return {
      R: [p[0], p[1], p[2], p[4], p[5], p[6], p[8], p[9], p[10]],
      t: [p[3], p[7], p[11]],
      a: Float64Array.from(p.slice(12, 52)),
      e: Float64Array.from(p.slice(52, 62)),
      roi,
    };
  }

  /** the model's landmarks (or every vertex) in the picture's pixels: x right, y down, z toward the viewer */
  project(found: Regressed, landmarksOnly = true): Float64Array {
    const subset = landmarksOnly ? this.model.landmarks : undefined;
    const vertices = faceShape(this.model, found.a, found.e, subset);
    const count = vertices.length / 3;
    const [sx, sy, ex] = found.roi;
    const k = (ex - sx) / 120;
    const { R, t } = found;
    const out = new Float64Array(count * 3);
    for (let i = 0; i < count; i++) {
      const [x, y, z] = [vertices[i * 3], vertices[i * 3 + 1], vertices[i * 3 + 2]];
      const vx = R[0] * x + R[1] * y + R[2] * z + t[0] - 1;
      const vy = 120 - (R[3] * x + R[4] * y + R[5] * z + t[1]);
      const vz = R[6] * x + R[7] * y + R[8] * z + t[2] - 1;
      out[i * 3] = vx * k + sx;
      out[i * 3 + 1] = vy * k + sy;
      out[i * 3 + 2] = vz * k;
    }
    return out;
  }

  /** from a rough box round the face to a crop round its own landmarks, three rounds, then the network once more */
  async fit(picture: Picture, box: number[], rounds = 3): Promise<Regressed> {
    const [x0, y0, x1, y1] = box;
    const size = (((x1 - x0) + (y1 - y0)) / 2) * 1.58;
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2 + (size / 1.58) * 0.14;
    let roi = [cx - size / 2, cy - size / 2, cx + size / 2, cy + size / 2];
    for (let round = 0; round < rounds; round++) {
      const found = await this.run(picture, roi);
      const points = this.project(found);
      const xs = Array.from({ length: points.length / 3 }, (_, i) => points[i * 3]);
      const ys = Array.from({ length: points.length / 3 }, (_, i) => points[i * 3 + 1]);
      const [bx0, by0, bx1, by1] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
      const centre = [(bx0 + bx1) / 2, (by0 + by1) / 2];
      const length = Math.hypot(bx1 - bx0, by1 - by0);
      roi = [centre[0] - length / 2, centre[1] - length / 2, centre[0] + length / 2, centre[1] + length / 2];
    }
    return this.run(picture, roi);
  }
}
