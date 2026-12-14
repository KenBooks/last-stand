// Short recordings share the film's clock. A late chunk joins at the current frame. Keep the
// Opus joins on the sample clock even when an actor's line crosses one of them.
import { musicBytes } from './musicBytes';
import { chunksOf } from './musicStream';

interface Cut { cut: number; delay: number; level: number }

export function filmTrack(id: Parameters<typeof chunksOf>[0], whole: string,
  cuts: Cut[] = [{ cut: 0, delay: 0, level: 1 }]) {
  const stream = chunksOf(id);
  return {
    prepare() { void musicBytes(stream?.urls[0] ?? whole).catch(() => {}); },
    start(ctx: BaseAudioContext, output: AudioNode, offline: boolean, zero: number) {
      const bus = ctx.createGain();
      bus.connect(output);
      const sources = new Set<AudioBufferSourceNode>();
      let stopped = false, next = 0;

      function schedule(buffer: AudioBuffer, origin: number, from: number, to: number, half: number) {
        if (stopped) return;
        for (let i = 0; i < cuts.length; i++) {
          const { cut, delay, level } = cuts[i];
          const left = Math.max(cut, from), right = Math.min(cuts[i + 1]?.cut ?? to, to);
          if (left >= right) continue;
          const at = zero + delay;
          const start = Math.max(ctx.currentTime, at + origin, at + left - half);
          const end = at + right;
          if (start >= end - half) continue;
          const fade = ctx.createGain();
          fade.gain.setValueAtTime(0, start);
          fade.gain.linearRampToValueAtTime(level, Math.min(start + 2 * half, end - half));
          fade.gain.setValueAtTime(level, end - half);
          fade.gain.linearRampToValueAtTime(0, end + half);
          const source = ctx.createBufferSource();
          source.buffer = buffer;
          source.connect(fade).connect(bus);
          sources.add(source);
          source.onended = () => sources.delete(source);
          source.start(start, Math.max(0, start - at - origin), end + half - start);
        }
      }
      async function decode(url: string) {
        return ctx.decodeAudioData(await musicBytes(url));
      }
      async function piece(index: number) {
        const { manifest: { rate, pad, fade, chunks }, urls } = stream!;
        const [from, to] = chunks[index];
        schedule(await decode(urls[index]), Math.max(0, from - pad) / rate, from / rate, to / rate, fade / rate / 2);
      }
      async function begin() {
        if (stream) {
          try {
            await piece(0);
            next = 1;
          } catch {
            // Older WebAudio decoders can play the MP3 even when they refuse Opus.
          }
          if (stopped) return;
          if (next) {
            // The lab schedules everything before starting the offline clock.
            if (offline) await Promise.all(stream.urls.slice(1).map((_, i) => piece(i + 1)));
            return;
          }
        }
        const buffer = await decode(whole);
        schedule(buffer, 0, 0, buffer.duration, 0.01);
      }
      return {
        gain: bus.gain,
        ready: begin(),
        play(t: number) {
          if (!stream || !next || offline || stopped) return;
          const { chunks, rate } = stream.manifest;
          while (next < chunks.length && chunks[next][0] / rate < t + 6) {
            void piece(next++).catch(() => {});
          }
        },
        stop() {
          stopped = true;
          const level = bus.gain.value;
          bus.gain.cancelScheduledValues(ctx.currentTime);
          bus.gain.setValueAtTime(level, ctx.currentTime);
          bus.gain.setTargetAtTime(0, ctx.currentTime, 0.024);
          for (const source of sources) source.stop(ctx.currentTime + 0.13);
        },
      };
    },
  };
}
