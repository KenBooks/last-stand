# `tools/photos`

The photos' tool (`README.md`): `ground` makes a Poly Haven texture into a ground recipe's two photos, `seams` checks
a stored photo's edges. What a photo must be is in `src/core/photos/AGENTS.md`.

The rules across the game are the [root AGENTS.md](../../AGENTS.md).

- The margin (`MARGIN` in `webp.mjs`) is the game's (`margin` in `PHOTO_FILES`, `src/core/pbr.ts`): change both, or
  the game crops what isn't a margin.
- Judge a ground in play at full size before keeping it (`npm run lab -- light --ab`, its frames in
  `tools/lab/out/light/`): at their own size Poly Haven's grounds read as a blur from the camera.
- Ported from Python (Pillow, numpy) in #975, kept to what Pillow did where it changes numbers: a 16-bit grey
  displacement PNG keeps its 16 bits before it's stretched (`png.mjs`; a canvas gives 8 of them), other 16-bit PNGs
  their high byte, and rounding takes halves to even. The WebP coder is now Skia's (`@napi-rs/canvas`), not Pillow's
  `method=6`: at the same quality its files are 3 to 8% bigger (forest-leaves 337 KB against 323) and as close to
  the original (mean error 3.42 against 3.51 of 255), its edges the same to 0.04. Its `VP8X` and sRGB `ICCP` chunks
  are dropped (`plainVp8`), so a photo is the simple lossy WebP the committed ones are.
- `ground --into <folder>` writes elsewhere than `src/core/photos`: try a texture, or check the tool, without
  touching the committed photos (`--into tools/photos/out/check`).
- Its tests (`node --test "tools/photos/test/*.test.mjs"`, under a second) hold the PNG reader, the margin and the
  rounding, and the seam measure's canary: a committed photo cut in half must step 3 to 25 times across u, coded or
  not, where the photos themselves step 0.8 to 1.2.
