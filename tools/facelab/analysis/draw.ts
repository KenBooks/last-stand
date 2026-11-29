// Facelab's analysis: pictures decoded, drawn on and encoded through the page's own canvas (OpenCV's imread,
// imwrite, line, circle, polylines and putText were the Python stages'). Points are OpenCV's: a pixel's centre at
// whole coordinates, so a canvas draws them half a pixel on.

import type { Point } from './geometry';
import { Picture } from './picture';

/** A colour, red green blue 0..255. */
export type Colour = [number, number, number];

/** the CSS colour of a Colour */
const css = (colour: Colour): string => `rgb(${colour[0]}, ${colour[1]}, ${colour[2]})`;

/** A picture decoded from PNG or JPEG bytes, as RGB bytes, its colours as stored (no colour management). */
export async function decodePicture(bytes: Uint8Array): Promise<Picture> {
  const blob = new Blob([bytes as BlobPart]);
  const bitmap = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const context = canvas.getContext('2d')!;
  context.drawImage(bitmap, 0, 0);
  bitmap.close();
  return fromImageData(context.getImageData(0, 0, canvas.width, canvas.height));
}

/** RGBA image data as an RGB picture of bytes */
function fromImageData(image: ImageData): Picture {
  const picture = new Picture(image.width, image.height, 3, true);
  for (let i = 0; i < image.width * image.height; i++) {
    picture.data[i * 3] = image.data[i * 4];
    picture.data[i * 3 + 1] = image.data[i * 4 + 1];
    picture.data[i * 3 + 2] = image.data[i * 4 + 2];
  }
  return picture;
}

/** a picture (grey or colour; floats clamped to bytes) as opaque RGBA image data */
function toImageData(picture: Picture): ImageData {
  const image = new ImageData(picture.width, picture.height);
  const grey = picture.channels === 1;
  for (let i = 0; i < picture.width * picture.height; i++) {
    for (let c = 0; c < 3; c++) image.data[i * 4 + c] = picture.data[i * picture.channels + (grey ? 0 : c)];
    image.data[i * 4 + 3] = 255;
  }
  return image;
}

/** A picture as PNG bytes. */
export async function encodePng(picture: Picture): Promise<Uint8Array> {
  const canvas = new OffscreenCanvas(picture.width, picture.height);
  canvas.getContext('2d')!.putImageData(toImageData(picture), 0, 0);
  const blob = await canvas.convertToBlob({ type: 'image/png' });
  return new Uint8Array(await blob.arrayBuffer());
}

/** Drawing on a copy of a picture: lines, dots, outlines and text, then the result as a picture of bytes. */
export class Drawing {
  readonly canvas: OffscreenCanvas;
  readonly context: OffscreenCanvasRenderingContext2D;

  constructor(picture: Picture) {
    this.canvas = new OffscreenCanvas(picture.width, picture.height);
    this.context = this.canvas.getContext('2d')!;
    this.context.putImageData(toImageData(picture), 0, 0);
  }

  /** a line from a to b, `width` px (cv2.line with LINE_AA) */
  line(a: Point, b: Point, colour: Colour, width = 1): this {
    const context = this.context;
    context.strokeStyle = css(colour);
    context.lineWidth = width;
    context.beginPath();
    context.moveTo(a[0] + 0.5, a[1] + 0.5);
    context.lineTo(b[0] + 0.5, b[1] + 0.5);
    context.stroke();
    return this;
  }

  /** a filled dot of `radius` px (cv2.circle with thickness -1) */
  dot(centre: Point, radius: number, colour: Colour): this {
    const context = this.context;
    context.fillStyle = css(colour);
    context.beginPath();
    context.arc(centre[0] + 0.5, centre[1] + 0.5, radius, 0, Math.PI * 2);
    context.fill();
    return this;
  }

  /** an outline through points, closed or not (cv2.polylines) */
  polyline(points: Point[], closed: boolean, colour: Colour, width = 1): this {
    if (points.length < 2) return this;
    const context = this.context;
    context.strokeStyle = css(colour);
    context.lineWidth = width;
    context.beginPath();
    context.moveTo(points[0][0] + 0.5, points[0][1] + 0.5);
    for (const p of points.slice(1)) context.lineTo(p[0] + 0.5, p[1] + 0.5);
    if (closed) context.closePath();
    context.stroke();
    return this;
  }

  /** single pixels set to a colour (an outline found as a mask's edge pixels) */
  pixels(points: Point[], colour: Colour, size = 1): this {
    const context = this.context;
    context.fillStyle = css(colour);
    const offset = Math.floor(size / 2);
    for (const [x, y] of points) context.fillRect(x - offset, y - offset, size, size);
    return this;
  }

  /** text with its baseline's left end at (x, y), `size` px high (cv2.putText) */
  text(text: string, x: number, y: number, colour: Colour, size = 16): this {
    const context = this.context;
    context.fillStyle = css(colour);
    context.font = `${size}px sans-serif`;
    context.fillText(text, x, y);
    return this;
  }

  /** a caption in the top left corner, white on a black box (the Python stages' `label`) */
  label(text: string, small = false): this {
    const context = this.context;
    const size = small ? 14 : 16;
    context.font = `${size}px sans-serif`;
    const width = Math.ceil(context.measureText(text).width) + 10;
    context.fillStyle = 'black';
    context.fillRect(0, 0, width, small ? 24 : 26);
    return this.text(text, 5, small ? 17 : 19, [255, 255, 255], size);
  }

  /** what's drawn, as a picture of bytes */
  picture(): Picture {
    return fromImageData(this.context.getImageData(0, 0, this.canvas.width, this.canvas.height));
  }
}

/** A picture with a caption in its top left corner. */
export function labelled(picture: Picture, text: string, small = false): Picture {
  return new Drawing(picture).label(text, small).picture();
}
