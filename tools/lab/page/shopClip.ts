// lab music --shop-clip. Let the game and the recorder advance together on WebAudio's real clock.
import { audioContext, musicOutput } from '../../../src/core/audio';
import { musicShown } from '../../../src/core/music';
import { faceCamera, settleCamera } from '../../../src/core/renderer';
import { houseDoor } from '../../../src/data/houses';
import { holdHour } from '../../../src/game/clock';
import { enterRoom, leaveRoom, roomHere } from '../../../src/game/rooms';
import { objectNear } from '../../../src/game/village';
import { setTraceConsent, traceConsent } from '../../../src/perf/consent';
import { G } from '../../../src/state';
import { stand } from './houses';
import { realWait, type Lab, type Report } from './lab';
import { Ears } from './musicTap';
import { base64Of } from './tapeWriter';

/** Build Odo off camera and let the village music get past its quiet opening. */
async function approach(lab: Lab): Promise<void> {
  await lab.useView('third');
  enterRoom('merchant');
  await lab.until(() => roomHere() === 'merchant', 900, 'the shop never opened');
  leaveRoom();
  const { x, z, facing } = houseDoor('merchant');
  await stand(lab, [x + Math.sin(facing) * 5.4, z + Math.cos(facing) * 5.4], facing + Math.PI);
  faceCamera(facing + Math.PI);
  settleCamera(G.player.pos);
  await realWait(350);
  await lab.step(270);
  lab.drawing = true;
  await lab.step(1);
  await realWait(2500);
}

async function walk(lab: Lab, ears: Ears): Promise<Report> {
  const clock = window.__labClock;
  const start = clock.realNow();
  let previous = start;
  let entered = 0, left = 0;
  const heard = [false, false, false];
  const door = houseDoor('merchant');
  for (;;) {
    const now = clock.realNow();
    const t = (now - start) / 1000;
    if (left && t - left > 5) break;
    const { x, z } = G.player.pos;
    if (t > 26) throw new Error(`shop walk stuck at ${x}, ${z} near ${objectNear()?.id} in ${roomHere()}`);
    let forward = false, use = false;
    if (!entered) {
      forward = t > 2.5 && Math.hypot(x - door.x, z - door.z) > 1.65;
      use = !forward && objectNear()?.id === 'merchantDoor';
    } else if (!left) {
      const inside = t - entered;
      const turn = Math.min(1, Math.max(0, (inside - 5.5) / 2));
      faceCamera(Math.PI * (1 + turn * turn * (3 - 2 * turn)));
      forward = inside > 0.4 && (turn === 0 && z > -0.5 || turn === 1 && z < 2.55);
      use = turn === 1 && !forward && objectNear()?.id === 'merchantOut';
    } else {
      forward = t - left > 0.35 && t - left < 2;
    }
    clock.frame = Math.min(50, Math.max(1, now - previous));
    previous = now;
    const speed = forward ? 1.75 / G.player.stats.moveSpeed : 0;
    await lab.step(1, () => ({ stick: [0, -speed], keys: use ? ['e'] : [] }));
    if (!entered && roomHere() === 'merchant') entered = t;
    if (entered && !left && !roomHere()) left = t;
    ears.follow(musicShown());
    const phase = left ? 2 : entered ? 1 : 0;
    const track = phase === 1 ? 'merchants-cozy-satchel' : 'quiet-beginnings';
    if (t - (left || entered) > 2 && (ears.levels().get(track) ?? -Infinity) > -55) heard[phase] = true;
    await realWait(Math.max(1, 1000 / 30 - (clock.realNow() - now)));
  }
  const problems = ['approach', 'shop', 'return'].filter((_, i) => !heard[i]).map(place => 'silent on ' + place);
  return { text: `Entered at ${entered.toFixed(2)} s, left at ${left.toFixed(2)} s`, problems };
}

/** Capture the game canvas and its music bus in one stream, without touching either volume slider. */
export async function recordShop(lab: Lab): Promise<Report & { clip: string }> {
  const ctx = audioContext(), music = musicOutput();
  if (!ctx || !music) throw new Error('WebAudio unavailable');
  const audio = ctx.createMediaStreamDestination();
  const ears = new Ears();
  const drawing = lab.drawing, frame = window.__labClock.frame;
  const reports = traceConsent();
  let recorder: MediaRecorder | undefined;
  // Recording at 30 fps can bring up the slow-game prompt over the last seconds of the walk.
  setTraceConsent('off');
  holdHour(12);
  music.connect(audio);
  try {
    await approach(lab);
    const stream = G.renderer.domElement.captureStream(30);
    stream.addTrack(audio.stream.getAudioTracks()[0]);
    recorder = new MediaRecorder(stream, {
      mimeType: 'video/webm;codecs=vp8,opus', videoBitsPerSecond: 3000000, audioBitsPerSecond: 160000,
    });
    const chunks: Blob[] = [];
    recorder.ondataavailable = event => chunks.push(event.data);
    const done = new Promise<void>(resolve => recorder!.addEventListener('stop', () => resolve(), { once: true }));
    recorder.start();
    const report = await walk(lab, ears);
    recorder.stop();
    await done;
    return { ...report, clip: base64Of(new Uint8Array(await new Blob(chunks).arrayBuffer())) };
  } finally {
    if (recorder?.state === 'recording') recorder.stop();
    for (const track of (recorder?.stream ?? audio.stream).getTracks()) track.stop();
    music.disconnect(audio);
    ears.remove();
    lab.drawing = drawing;
    window.__labClock.frame = frame;
    setTraceConsent(reports);
    holdHour(null);
  }
}
