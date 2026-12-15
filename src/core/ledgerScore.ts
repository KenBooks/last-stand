// The Golden Medallion runs once on the picture's clock. The vault and the earned lights are
// separate effects, so even a single victory gets its own shimmer.
import { audioContext, effectsBus, musicOutput } from './audio';
import { foregroundScore } from './music';
import { filmTrack } from './filmTrack';
import { hollisLines } from './hollisVoice';
import recording from '../audio/music/hollis-voice.mp3?url';
import whole from '../audio/music/golden-medallion.mp3?url';
import { vaultSounds } from './sounds/vault';
import { medallionSounds } from './sounds/medallion';

// Trim just the score by 3 dB, including when a streamed chunk joins mid-phrase.
const song = filmTrack('golden-medallion', whole, [{ cut: 0, delay: 0, level: 10 ** (-3 / 20) }]);
const speaking = filmTrack('hollis-voice', recording, hollisLines);

/** Only ask once the hero has the offer. Leave the decoded audio to the film. */
export function prepareLedgerScore(): void {
  song.prepare();
  speaking.prepare();
}

export function ledgerScore(offline?: OfflineAudioContext, music = offline?.destination ?? musicOutput()) {
  const ctx = offline ?? audioContext(), dialogue = effectsBus();
  const zero = ctx?.currentTime ?? 0;
  const bed = ctx && music ? song.start(ctx, music, !!offline, zero) : null;
  const hollis = ctx && dialogue ? speaking.start(ctx, dialogue, !!offline, zero) : null;
  if (bed) {
    // Leave space for the quiet lines and fade the last chord before the reward card.
    const gain = bed.gain;
    gain.setValueAtTime(0.319, zero);
    gain.setValueAtTime(0.319, zero + 2.5);
    gain.linearRampToValueAtTime(0.225, zero + 5);
    gain.setValueAtTime(0.225, zero + 8);
    gain.linearRampToValueAtTime(0.161, zero + 10.5);
    gain.setValueAtTime(0.161, zero + 14.5);
    gain.linearRampToValueAtTime(0.225, zero + 17.5);
    gain.setValueAtTime(0.225, zero + 19);
    gain.linearRampToValueAtTime(0.298, zero + 22);
    gain.setValueAtTime(0.298, zero + 25.25);
    gain.linearRampToValueAtTime(0, zero + 26);
  }
  const ready = Promise.all([bed?.ready, hollis?.ready]);
  if (!offline) {
    foregroundScore(true);
    // A missing recording offline leaves the claim, captions and effects working.
    void ready.catch(() => {});
  }
  const vault = vaultSounds();
  let lit = 0;
  const lights: (() => void)[] = [];
  return {
    ready,
    get lightCues() { return lights.length; },
    play(t: number, count: number) {
      bed?.play(t);
      hollis?.play(t);
      vault.play(t);
      while (lit < count) {
        const stop = medallionSounds.light(lit++);
        if (stop) lights.push(stop);
      }
    },
    stop() {
      vault.stop();
      bed?.stop();
      hollis?.stop();
      for (const stop of lights) stop();
      if (!offline) foregroundScore(false);
    },
  };
}
