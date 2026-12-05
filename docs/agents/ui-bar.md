# The bottom bar's look

The run's bottom bar (`src/ui/bottomBar.ts`, its skills' row `hotbarPanel.ts`): the health's orb and bar, the
skills' slots each in a frame of its own, the energy's bar and orb, one piece of dark iron and gold from end to
end. Read this before changing how it looks or what it's made of. The UI's rules are
[`src/ui/AGENTS.md`](../../src/ui/AGENTS.md); the sculpting kit's are
[`src/ui/sculpt/AGENTS.md`](../../src/ui/sculpt/AGENTS.md).

## What the owner asked for

The UI redesign's first step ("lets redesign our UI, skillbar only for now"), to a reference of an ornate dark-metal
bar, a style reference alone: nothing of it is copied, the emblems and shapes are our own, and the skill icons stay
the painted ones ("style reference only, skill images stay as they were"). Decisions since, each still standing:

- "lets remove this element it pushes too high": a gem crest stood high over the skills. Nothing stands over
  them now.
- "lets make energy drain to right, left to right": the health fills from the left and the energy from the right,
  each from its orb.
- "on small screens lets collapse to just orbs, no bars, and current value inside orb, no max": a window that leaves
  a bar under `NARROW.pill` draws each orb alone with its value in it (no emblem), a short neck to the skills.
- "this divider between energy bar ( and health bar on the other side) makes no sense, lets remove it": a bar's
  inner end runs flat under the first skill's frame, nothing standing where they meet.
- "try procedural, but understand what you're building first... because you spent many hours and built slop": five
  passes painted with canvas gradients were each flat beside the reference. The bar is sculpted and lit now
  (`src/ui/sculpt`).
- "I like this more than the latest one, more coherent": of the first sculpted orb against three rounds changed to
  answer a reviewer. Few, bold parts of one family: one fan of creased leaves, one twin-bead moulding, one jewel.
- "can you make sure that all decorative elements are centered where they're supposed to be centered ?": the jewel
  at an orb's foot was sculpted 2 px left of its middle. Every ornament that stands on a middle is held on it (below).
- "the level is lame, right ?": the liquid's level in an orb was a flat strip of light laid across the glass. It is
  the liquid's top seen from a little above now: a shaded ellipse as wide as the glass is at that height
  (`liquidSurface`, `followSurface`), its far half over the empty glass behind, its near edge lit.
- "it looks good, but its too big, can we remove double border, like skill border and container border, and just
  have one, skills, it should make it not as tall = smaller, adjust orb sizes accordingly": the slots stood in a
  tray framed by the orbs' own moulding, a pair of leaves along its top and a jewel at its foot: a border round the
  slots' borders. The tray's frame, plate, leaves and jewel are gone (their forms are in the history, `traySculpt.ts`
  at `5ea0e41e5`); each slot keeps its own frame, the row is 90 px of the HUD tall for 104, and the orbs, the rails
  and the tubes are sized to it.

Touch keeps main's two pills in the top left corner with a gloss (`barFrames.ts`), no orbs.

## How it's made

- **Forms** (px of the art, `barSculpt.ts` and `slotSculpt.ts`): an orb's piece is its fan of leaves, its twin-bead
  moulding round the glass and out along the bar as two rails, the iron they're set in, a jewel at the glass's foot
  and a drop under the lower rail; a slot's frame is a small moulding of the same family round its slot, its
  corners rounded. The energy's pieces are the health's mirrored as forms (`mirrored`), then lit: mirrored as
  pictures, their light came from the upper right.
- **Pieces** (`barPieces.ts`, no DOM): each form lit and shrunk to a picture at the screen's own pixels, and each
  orb's glass in three layers (`sculpt/glass.ts`: the empty glass, the liquid with its emblem sunk in it, what lies
  on the glass), so the game cuts the liquid alone to the value. `SCULPT` is the px of the HUD to a px of the art.
  The forms were drawn for an orb's box of 104 px of the HUD: every measure of an orb, a rail and a tube goes through
  `sized()`, so `ORB` alone resizes them, and a slot's frame keeps its own (`SLOT_SCULPT`, `SLOT_FRAME` 76).
- **Made in a worker, once a scale** (`barSculpt.worker.ts`, kept by `barSculptArt.ts`): some 130 ms for an orb's
  piece at 2 pixels a px, off the main thread. They're asked for as the game loads on a mouse's screen
  (`prepareBarPieces`); a paint at another scale draws the kept piece stretched and asks for a new one once the scale
  has stood 200 ms (a window dragged by its edge); a piece not yet made paints nothing. Each panel showing one is
  painted again as its piece comes (`SculptedPictures.follow`, each frame: a compare of two keys a picture). The lab
  waits for them (`waitsFor` in `kit/svgArt.ts`).
- **Runs**: a bar's rails past its orb's piece are a moulding that is the same all along, so each is the rows of
  its piece's last column drawn along the length (`SculptedPictures.run`).
  A mirrored piece's column is read 8 px in: its first columns are short of the shadows thrown from past its edge.
- **The bars** are a glass tube (`paintTube`: `tubeColumn`, a column of the tube drawn along it), the well an empty
  one of its hue. Each starts a little past its orb's middle under the orb's iron, which hides its first 27 px
  (`BAR_TUCKED`): fills start there, and its words are centred in what shows. Its far end, glass and rails, runs
  3 px under the first or last skill's frame (`KEYS_OVER`): the row keeps the skills that much less room than they
  take, and they are laid over it.

