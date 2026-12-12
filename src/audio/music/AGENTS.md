# `src/audio/music`

The music's tracks, one for each biome's lobby (and between its runs' waves) and one for its waves' fights, played by `core/music.ts` (the Music note in `docs/agents/audio.md`) where `data/music.ts` says each loops. `tools/music/README.md` says how each was cut from its piece.

The rules across the game are the [root AGENTS.md](../../../AGENTS.md).

- **Never edit a track by hand.** Each is made by `npm run music -- make` from its piece, which prints where it loops; that loop goes in `TRACKS` (`data/music.ts`), to the last digit, every time a track is made again. `make` writes its chunks too: a folder of the track's name beside it (`<id>/<id>.NN.webm`, 3 s of Opus each, and `chunks.json`, where each one stands), which the game streams; the MP3 is fetched only where a browser can't decode Opus.
- **The pieces aren't committed.** They are WAVs the owner keeps; any in the repo's root are waiting to be made into tracks: leave them untracked.
- The tracks are MP3s at 44.1 kHz, LAME's VBR quality 5 (about 110 kbps), within a dB of each other (`npm run music -- levels`); keep a new one the same. Their chunks are Opus at 48 kHz, a 32 kbps target (about 44 kbps as coded, 1.84 MB for the four where the MP3s are 4.94): neither is in the install's precache (`scripts/pwa.ts`), each kept once fetched.
- A new track needs its id and loop in `TRACKS`, its import in `core/music.ts`'s `URLS`, a biome's `music` that plays it, its place in `lab music`'s `EXPECTED` (`tools/lab/page/music.ts`) and in `lab musicstream`'s `WHOLE` and `--tracks`; its chunks are found by their folder (`core/musicStream.ts`). Check them with `npm run lab -- musicstream --canary`, and the MP3s as a browser without Opus plays them with `npm run lab -- music --no-opus`.
