// Hollis's four lines. Each word carries its own vowel shapes and the consonants
// that close the lips. Local speech engines with word events retime these as they speak.
import { volumeSettings } from '../core/audio';
import { clamp, smooth } from '../util';

interface Line {
  at: number; until: number; text: string;
  // Seconds from the line's start, then mouth shapes along the word.
  words: [number, string][];
}

export const HOLLIS_LINES: Line[] = [
  { at: 0.4, until: 3.2, text: 'My master gave me this key.',
    words: [[0, 'mAe'], [0.3, 'mAaer'], [0.94, 'aei'], [1.34, 'mi'], [1.58, 'ie'], [1.85, 'eii'], [2.35, 'm']] },
  { at: 3.55, until: 6.4, text: 'Now I give it to you.',
    words: [[0, 'eAou'], [0.49, 'Ae'], [0.77, 'eif'], [1.15, 'ie'], [1.37, 'eu'], [1.62, 'iouu'], [2.27, 'm']] },
  { at: 6.65, until: 9.95, text: 'Take it to the stair behind the hall.',
    words: [[0, 'aei'], [0.36, 'ie'], [0.53, 'eu'], [0.73, 'e'], [0.9, 'eaAr'], [1.42, 'miAe'],
      [1.98, 'e'], [2.17, 'aOo'], [2.77, 'm']] },
  { at: 10.15, until: 13.55, text: 'When you turn it… stand back.',
    words: [[0, 'uea'], [0.31, 'iu'], [0.55, 'ero'], [0.97, 'im'], [1.72, 'eaAe'], [2.22, 'mAae'], [2.82, 'm']] },
];

// Opening and rounding as shares of the full movement. "m" also closes for b and p.
const SHAPE: Record<string, [number, number]> = {
  m: [0, 0], f: [0.09, 0], i: [0.24, -0.45], e: [0.43, -0.24], a: [0.68, 0],
  A: [1, 0], O: [0.78, 0.62], o: [0.56, 0.76], u: [0.25, 1], r: [0.34, 0.36],
};

function shape(line: Line, elapsed: number): [number, number] {
  const words = line.words;
  const i = words.findIndex(([start]) => start > elapsed) - 1;
  if (i < 0) return SHAPE.m;
  const [from, sounds] = words[i], [end, next] = words[i + 1];
  const k = (elapsed - from) * sounds.length / (end - from), j = Math.floor(k);
  const a = SHAPE[sounds[j]], b = SHAPE[sounds[j + 1] ?? next[0]];
  const u = smooth(k - j);
  return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
}

function localVoice(synth: SpeechSynthesis): SpeechSynthesisVoice | undefined {
  const english = synth.getVoices().filter(v => v.localService && /^en\b/i.test(v.lang));
  return english.find(v => /george|daniel|arthur/i.test(v.name))
    ?? english.find(v => /david|alex|fred|james|\bmale\b/i.test(v.name))
    ?? english.find(v => v.lang === 'en-GB') ?? english[0];
}

/** A speaking part belongs to one showing. Skipping, a hidden tab or the end
 * of the scene must never leave speech playing over the next conversation. */
export class HollisVoice {
  private readonly synth = window.speechSynthesis;
  private current?: SpeechSynthesisUtterance;
  private line?: Line;
  private now = 0;
  private began = 0;
  private ended = false;
  private started = false;

  constructor() {
    this.synth?.getVoices(); // Ask before the first cue on browsers that load voices asynchronously.
    document.addEventListener('visibilitychange', this.visibility);
  }

  private visibility = (): void => {
    if (this.current) {
      if (document.hidden) this.synth.pause();
      else this.synth.resume();
    }
  };

  private silence(): void {
    if (!this.current) return;
    this.current = undefined;
    this.synth.cancel();
    if (this.synth.paused) this.synth.resume();
  }

  private speak(line: Line): void {
    const { master, effects } = volumeSettings();
    if (!this.synth || typeof SpeechSynthesisUtterance === 'undefined' || !master || !effects ||
      this.synth.speaking || this.synth.pending || document.hidden) return;
    const voice = localVoice(this.synth);
    if (!voice) return;
    const u = new SpeechSynthesisUtterance(line.text);
    this.current = u;
    u.lang = voice.lang;
    u.voice = voice;
    u.pitch = 0.84;
    u.rate = 0.94;
    u.volume = 0.72 * (master * effects) ** 2;
    u.onstart = () => {
      if (this.current !== u) return;
      this.started = true;
      this.began = this.now;
    };
    u.onboundary = event => {
      if (this.current !== u || event.name !== 'word') return;
      const word = line.text.slice(0, event.charIndex).trim().split(/\s+/).filter(Boolean).length;
      if (word < line.words.length - 1) this.began = this.now - line.words[word][0];
    };
    u.onend = u.onerror = () => {
      if (this.current !== u) return;
      this.ended = this.started;
      this.current = undefined;
    };
    try { this.synth.speak(u); }
    catch { this.current = undefined; } // speech disabled by the browser
  }

  /** Held shots and muted play use the authored timings. */
  pose(t: number, held: boolean): [number, number] {
    this.now = t;
    const line = HOLLIS_LINES.find(l => t >= l.at && t < l.until);
    if (held) { this.silence(); return line ? shape(line, t - line.at) : SHAPE.m; }
    if (this.current) {
      const { master, effects } = volumeSettings();
      if (!master || !effects) this.silence();
    }
    if (this.line !== line) {
      this.silence();
      this.line = line;
      this.started = this.ended = false;
      if (line) {
        this.began = line.at;
        this.speak(line);
      }
    }
    if (!line || this.ended) return SHAPE.m;
    if (this.current && !this.started && t - line.at < 0.35) return SHAPE.m;
    const [open, round] = shape(line, t - this.began);
    const ease = smooth(clamp((line.until - t) / 0.09, 0, 1));
    return [open * ease, round * ease];
  }

  stop(): void {
    document.removeEventListener('visibilitychange', this.visibility);
    this.silence();
  }
}
