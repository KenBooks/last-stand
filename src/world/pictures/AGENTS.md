# `src/world/pictures`

Pictures the world hangs, each one the owner has approved for the game: one of the few binary assets allowed (the
root's "Everything is procedural" names them). Everything else in a room is made as the game runs.

The rules across the game are the [root AGENTS.md](../../../AGENTS.md).

- `known-lands.webp`: the chart of the Known Lands on the library's east wall (`world/knownLands.ts`), Kenneth's own
  map (a collaborator's, not the owner's), hung in the place of the hand-drawn one (from Kenneth: "replace this, with
  this in Hollis house"), the owner approving it as an exception (#964). Committed by Kenneth himself, it ships under
  the project's MIT licence as the rest of his contributions do. It was made
  from his original (1117 by 1408, 391 KB, kept in the manager's notes folder, `known-lands/known-lands-original.webp`;
  ask for it before making it again): the grey-and-white checkerboard baked in round its rounded border cut off, the
  border's corners filled with the border's own colour, cropped to the border and shrunk to 1024 by 1304, coded at
  WebP quality 75 by `tools/webp.mjs` (131 KB). It is drawn as a lettered thing, at the screen's pixels at every
  level, and lit by its own glow over a little of the room's (`LOOK` in `knownLands.ts`): lit by the room alone the
  hearth drew it dark and orange.
  - **Size:** at 768 wide, stood as near as the armchair before it lets him (1 m), through the eyes it was 0.82 of a
    texel a pixel and its names were soft; at 1024 it's 1.10. On the GPU 5.1 MB, 6.8 MB with its mip levels.
  - **Loading:** fetched as `world/knownLands.ts` loads and decoded beside the boot, which never waits for it (the
    boot's rooms step once awaited it); written onto the chart as it comes, its bitmap closed then, so it's on the wall
    long before the library is first shown (`lab knownlands` fails if the room ever showed it blank); a fetch that
    fails leaves the plain parchment in its place and says so in the console. On the GPU only while the library is
    shown (let go after the warm-up's draw and as the room is left).
  - **Measured by** `npm run lab -- knownlands` (its sharpness and what the room's light does to it at every level,
    through the eyes and over the shoulder; `--canary` writes it at half size and tints it orange).
- A new picture here is the owner's own, or one he approves: say whose it is plainly in the PR and here, give its
  size to download and on the GPU, and keep its original where it can be found. One its maker commits ships under the
  project's MIT licence; one from anyone else needs a licence that allows that, named here.
