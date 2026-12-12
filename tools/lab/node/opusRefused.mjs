// A script a lab page booted `--no-opus` runs first (`openPageIn` in side.mjs): the browser's decoder refusing Opus,
// as Safari's before 17.4 does, so the game's music meets it as it would on such a device. Serialized into the page,
// so it uses nothing from this module.

/**
 * `decodeAudioData` refusing any WebM it's given (the EBML header's four bytes, `1A 45 DF A3`), as a browser that
 * can't decode Opus refuses it: an `EncodingError`, by the promise and by the error callback alike. Anything else
 * (the MP3s, the effects' buffers) is decoded as before. `__labOpusRefused` counts the refusals.
 */
export function refuseOpus() {
  const context = globalThis.BaseAudioContext?.prototype;
  if (!context) return;
  const decode = context.decodeAudioData;
  window.__labOpusRefused = 0;
  context.decodeAudioData = function decodeAudioData(data, success, failure) {
    const head = new Uint8Array(data, 0, Math.min(4, data.byteLength));
    const webm = head[0] === 0x1a && head[1] === 0x45 && head[2] === 0xdf && head[3] === 0xa3;
    if (!webm) return decode.call(this, data, success, failure);
    window.__labOpusRefused++;
    const error = new DOMException('Unable to decode audio data', 'EncodingError');
    if (typeof failure === 'function') queueMicrotask(() => failure(error));
    return Promise.reject(error);
  };
}
