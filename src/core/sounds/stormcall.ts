// Stormcall. The same irregular arc runs faster as the field tightens,
// races to the target, then breaks apart under the return stroke.
import { blowAt, crack, drive, glide, voice } from '../audio';

type Voice = ReturnType<typeof voice>;

// One noise source can feed several echoes. Keep the gaps between the
// first snap and the reflections audible even over the shared hall.
function envelope(v: Voice, to: AudioNode, points: [number, number][]) {
  const g = v.c.createGain();
  g.gain.setValueAtTime(0.0001, v.t);
  for (const [at, level] of points) g.gain.linearRampToValueAtTime(level, v.t + at);
  g.connect(to);
  return g;
}

export function stormGather(duration: number): () => void {
  const v = voice(0.065, 0.19), d = Math.max(0.15, duration);
  // The pressure arrives before the high voltage. A brief inward rush
  // marks full charge, then the sound settles for an indefinite hold.
  const pressure = glide(v, 'bandpass', 0.85, [[0, 180], [d * 0.84, 470], [d, 940], [d + 0.23, 360]]);
  v.loop(pressure);
  pressure.connect(drive(3)).connect(envelope(v, v.out, [
    [d * 0.2, 0.028], [d * 0.82, 0.065], [d, 0.135], [d + 0.21, 0.051],
  ]));

  // Opposing electrodes. They sputter at different rates, building
  // in overlapping bursts, with a quieter, darker hold past the peak.
  for (const side of [-1, 1]) {
    const lane = v.lane(1, side * 0.51);
    const band = glide(v, 'bandpass', 0.8, [
      [0, 590], [d * 0.62, 1250 + side * 220], [d, 3500 + side * 510], [d + 0.2, 1950 + side * 490],
    ]);
    const source = v.arc(band, 0.36);
    source.playbackRate.setValueAtTime(0.36 + side * 0.09, v.t);
    source.playbackRate.exponentialRampToValueAtTime(1.48 + side * 0.22, v.t + d);
    source.playbackRate.exponentialRampToValueAtTime(0.89 + side * 0.14, v.t + d + 0.26);
    const swell = envelope(v, lane, [[d * 0.22, 0.048], [d * 0.57, 0.14],
      [d * 0.64, 0.09], [d * 0.83, 0.21], [d * 0.94, 0.17],
      [d, 0.23], [d + 0.18, 0.175]]);
    band.connect(drive(4.8)).connect(swell);
  }
  // A short double snap at readiness, cut with the rest on early release.
  const snap = v.sweep('highpass', 5400, 2100, d);
  v.loop(snap);
  snap.connect(blowAt(v, d, 0.19, 0.09));
  snap.connect(blowAt(v, d + 0.044, 0.09, 0.12));
  v.start();
  let done = false;
  return () => { if (!done) v.end(0.055); done = true; };
}

export function stormLeap(power: number, travel: number): void {
  const v = voice(0, 0.16), size = 0.56 + 0.44 * power;
  const flight = Math.max(0.04, travel), pitch = 0.81 + Math.random() * 0.38;
  const lane = v.lane(1, Math.random() * 0.26 - 0.13);
  crack(v, 0, 0.16 * size, lane, 3350);
  // The current starts at the crystal, fans out and narrows again just
  // before contact. Its length follows the distance the bolt travels.
  const zip = glide(v, 'bandpass', 1.15, [[0, 3800], [flight * 0.32, 840], [flight, 3100]]);
  const arc = v.arc(zip);
  arc.playbackRate.setValueAtTime(1.95 * pitch, v.t);
  arc.playbackRate.exponentialRampToValueAtTime(0.55 * pitch, v.t + flight);
  zip.connect(drive(4)).connect(envelope(v, lane, [
    [0.004, 0.56 * size], [flight * 0.65, 0.32 * size], [flight + 0.03, 0],
  ]));
  const rush = v.sweep('bandpass', 1260 * pitch, 310, flight, 1.1);
  v.loop(rush);
  rush.connect(drive(3)).connect(envelope(v, lane, [[0.011, 0.2 * size], [flight, 0]]));
  v.start();
  v.stopAt(v.t + flight + 0.07);
}

export function stormLand(power: number): void {
  const v = voice(0, 0.19 + 0.25 * power);
  const size = 0.62 + 0.38 * power, pitch = 0.86 + 0.27 * Math.random();
  const tail = 0.21 + 0.26 * power;
  // A sharp fracture, then electricity snapping between the branches.
  // A tap stops here. Let its short tail decay before the next tap.
  const split = v.sweep('lowpass', 8900, 1150, 0.16, 0.73);
  v.loop(split);
  split.connect(drive(3)).connect(v.hit(0.26 * size, 0.13, v.out, 0.001));
  const band = glide(v, 'bandpass', 0.76, [[0, 2850 * pitch], [0.057, 710],
    [tail * 0.52, 1730 * pitch], [tail, 420]]);
  const arc = v.arc(band);
  arc.playbackRate.setValueAtTime(1.43 * pitch, v.t);
  arc.playbackRate.exponentialRampToValueAtTime(0.42 * pitch, v.t + tail);
  band.connect(drive(4)).connect(envelope(v, v.out, [
    [0.003, 0.39 * size], [0.068, 0.2 * size], [tail * 0.53, 0.32 * size], [tail + 0.07, 0],
  ]));
  // The lower frequencies of the same discharge carry the bite of
  // repeated taps on small speakers without a separate bass hit.
  const growl = v.sweep('lowpass', 1800 * pitch, 510, tail, 0.9);
  arc.connect(growl);
  growl.connect(drive(5)).connect(envelope(v, v.out, [
    [0.007, 0.29 * size], [0.11, 0.22 * size], [tail + 0.035, 0],
  ]));
  if (power <= 0.33) {
    v.start();
    v.stopAt(v.t + tail + 0.1);
    return;
  }

  // The return stroke rips outwards. Reuse one filtered source per
  // side for the first wavefront and its more distant reflections.
  const long = 1.1 + 1.24 * power;
  for (const side of [-1, 1]) {
    const lane = v.lane(1, side * 0.61);
    const tear = glide(v, 'lowpass', 0.87, [
      [0, 5200], [0.12, 1300], [0.17, 3700], [0.32, 520], [0.56, 235], [long, 110],
    ]);
    v.loop(tear);
    const body = tear.connect(drive(4));
    const lag = side < 0 ? 0.016 : 0.038;
    body.connect(blowAt(v, lag, 0.35 * power, 0.22, lane, 0.001));
    body.connect(blowAt(v, 0.14 + lag, 0.25 * power, 0.34, lane, 0.003));
    const echo = 0.31 + Math.random() * 0.14;
    body.connect(envelope(v, lane, [
      [0.09, 0.12 * power], [0.27, 0.07 * power], [echo, 0.25 * power],
      [0.61, 0.08 * power], [long * (0.52 + side * 0.09), 0.16 * power], [long, 0],
    ]));
  }
  const air = v.sweep('bandpass', 410, 89, 0.77, 0.8);
  v.loop(air);
  air.connect(drive(6)).connect(envelope(v, v.out, [
    [0.035, 0.39 * power], [0.23, 0.24 * power], [0.62, 0.13 * power], [long * 0.8, 0],
  ]));
  v.start();
  v.stopAt(v.t + long + 0.05);
}
