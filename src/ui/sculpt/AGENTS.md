# `src/ui/sculpt`

The UI's metalwork and glass made as forms and then lit, in place of gradients painted by hand: a piece is a height
field (a relief) built of a few kinds of form, and its highlights, shadows and edges come from lighting that. Why:
five passes of the bottom bar painted with canvas gradients were each failed against its reference as flat ("you
spent many hours and built slop", from the owner, who then asked for it procedural but understood first). What reads
as carved gold in the reference is form: a rounded moulding has a bright crest toward the light, a dark side away
from it and a bounce along its foot, a folded leaf has a lit face and a dark one, a groove is dark, a piece throws a
shadow on what it lies over. Painted by hand, each of those is a guess; lit, they are right together.

The rules across the game are the [root AGENTS.md](../../../AGENTS.md); the UI's are [`src/ui/AGENTS.md`](../AGENTS.md).

- **No DOM and no canvas here**: plain typed arrays in, red-green-blue-alpha out, the modules importing each other
  with their `.ts` extension, so `npm run bar-art` (`tools/barart`) runs them in Node and shows a piece beside a
  reference in a second. The game paints the same pixels into a picture once a scale.
- **Everything procedural, nothing a bitmap**: a piece is numbers in code (`../barSculpt.ts`, `../slotSculpt.ts`),
  made as the page runs: in a worker, once a scale (`../barPieces.ts`, `../barSculpt.worker.ts`). How the game
  lays the pieces, and what went wrong there, is [`docs/agents/ui-bar.md`](../../../docs/agents/ui-bar.md).
- **A piece for the other side is mirrored as forms** (`mirrored`), then lit: mirrored as a picture, its light
  comes from the wrong side, and the two ends of one bar disagree.
- **An ornament that stands on a middle is sculpted on it**, and a test measures it on the forms
  (`tools/lab/test/barOrnaments.test.mjs`): the jewel at an orb's foot was set 2 px to one side by eye, and the
  owner saw it.
- **The owner's eye leads, over a reviewer's**: an adversarial review failed the first sculpted orb on every part
  (its leaves a fan of like blades, its rings of one thickness, its emblem hard-edged), and three rounds answered it
  with small leaves on wandering stems, a stepped moulding, a rimless emblem and softer gold. Shown both, the owner
  picked the first: "I like this more than the latest one, more coherent". A piece's parts are few, bold and of one
  family (one fan, one moulding, one jewel); a review's list of faults is weighed against that before it is followed.
- Units: a form is given in px of the art; a relief holds `k` samples to a px, and its heights in samples, so a
  slope read off it is true at any scale.

## Notes by module

<!-- sorted -->
- `glass.ts`: an orb as a sphere seen from in front and a bar as a tube from its side, a sample at a time. What makes
  the orb read as glass, measured on the reference: nearly black toward its rim, the body's colour only in its middle,
  light gathered at its foot (the brightest thing in it, warmer than the liquid), a pale sheen across the upper left,
  one small hot glint with a bloom, and the ring's shadow across its upper left. The emblem is a picture sunk in the
  liquid (a relief of its own, lit in the liquid's hue from its foot), swollen with the sphere's face and lit through
  by the glow: drawn over the glass in one flat tone it read as a sticker. The liquid, the empty glass and what lies
  on the glass are three layers, so the game cuts the liquid alone to the value, and lays its top over the cut
  (`liquidSurface`: an ellipse seen from a little above, stretched to the glass's width at that height; a flat strip
  there read as a line laid on the glass). A bar's tube is one column
  (`tubeColumn`, and `emptyTube` for its well: the same glass with nothing in it, dim in its hue), drawn along it.
- `light.ts`: one key light from the upper left and a little toward the eye, a warm bounce from below, a ramp from
  the metal's shadow to its highlight (the gold: a brown shadow, a warm body, a cream highlight), a tight glint. The key counts cubed, so a face must turn well toward the light to be bright:
  squared, every leaf was cream all over. A hollow darkens by how far it lies under its neighbourhood, a piece's
  shadow is thrown along the light on what lies lower, and the ground gets that shadow and a dark gathered against
  the piece, which seats it on the world. A sample is lit at the steepest as a slope of `STEEPEST`: a piece's edge
  is a wall, and takes a light or a dark line as it faces. `shrunk` makes the picture from samples finer than it
  (two each way: edges smooth, a glint not a square).
- `relief.ts`: a relief and the forms laid on it (`stamp`: a shape says at each sample how far inside its edge it is
  and how high; the higher takes the sample, so pieces overlap as they would lying on each other): a ring, a plate
  with a bevel (with `table`, a jewel's facets), and the cross-sections a swept piece takes (`round`, `folded`,
  `twinBead`); `mirrored` is a relief turned left to right.
- `sweep.ts`: a cross-section swept along a path (`Trace`: lines, arcs and curves joined, as points under a px
  apart), its width, height and base free to change along it: the moulding round the orb and on along the bar is
  one path, so it flows; a leaf is a `folded` section along its spine, widest a third along. Each sample asks only
  the segments in its bucket of a grid, so a long path costs a sample no more than a short one.
