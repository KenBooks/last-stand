# `src/audio`

The recorded audio here covers music and Hollis’s medallion performance (`music/`), Trials travel sounds, Hollis’s scene and Hollow Star (`sounds/`), Hollis’s and Odo’s lines, and Moonleap (`sfx/`). Keep other effects synthesized with WebAudio (`core/audio.ts`).

- `hollis.ts` selects the [library replies](hollis/AGENTS.md). The shared lip shapes and timed accents live in `hollis/poses.ts`.
- `odo.ts` selects the [shop lines](odo/AGENTS.md). Queue only the last item inspected and let Odo finish talking before an aside. Never take his hands away from work or a chess move.
- `speech.ts` plays a single local line through Effects and Master. Changing the reply or leaving the encounter cancels pending fetches and fades the old voice. The same decoded samples drive the speaker's model and portrait on the audio clock.

The music plays through a volume of its own and the master's (`musicOutput` in `core/audio.ts`, the pause menu's Music and Master sliders, #408), not straight to the speakers.

The rules across the game are the [root AGENTS.md](../../AGENTS.md); each directory under this one has an AGENTS.md of its own.
