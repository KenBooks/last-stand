# `tools/barart`

The bottom bar's sculpted pieces rendered in Node beside a reference (`README.md`): `npm run bar-art`.

The rules across the game are the [root AGENTS.md](../../AGENTS.md); the kit it renders is
[`src/ui/sculpt/AGENTS.md`](../../src/ui/sculpt/AGENTS.md).

- **It runs the game's own modules** (`src/ui/barSculpt.ts`, `slotSculpt.ts`, `barPieces.ts`, `src/ui/sculpt/*.ts`), which is why they import each
  other with their `.ts` extension and touch no DOM: what the tool draws is what the game paints.
- **Its picture is a mock-up of the piece's place, not the game's frame**: the ground, the reading's font (Georgia)
  and the bar's liquid drawn to the picture's edge are the tool's own. The game's frame is `npm run lab -- ui`.
- **Compare at the reference's scale** (`ref=`, its `box`, `centre` and `glass`): judged at another size, a rim's
  width or a leaf's length reads wrong. Look at `view=clay` before the colours, and at the blended row of the sheet
  for where a form lies.
- **`pieces=` is the game's own pictures** (`sculptPiece`, what its worker runs), at a HUD ratio you give: use a
  ratio that isn't whole (1.28 is 1920 by 1080's), as most screens' are. How they're laid and joined in the game is
  the lab's to show (`docs/agents/ui-bar.md`).
- A round is a second (some 130 ms for the orb piece at 2.8 samples a px of the art), so change one thing a round.
