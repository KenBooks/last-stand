# `tools/handref`

The hands' reference: a real hand's fist (MakeHuman's base mesh, CC0, closed by its own rig and weights) that the
game's sculpted hands are judged against from the same studio views. Nothing here ships.

The rules across the game are the [root AGENTS.md](../../AGENTS.md).

- `node tools/handref/reference.mjs --makehuman <folder> --json tools/handref/out/reference-fist.json` makes the
  reference once (0.4 s), from a folder of MakeHuman's base mesh, rig and weights (its CC0 assets, fetched outside
  this repo: not committed); `--fit-thumb` searches the thumb's angles, `--open` and `--size` draw its sheet.
  `npm run handref` then draws the game's hands beside it and scores them (`run.mjs`, `studio.mjs`).
- **Node since #975** (it was Python with numpy and Pillow), ported line by line: the JSON comes out equal byte for
  byte to the Python's, and the sheet's reference row equal to the pixel (2026-11-29). The skin is blended linearly
  (the old header said dual quaternions; its code never did). Tests: `node --test "tools/handref/test/*.test.mjs"`.
