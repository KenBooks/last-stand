// Short recognisable tails on the existing voices. The parent voice owns
// their stop and pause envelopes, even with several volleys in flight.
import { blowAt, glide, grit, swellAt, type voice } from '../audio';

type Voice = ReturnType<typeof voice>;

function whistle(v: Voice, delay: number, from: number, to: number, time: number, gain: number, pan: number) {
  const out = v.lane(1, pan);
  const f = glide(v, 'bandpass', 9, [[delay, from], [delay + time, to]]);
  v.loop(f);
  f.connect(swellAt(v, delay, delay + time * 0.33, gain, time * 0.72, out));
  const note = v.osc('sine', from, swellAt(v, delay, delay + time * 0.21, gain * 0.11, time * 0.52, out));
  note.frequency.setValueAtTime(from, v.t + delay);
  note.frequency.exponentialRampToValueAtTime(to, v.t + delay + time);
}

export function featherSong(v: Voice, pull: number, fan: boolean) {
  if (!fan) {
    whistle(v, 0.008, 1720 + 530 * pull, 960, 0.19, 0.12 * pull, 0);
    return;
  }
  for (const side of [-1, 0, 1])
    whistle(v, 0.018 + 0.017 * side, 1550 + 330 * side, 660 + 160 * side, 0.31, 0.13 * pull, side * 0.75);
}

export function lanceTail(v: Voice, full: boolean) {
  const note = v.osc('triangle', 290, blowAt(v, 0, full ? 0.115 : 0.057, 0.21));
  note.frequency.exponentialRampToValueAtTime(66, v.t + 0.17);
  whistle(v, 0.02, full ? 1310 : 950, 255, 0.52, full ? 0.21 : 0.14, 0);
}

export function descending(v: Voice, fall: number) {
  for (const side of [-1, 1]) whistle(v, 0.026 + side * 0.018, 2740 + side * 550, 670, fall, 0.12, side * 0.7);
}

export function sprout(v: Voice) {
  for (const [delay, hz] of [[0.05, 360], [0.115, 535], [0.21, 805]]) {
    const note = v.osc('sine', hz, blowAt(v, delay, 0.064, 0.26));
    note.frequency.setValueAtTime(hz, v.t + delay);
    note.frequency.exponentialRampToValueAtTime(hz * 1.32, v.t + delay + 0.115);
  }
}

export function strawCall(v: Voice, time: number, rising: boolean) {
  const start = rising ? 460 : 940;
  whistle(v, 0.04, start, rising ? 940 : 310, time + 0.22, 0.18, -0.24);
  grit(v, 7, time * 0.6, 0.28, 2600, 6100, 0.054);
}
