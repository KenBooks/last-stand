# The light in the air

Volumetric light and fog (#1179): the sun through the trees and between the houses standing in the air as shafts, a
lamp's light a glow in the mist round it. Read this before changing the air's look, its levels or its checks.

## How it's drawn

- **The engine's** (Bulwark's `gpu/volume.rs`, `shaders/volume_air.wgsl`, `volume.wgsl`, `volume_over.wgsl`): a grid
  of cells on the view (its slices spaced further apart the further off they are), one compute pass lighting each
  cell by the sun where its shadow map says it reaches (four fixed steps a cell through the map) and by the lights
  the engine knows (the light cache's still lamps, the ground's grid of point lights), with Henyey and Greenstein's
  phase for the sun; a second summing them from the eye outward, each cell's light and how much of what's behind it
  is let through (`rgba16float`, energy kept as the sum goes); and a pass over the frame of light before the grade,
  each pixel taking the sum at its depth (`dst * through + light`). The scene's depth is read for it at any samples
  (sample 0 where it has four). It is a part of the frame of its own, "the light in the air" (`FramePart::Volume`),
  so the profile and `lab rust --parts` time it alone.
- **The game's** (`src/engine/air.ts`): the look, `AIR`, a tunable (`--tune air.thick=0.05`, `air.on=0` leaves it
  out), told the engine each frame by the bridge (`Air.tell`) and only when its numbers change. The air lies low:
  thickest on the ground and halving every `halves` m up, so the camera over the hero looks down through thin air.
  It takes little of what's behind it (`kept`, the share of its thickness that scatters light without taking any),
  so it brightens where it's lit and leaves the rest of the frame near what it was. The lamps' share is low
  (`lamps` 0.2): at 1.5 the night square was an orange fog.
- **None for a scene apart** (a guide's portrait), and none where the scene is drawn straight onto the screen
  (Very low, Bulwark's `draws_volume`: no frame of light to lay it over).

## The levels

- `airCells` in `data/quality.ts`, the grid's cells across: High 160, Medium 128, Low 96, Very low none. Handed to
  the engine in the frame's grade (`Grade.airCells`, `core/renderer.ts`). Its cost is the grid's, not the screen's
  pixels: 160 by 90 by 64 cells of 8 bytes is 7.4 MB on the GPU, made as the game first turns it on (at the boot).
- **Very low goes without it** (from the owner: "Very low goes without"): the one thing a level may be darker than
  High by. `lab light --levels` holds such a level to the first level drawn again without the air ("… without the
  air"); every other level is still held to the first as drawn.

## Cost

- Bulwark's lab at 1080p: +0.09 to 0.12 ms at 160 cells, +0.30 at 320.
- The game at a phone's screen (`lab rust --biome forest --parts --device phone`), High: the light in the air
  0.23 ms, 17% of that frame on the 4070 Ti. A phone's own cost hasn't been read (estimated 1.5 to 6 ms from the
  desktop's ratio: read it from a profile, Profile this spot, before calling it cheap).
- The wasm grew some 20 KB.

## Checks

- Bulwark's `cargo run --profile harness --bin lab -- air`: a lit window's shaft in a dark room within its bounds,
  its canaries the sun taken out of the shadow (a haze everywhere) and the window shut (nothing).
- `lab rustcheck`'s `airAsTheLevelAsks` (`tools/lab/page/rustAir.ts`): at noon in the village the air changes some
  48% of the frame (two frames alike 0.1%); its canary, the level's cells none, 0.4%.
- What reads a frame by parts taken out leaves the air out with them, as it leaves the lit shading:
  `rustHouseRule.ts` hides the houses to read their cover, and their shadows in the air went with them (the portico
  views read 67 to 73% of the cover left over ground he sees). A page module reaches the switch through
  `tools/lab/page/airSwitch.ts`, which an A/B's main, with no air, still loads.

## Left

- Low is brighter than High in the forest through the eyes at 0° (`lab light --levels`): the simple trees' leaner
  shadows (`simpleTrees`, `--swap simpleTrees` names it) let more of the sun into the air.
- The lights of the frame's own loop (a skill's, a foe's pooled light) aren't in the air: only the light cache's
  lamps and the ground's grid of point lights.
- A phone's cost, unmeasured.
