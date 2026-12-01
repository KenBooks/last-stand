// Facelab's analysis: MediaPipe's face landmarks (FaceLandmarker of @mediapipe/tasks-vision, Apache-2.0: the face
// mesh's 478 points with the irises, as mediapipe 0.10.14's FaceMesh with refine_landmarks gave the Python stages),
// run on the CPU in the page. Its WebAssembly is the npm package's, served by the harness's route; its model
// (face_landmarker.task) is fetched once by `npm run facelab -- --setup`.

import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';
import { readBytes } from './files';
import { crop, Picture } from './picture';
import { resize, type Sampling } from './resample';

/** A landmark in a picture's pixels: x right, y down, z toward the camera negative, at x's scale. */
export type Landmark = [number, number, number];

/** the models' folder, set by the harness (`useModels`) */
let modelsFolder = '';

/** one landmarker per detection confidence (the comparison's 0.3, the turnaround's 0.2) */
const landmarkers = new Map<number, Promise<FaceLandmarker>>();

/** Where the face model is (tools/facelab/models), before the first search. */
export function useModels(folder: string): void {
  modelsFolder = folder;
}

/** the landmarker for a detection confidence, made once */
function landmarker(confidence: number): Promise<FaceLandmarker> {
  let made = landmarkers.get(confidence);
  if (!made) {
    made = makeLandmarker(confidence);
    landmarkers.set(confidence, made);
  }
  return made;
}

/** a landmarker on the CPU, one face, still pictures */
async function makeLandmarker(confidence: number): Promise<FaceLandmarker> {
  const model = await readBytes(`${modelsFolder}/face_landmarker.task`);
  if (!model) throw new Error('facelab: no face model (face_landmarker.task): run `npm run facelab -- --setup`');
  const vision = await FilesetResolver.forVisionTasks('/__facelab/mediapipe');
  return FaceLandmarker.createFromOptions(vision, {
    baseOptions: { modelAssetBuffer: model, delegate: 'CPU' },
    runningMode: 'IMAGE',
    numFaces: 1,
    minFaceDetectionConfidence: confidence,
    minFacePresenceConfidence: confidence,
  });
}

/** a picture as RGBA image data for the landmarker */
function imageData(picture: Picture): ImageData {
  const image = new ImageData(picture.width, picture.height);
  for (let i = 0; i < picture.width * picture.height; i++) {
    image.data[i * 4] = picture.data[i * 3];
    image.data[i * 4 + 1] = picture.data[i * 3 + 1];
    image.data[i * 4 + 2] = picture.data[i * 3 + 2];
    image.data[i * 4 + 3] = 255;
  }
  return image;
}

/** How a picture is searched. */
export interface SearchOptions {
  /** the face detector's confidence threshold */
  confidence: number;
  /** how it is scaled to 900 px on its longer side when shrunk (the comparison's cubic, the turnaround's area) */
  shrink: Sampling;
  /** whether a small face (in a full-body shot) is looked for again in zoomed crops of the picture's upper middle */
  crops: boolean;
}

/** the picture's boxes searched in turn: the whole of it, then crops of its upper middle */
function searchBoxes(width: number, height: number, crops: boolean): Array<[number, number, number, number]> {
  const boxes: Array<[number, number, number, number]> = [[0, 0, width, height]];
  if (!crops) return boxes;
  for (const share of [0.5, 0.35]) {
    for (const [a, b] of [[0.25, 0], [0.325, 0], [0.25, 0.1]]) {
      const [x0, y0] = [Math.trunc(width * a), Math.trunc(height * b)];
      boxes.push([x0, y0, Math.trunc(width * (a + share)), Math.trunc(height * (b + share))]);
    }
  }
  return boxes;
}

/**
 * The 478 landmarks of the face in a picture, in its pixels, or null when none is found. Each box searched is scaled
 * to 900 px on its longer side first.
 */
export async function findLandmarks(picture: Picture, options: SearchOptions): Promise<Landmark[] | null> {
  const found = await landmarker(options.confidence);
  for (const [x0, y0, x1, y1] of searchBoxes(picture.width, picture.height, options.crops)) {
    const part = crop(picture, x0, y0, x1, y1);
    const k = 900 / Math.max(part.width, part.height);
    const sampling = k < 1 ? options.shrink : 'cubic';
    const scaled = resize(part, Math.trunc(part.width * k), Math.trunc(part.height * k), sampling);
    const result = found.detect(imageData(scaled));
    const face = result.faceLandmarks[0];
    if (!face) continue;
    const toPixels = scaled.width / k;
    const down = scaled.height / k;
    return face.map((p) => [x0 + p.x * toPixels, y0 + p.y * down, p.z * toPixels] as Landmark);
  }
  return null;
}

/** The comparison's search: confidence 0.3, shrunk cubic, crops of a full-body shot tried too. */
export const COMPARE_SEARCH: SearchOptions = { confidence: 0.3, shrink: 'cubic', crops: true };

/** The turnaround's and the 3D rebuild's search: confidence 0.2, shrunk by area, the picture whole. */
export const TURN_SEARCH: SearchOptions = { confidence: 0.2, shrink: 'area', crops: false };
