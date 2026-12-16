// The game canvas and one WebAudio bus on the same real clock, without changing the volume sliders.
import { audioContext } from '../../../src/core/audio';
import { holdHour } from '../../../src/game/clock';
import { setTraceConsent, traceConsent } from '../../../src/perf/consent';
import { G } from '../../../src/state';
import type { Lab, Report } from './lab';
import { base64Of } from './tapeWriter';

/** Prepare the scene off camera, then record the walk in real time with its sound. */
export async function recordWalk(lab: Lab, bus: AudioNode | null, prepare: () => Promise<void>,
  walk: () => Promise<Report>): Promise<Report & { clip: string }> {
  const ctx = audioContext();
  if (!ctx || !bus) throw new Error('WebAudio unavailable');
  const audio = ctx.createMediaStreamDestination();
  const drawing = lab.drawing, frame = window.__labClock.frame;
  const reports = traceConsent();
  let recorder: MediaRecorder | undefined;
  // Recording at 30 fps can bring up the slow-game prompt over the last seconds of the walk.
  setTraceConsent('off');
  holdHour(12);
  bus.connect(audio);
  try {
    await prepare();
    const stream = G.renderer.domElement.captureStream(30);
    stream.addTrack(audio.stream.getAudioTracks()[0]);
    recorder = new MediaRecorder(stream, {
      mimeType: 'video/webm;codecs=vp8,opus', videoBitsPerSecond: 3000000, audioBitsPerSecond: 160000,
    });
    const chunks: Blob[] = [];
    recorder.ondataavailable = event => chunks.push(event.data);
    const done = new Promise<void>(resolve => recorder!.addEventListener('stop', () => resolve(), { once: true }));
    recorder.start();
    const report = await walk();
    recorder.stop();
    await done;
    return { ...report, clip: base64Of(new Uint8Array(await new Blob(chunks).arrayBuffer())) };
  } finally {
    if (recorder?.state === 'recording') recorder.stop();
    for (const track of (recorder?.stream ?? audio.stream).getTracks()) track.stop();
    bus.disconnect(audio);
    lab.drawing = drawing;
    window.__labClock.frame = frame;
    setTraceConsent(reports);
    holdHour(null);
  }
}
