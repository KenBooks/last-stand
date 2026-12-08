# `lab resolution`

The pause menu's Resolution draws what it says at every quality level (`src/core/quality.ts` `setResolution`,
`src/ui/menus.ts`). From the owner, a day after #1256 tied the scene's share of the screen's pixels to the level and
took the setting out, as players said resolution and quality didn't work as meant: "lets bring back resolution
slider we removed yesterday.... but have an Auto option, which will be the default, but they could tweak if they
want".

```bash
npm run lab -- resolution --screens 1920x1080@1,832x384@3.75   # a desktop's and an S25's screen
npm run lab -- resolution --ab                                 # main has no Resolution: it fails there
npm run lab -- resolution --canary --screen 832x384@3.75
```

It presses each choice of the row (Auto, 100%, 75%, 50%, 25%) and then each level of Graphics, both by the menu's
own buttons, and reads the engine's scene once it's sized (`rustSceneSize`, the engine's own, not the game's ask),
at most 30 frames a switch:

- **Auto draws the level's own share** (`sceneShare` in `src/data/quality.ts`: High 100%, Medium 75%, Low and Very
  low 50%), as main draws it: the Auto rows are main's line for line.
- **A fixed choice draws its share at every level**, and again through Auto's steps (`useQuality`, the way Auto
  applies a level, the setting left alone: with the setting Auto the lab's quick frames would have Auto try the
  level above under the reading). #1241's review found a cap that silently lowered a player's 100%: nothing may.
- **The row says what's drawn**: its lit button is the choice, and Auto's note beside it ("Auto (75%)") the share
  the scene is drawn at, within half a percent.
- **A Resolution kept from before #1256 is let go as the game boots** (the cookie `last-stand-resolution`, a fixed
  share chosen before the levels had shares, which a player kept on would not know of): with it set to 50%,
  `initQuality` boots at Auto and deletes it; the player's own (`last-stand-scene-resolution`, 75%) boots at 75%.

- **A switch is live**: at each level every choice is pressed in turn and watched 50 frames, and none may ask the
  engine for a pipeline in play (`PIPELINES.late`) or leave a draw out for one compiling (`PIPELINES.unready`): the
  scene's targets are sized again and its samples set, nothing else. 0 and 0 at every level on a desktop's and an
  S25's screen, booted warm, `--cold`, and `--cold --boot verylow`.

A table a screen: a row a choice, a column a level, each cell the share drawn, `!` where it wasn't the setting's
within the frames a switch may take. On main (#1256 to this PR) the row is missing and only Auto is read: it fails
saying so.

`--canary` lowers the scene to the level's share after every switch (`setResolutionShare`), as a cap would: every
fixed choice at a level whose own share differs must read wrong (on an S25's screen 36 readings, the share
drawn and the row's note, over the 24 such stops), and the run fails only if none is caught. It also shows a box
of a blending, side and depth writing none else has before the hero as the switches at High begin: its pipeline
must be counted (2 asked in play, 250 draws left out on an S25's screen).
