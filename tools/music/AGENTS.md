# `tools/music`

The music's tool (`README.md`): `loops` finds where a piece can loop, `map` pictures it against itself, `make` cuts a track from it and checks its seam, `seam` checks any track's, and `levels` says how loud each is. How the game plays the tracks is the Music note in `docs/agents/audio.md`.

The rules across the game are the [root AGENTS.md](../../AGENTS.md).

- **The pieces are never committed**: they are the owner's WAVs, and what the tool writes stays in its own `out/`.
- **A track made again prints its loop**, which goes in `TRACKS` (`src/data/music.ts`); then run `npm run lab -- music` to hear it played as the game plays it.
- `seam --canary` must catch a seam put 37 ms off: a check that hears nothing there measured nothing.
- **The chunks are coded CELT alone** (`-application lowdelay` in `encodeOpus`, `audio.ts`): in libopus's default
  mode each file's first 300 ms or so came out 3 to 4 samples out of line with the track (a hybrid mode at its
  start), and every join was heard. CELT's decoder still settles over a file's first 40 ms or so, which the tenth of
  a second of pad either side of a chunk's span (`PAD` in `chunks.ts`) keeps out of what's heard. A join is judged
  against each side's own coding error, never against the error mid-chunk: that swings 15 dB with the music, and
  read so every join failed. `joins --canary` reads every other chunk 37 samples late and must hear it; `lab
  musicstream` runs the same check (`joins.ts`) on the browser's own decoder: Chrome's joins as clean as ffmpeg's.
- `make` made the MP3s again byte for byte as it wrote the chunks: a track's MP3 and its chunks come from one make.
- **No Python** (#975): the tool was Python on librosa, scipy and soundfile until then, and `dsp/` ports what it took
  from them line by line, librosa 0.11's defaults and quirks with it, since they place the beats and the loops:
  `chroma_cqt` estimates the tuning first and builds its CQT an octave at a time, resampling down between octaves;
  `power_to_db` floors 80 dB under the whole spectrogram's loudest; the onsets are shifted 17 frames at hop 64; the
  beat tracker's convolution leaves out its first term and its trim clears frames from either end, not beats (its
  first beat is Crypt Motif's loop start). Rounding is numpy's (`roundHalfEven`) wherever the Python rounded.
- The port was checked against the Python's own outputs: `make` remade all four tracks byte for byte (the same loop
  points to the last digit and the same MP3 bytes), and `map`'s pictures came within 8 of 255 grey of the Python's
  (mean 0.1 to 0.5). What differs is the resampler: soxr's HQ is stood in for by a Kaiser sinc with its rejection
  and band edges (`dsp/resample.ts`), so the top 5% under 11 kHz isn't the same; nothing found reads it.
- The beat tracker's tempo estimate (8 s autocorrelations at every one of the onsets' frames, hop 64) is most of a
  command's time: about 12 s a piece. `make` and `loops` run it once.
- The loops `make` prints, as `TRACKS` keeps them, are rounded to 0.1 ms, up to 2 samples off the track's own: `seam`
  given them reads a join some 10 dB louder than `make`'s own check (sunlit-battle: -22 dB against -33), still clean.