## What went wrong, and what holds it now

- **A picture is drawn stretched over its panel's box.** A piece's pixels are its box rounded up to whole pixels; in
  a panel of the box's size they were squeezed back by part of a pixel, which blurred every row and its last rows by
  half a pixel, and a run cut from those rows stepped where it left its piece. A piece's panel and picture are as
  large as its pixels (`wholeSize`), and a run is laid on its piece's own pixel rows (`wholeRows`: its top from the
  piece's a whole count of pixels). The HUD's scale is a share of the screen, almost never whole (1.28 at 1920 by
  1080): check a join at such a scale, never only at 1.
- **The skills' row is as tall as the bars'** (`HOTBAR_HEIGHT` throws if it isn't `ORB`): a slot's frame on its
  middle, its key's tab hung 7 px under it and as much kept over it. Pieces that share a moulding share a row grid:
  the tray's ends, while it had a frame, stood 2 px above the bars' row, and their rail stubs lay a part of a pixel
  off the bars' rails at most scales.
- **Two pictures never meet end to end, and never lie on each other for long**: a picture's end row blends with the
  empty atlas beside it, so a run laps its piece by 3 px (`LAP`), over the same pixels; and both carry soft
  shadows, which drawn twice are a dark tick under the moulding (plain at 4K). So a run's lapped end is cleared but
  a pixel (`LAP_KEPT` in `barSculptArt.ts`: 1.5 still ticked, 0.5 left a faint line down the rail), and that
  pixel only on its solid rows (`softRows`: a shadow's row kept there was a 1 px notch under each rail), and nothing
  is sculpted twice: a bar's rails end under the first skill's frame, whose own moulding lies over their ends, with
  no end piece between (the tray's ends once had stubs of the bars' rails, which lay on the rails' own runs).
- **A run is a whole count of pixels long** (`wholeLength`): its picture squeezed into a box of less, its far end
  moved by up to a pixel, which ate the lap there: a hairline down both of the energy's rails at 1920 by 1080 (its
  lapped end is the far one; the health's, at its start, never showed it). A run laid from its end says so
  (`Run.fromEnd`), and the part of a pixel it grows by is at its start.
- **An empty orb is dark glass in its hue, not a black hole** (`emptySphere`): at a quarter of the health a reviewer
  and the owner's own pictures showed a void with a lone glint.
- **The liquid's top is one small picture stretched** (a side's `surface` piece, 62 by 12 px of the HUD): the value
  moving sets its panel's box, as wide as the glass at that height and `SURFACE_TILT` of that tall, and nothing is
  painted. Its middle is on the level, where the liquid's picture is cut straight: the ellipse's near half covers
  the cut.
- **A slot's frame is a panel of its own inside the bevel**: sized by its pixels as the bevel itself, the slots grew
  by part of a pixel each and their row with them.
- **Ornaments stand on their middles**: `tools/lab/test/barOrnaments.test.mjs` measures the forms (an orb's jewel on
  its orb's middle, mirrored too; each emblem on its glass's; a slot's frame even round it; the liquid's top even
  either side), and `lab ui --states skillBar` reads where the game lays them (`barOrnaments`: each orb's glass in
  its ring both ways; `--canary` lays the health's glass 4 px off).
- **The owner's eye leads over a reviewer's** (`src/ui/sculpt/AGENTS.md`).

## Its room and its cost

- The row is 90 px of the HUD tall (`ORB`; 80 on main, 104 while the skills stood in a framed tray) and stands 15
  up, so the status row over the health stands at 114 (`#buffs`, `_hud.scss`), and each orb's room is taken from
  the bars' width (`ORB_ROOM` in `barWidth`; with the bag open `BAG_BAR.less`, or the health's fan ran off the
  window and the energy's into the bag's panel: `lab ui --states bagBar` holds both). The fan reaches 22 px past an
  orb's box and its lowest leaves 14 under it (`FAN_OUT`, `FAN_UNDER`).
- With the bag open the chevron stands on the energy's rails, which run on under it over a dark plate. An orb alone
  has that plate between its neck's rails too, from under its ring (`NECK_PLATE`): the neck's piece is rails alone,
  and the ground showed between them, plain beside the chevron's plate.
- **Pictures, a desktop's bar at 300 px bars** (px of the HUD, squared): the two orbs' pieces 36 thousand, their
  glass's six layers and two tops 25, the tubes' six (a well, a fill and its brighter pulse a side) 75, the rails'
  runs 23, a slot's frame (one picture for every slot) 6: some 165 thousand (217 with the framed tray and the row at
  104), in the label atlas (16 MB at the least): 1.1 MB of it at a HUD ratio of 1.28 (1920 by 1080), 4.3 MB at 2.56
  (4K). None new each frame, no new texture and no pipeline (the kit's panels). Kept beside the atlas: each
  piece's canvas, the same pixels again less the tubes and the runs. Touch draws none of it.
- The worker's script is 16 kB of the build.

## Checking it

- `npm run bar-art` (`tools/barart`): a piece in Node in a second, beside a reference, in clay, or the game's own
  pieces side by side (`pieces=metalL,slot ratio=1.28`).
- `npm run lab -- ui --states skillBar` pictures the band along the foot and its ends and middle close up, and holds
  the ornaments on their middles; `run`, `status`, `barsBusy`, `barsFull`, `bagBar --class warrior` and
  `barsBusyTouch` hold its fit at each screen `src/ui/AGENTS.md` lists, with `--screen 628x545@1.25` for the orbs
  alone.
