# Bar art

The bottom bar's sculpted pieces (`src/ui/barSculpt.ts`, on the kit in `src/ui/sculpt/`) rendered in Node, in about a
second and with no browser: a form, a colour or the light is changed and looked at straight away, beside a reference
picture.

Node alone, on `@napi-rs/canvas` (a devDependency); the game's own TypeScript is run by Node as it is.

```bash
npm run bar-art                                 # the orb piece: tools/barart/out/orb.png
npm run bar-art -- view=clay name=orb-clay      # its forms alone, in grey clay
npm run bar-art -- level=0.4 name=orb-low       # the orb 40% full
npm run bar-art -- ref=.tmp/reference.webp      # beside a reference: orb-pair.png and orb-sheet.png too
npm run bar-art -- pieces=metalL,slots6-1 ratio=1.28 name=pieces     # the game's own pieces, as it paints them
```

- **`ref=<picture>`** sets ours beside a reference: `box=x,y,w,h` is the reference's piece in its picture,
  `centre=x,y` its orb's middle and `glass=r` its glass's radius (all px of that picture). Ours is drawn at the
  box's size with its orb on the reference's, so the two are at one scale. `<name>-pair.png` is the reference over
  ours, each enlarged three times with its pixels kept square; `<name>-sheet.png` adds the two blended half and
  half, which shows where a form of ours lies off the reference's.
- **`view=clay`** lights every material as plain grey clay: judge the forms there first, a colour hides a wrong one.
- **`level=0..1`** is how full the orb is, cut by a straight line as the game's panel cuts it, the liquid's top
  (the game's own picture of it) laid over the cut.
- **`pieces=a,b,...`** renders the game's own pieces instead (`src/ui/barPieces.ts`: `metalL`, `metalR`, `neckL`,
  `emptyL`, `liquidL`, `surfaceL`, `shineL`, `slots6-1` for the frame of six slots and one apart...), each as
  the game paints it at `ratio=`
  pixels a px of the HUD, side by side and enlarged, with each one's size and how long it took.
- It prints how long the sculpting and the lighting took, and how many samples: the game pays the same once a scale.

A reference picture is never committed: keep it in `.tmp`.
