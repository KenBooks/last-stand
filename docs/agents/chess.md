# Chess tables

Paths here are relative to `src/world/`. The rules and matches are covered in
[`src/chess/AGENTS.md`](../../src/chess/AGENTS.md).

## Chairs

`chessFurniture.ts` builds the shop, library and Homestead chairs. The wood,
welt and cushion meet at 405 and 415 mm above the floor. Keep their exposed
faces separate. A brass box buried flush inside the seat flashed along the
edges as the camera moved. The cushion top at 460 mm and the sliding rail
heights set the seated pose and the hand contact.

## Pieces and finishes

- `chessGlass.ts` builds Hollis's lampwork in millimetres. The clear and coloured parts merge separately.
  Match the turned parts' indexed geometry when adding shapes. Wind the coloured canes at the surface.
  Even a fraction of a millimetre inside, they nearly vanish through the short rook and pawn stems.
- `chessFinish.ts` supplies the window reflections absent under the Homestead stair. The black pieces used
  to lose their contours against the dark squares. `polishPiece` maps the pane by the assembled normals
  after `mergeChildren`. Only the ebony uses those UVs at home, including the horse's crest and mane.
- `chessKnight.ts` and `chessGlass.ts` point the muzzle and bill along local +Z. Only `standAt` turns
  the piece by colour. A turn baked into the head passed a check of the base rotation. Run
  `lab ui --states chessKnights` to check the actual geometry on all four boards.
  Keep all parts direct children for the merge and Odo's reflection UVs. Each section's
  optional angle is the tilt of its normal from +Y toward +Z, in radians, for the swan's curved neck.
- `chessPieces.ts` builds Staunton pieces with 25 to 31 mm feet for 46 mm squares. The bishops show the cut
  from both seats. `chessWood` multiplies the bow grain's roughness. The near candle in `houses/tavern.ts`
  already gets a boost in `rooms.ts`. Check the a-file and near rank for glare in Opponent view with `lab ui --states chess`.
- `chessSkins.ts` paints the glass reflections into the panes. Keep the field satin under the lamps.
  At 0.21 roughness the library lamp bloomed across the e- and f-pawns. Check the opening position
  looking down from White and from the opposite chair.

## Board and movement

`chessVisit.ts` blends Hollis's seat release into `chessReach.brace` while his chair is in position.
His ordinary sit ends with both hands on a book, which puts them across the back rank at the chess table.
Keep the same blend in reverse on rising and leave his reading desk alone. Bertram and Odo lift their
hands on the near side of the rim. Check the finger pads after wrist limits and torso rotation, including
the free hand during a reach. In the lab the three `chess*Board` states show the settled hands and the
dialogue starts show a piece in motion. Both test clearance from the outer frame.

`chessTable.ts` builds the tavern board from individually cut maple and walnut veneers, alternating the grain.
Both sizes use `boardWoods` for the tavern stain and candle response. The Homestead takes both palettes
from `HOME_BOARD`. The two sizes share the mitred rim, brass binding and engraved atlas. A square has
equal end and half-width, so skip the cross's returns and inside fans. Batch by material with casting
disabled. The candle stands by the a-file. The keeper skips this table.

`showPosition` takes pieces from a pool per side and kind. `drawSet` batches the resting set by material
(the 32 separate pieces once cost 44 of the tavern's draws). `pieceApart` separates a selection for outlining.
Keep the moving piece separate until it lands. `onPieceLanded` signals its sound.

Pass `glide` for a move from the displayed position. Use the returned duration for `sfx.chessSlide`.
`main.ts` calls `stepGlides` before the player update and the villager's screen update. Stepping in the
room updater left the visible piece one frame ahead of the grip. Let villagers think before reaching.
Once the fingers close, lift on the next step. Ease the ends of a hand carry to zero speed so a knight
clears the row without jumping at pickup or dropping onto the board. Keep captures and castling sequential.
Set out a new game or a rejoin at once. Use `'home'` for an animated reset.

A short click selects. Movement over five pixels or a 140 ms press starts a hold. Keep the selected
node out of the stationary batch and its original square in the rules until release. Feed the board
coordinates from the same ray as the landing ring to `guidePiece`. On cancellation, bring the node
back to its original position before releasing the grip. For a legal drop, `showPosition` keeps the
same node and grip. During a capture, park the attacker above the near corner while the spare hand
clears the victim. Let that hand withdraw before lowering the attacker.

`src/chess/taken.ts` derives captures from the position. They stand by the h-file (+x), White's beside ranks
1 to 4 and Black's beside 5 to 8, pawns inside, the most valuable first from each end. `placeLocal` numbers
them from 64. Match by place in `standsOn` and `pieceApart`. Keep mugs clear of `takenSpots`.
