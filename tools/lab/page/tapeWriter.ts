// A tape's writer: each value in turn, little-endian, into a buffer that grows, and the tape as base64 for the
// page to hand to node (`legtape`, `posetape`: each a format of its own, replayed by a Bulwark harness).

/** Writes each value in turn, little-endian, into a buffer that grows. */
export class TapeWriter {
  private bytes = new Uint8Array(1 << 20);
  private view = new DataView(this.bytes.buffer);
  private at = 0;

  private room(more: number): void {
    if (this.at + more <= this.bytes.length) return;
    const grown = new Uint8Array(Math.max(this.bytes.length * 2, this.at + more));
    grown.set(this.bytes);
    this.bytes = grown;
    this.view = new DataView(grown.buffer);
  }

  u32(value: number): void {
    this.room(4);
    this.view.setUint32(this.at, value, true);
    this.at += 4;
  }

  i32(value: number): void {
    this.room(4);
    this.view.setInt32(this.at, value, true);
    this.at += 4;
  }

  f64(value: number): void {
    this.room(8);
    this.view.setFloat64(this.at, value, true);
    this.at += 8;
  }

  f64s(values: ArrayLike<number>): void {
    for (let i = 0; i < values.length; i++) this.f64(values[i]);
  }

  f32s(values: ArrayLike<number>): void {
    this.room(values.length * 4);
    for (let i = 0; i < values.length; i++) {
      this.view.setFloat32(this.at, values[i], true);
      this.at += 4;
    }
  }

  text(text: string): void {
    this.room(text.length);
    for (let i = 0; i < text.length; i++) this.view.setUint8(this.at++, text.charCodeAt(i));
  }

  done(): Uint8Array {
    return this.bytes.slice(0, this.at);
  }
}

/** `bytes` as base64. */
export function base64Of(bytes: Uint8Array): string {
  let text = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) text += String.fromCharCode(...bytes.subarray(i, i + chunk));
  return btoa(text);
}
