# The village's map: its sheet, its fold, and the hero's hold on it

The M map of the village (`src/ui/villageMap.ts`): what it's painted with, how it unfolds as a real sheet, and how
the hero holds it through his eyes. Read this before changing `villageMapArt.ts`, `villageMapPaper.ts`,
`villageMapFold.ts`, `villageMapLeaves.ts`, `entities/heldMap.ts` or `entities/models/sheetHold.ts`. The names laid
on it, the walk with it open and its flat sheet drawn by the kit are `src/ui/AGENTS.md`'s.

## The sheet

- **Painted as the minimap is** (`villageMapArt.ts`): the village's ground, roads, roofs and trees drawn close up
  with the minimap's own painters, a border, a compass rose in the upper left corner and a scale at the lower edge's
  middle. The rose and the scale stood in the lower corners first, under the thumbs once the hero held it: they
  moved, the thumbs didn't (a thumb brought nearer the corner hung half off the edge on a slim hand).
- **Creased where it's folded** (`villageMapPaper.ts`): four leaves across and once in half, the creases worn and a
  little lighter one side than the other, the parchment's edge torn.
- **Cut into eight panels' pictures** (`drawSheet` in `villageMap.ts`), drawn once a size, handed to the real sheet
  as it's taken out and let go of as it's put away (`takePictures`, `dropPictures`): on the GPU only while it
  shows. At 1920 by 1080 the eight are about 5 MB there together (the sheet's own pixels, four bytes each: some
  1240 by 1000), about as much on a phone held sideways (its screen's pixels are no more), and about 20 MB on a 4K
  screen. Held in his hands it costs no time a frame that a lab step shows (6.2 ms open, 6.1 to 6.3 shut).

## The fold (`villageMapFold.ts`, pure; `tools/lab/test/villageMapFold.test.mjs`)

- **Before the eyes** (from above, over the shoulder): a packet a leaf wide and half the sheet tall comes up leant
  back, the half behind it swings up, its leaves are drawn out one after another, each from edge on to flat, and it
  settles into the flat sheet's place, where the kit's takes over (`settled`). From play, of the first version, a
  flat picture wiped open: "map unfolds flat... so it doesn't give a 3D feeling".
- **In his hands** (through his eyes, `heldAt`): his hands go down for it; it comes up between them a closed
  concertina, every leaf turned `CLOSED` rad one way and the other (1.0: half of each leaf's face to the eye and
  his hands behind the end leaves; at 1.3 the hands stood edge on beside the packet, "a booklet clapped between two
  flat hands", a fighter's "swollen slabs"), the half folded flat against its back (a half
  turn); they draw it apart, every fold opening at once; then the half behind is thrown up over its top with a
  toss of the hands (`HANDS.toss`: the sheet dips `HELD.dip` and leans back `TOSS_LEAN`, and comes back, as
  the half goes up; a review of it with still hands: "the upper half flips up with no hand doing anything"). A
  concertina is the one fold both ends of which a hand can hold from first to last: its two free ends part as it
  opens, so nothing swings out unheld.
- The sheet folded in half first and then across is one thick sheet while it's drawn apart: each leaf's upper panel
  lies flat behind its lower one (`HELD.behind` behind it, so the two never share a plane), and the half can only be
  thrown up once the leaves lie flat (the test holds it: the flap leaves a half turn only with every leaf within
  0.05 rad of flat).
- **A panel's bare back ends inside its face's torn margin** (`BACK_IN` in `villageMapLeaves.ts`): a plain
  rectangle the face's size, the half folded behind showed round the torn edge of the leaf before it, the outline
  cut clean till the half was thrown up and torn after (a review's "the paper becomes a different object").
- Closed, it's held nearer the eyes and lower than the open sheet (`HELD` in `villageMapLeaves.ts`): a packet held
  close, the sheet at arm's length. Where the open sheet lies, between his hands and before his chest, a fighter's
  arms fell short of it. Nearer by 0.1 m the fighter's heavy hands filled the screen ("swollen mitts"): 0.06.
- **Open in his hands it keeps a little of its folds' shade** (`SHADE.rest`, `SHADE.lower`): every other leaf a
  little darker, the lower half a little more, the sheet itself flat so the names drawn over the screen stay on
  their places (a leaf left turned 0.07 rad moved its far crease's names some 9 px). Without it: "flat as a board".
- **On a screen too narrow for two hands it's not taken in hand** (`mapHoldable`, `HELD_LEAST` in `heldMap.ts`;
  `mapFitsHands`): on a phone held upright the sheet is under 0.3 m across at arm's length, his hands stood before
  it and his arms at full stretch. There it opens before his eyes, as in the other views.

## The hold (`entities/heldMap.ts`, `entities/models/sheetHold.ts`)

- **His own arms and hands**: both arms solved to the sheet (`solveArm`, `armIK.ts`), each hand on its own end's
  lower corner, turned with its leaf (`Hold.turn`): palm to the leaf's back, fingers up it (`layFlat`), the edge in
  the web of the hand, the thumb round it and flat on the paper's face (`holdSheet`), the heel of the hand below
  the edge. Folded, the palms are turned in towards each other with the concertina between them; open, they face the eyes.
- **The sheet lies `GRIP.over` of his stoutest finger's half-thickness before the palm** (1.8): at 1.15 a
  ranger's glove and a fighter's wrist wrappings stood through the paper along its lower edge. The fingers are out
  of sight behind the paper, so only the thumb's reach pays for the gap.
- **Its lower edge lies `GRIP.end` up the hand from the wrist** (0.074 of the hand's size), in the web above the
  thumb's root, and each hand `HOLD.in` in from its end: lower in the hand (0.047, 0.062), the paper's corner cut
  through the heel of the hand and a glove's cuff, shards of them before the paper beside each thumb.
- **The thumbs lean in, and the right hand differs a little from the left** (`HOLD.splay`, `UNEVEN`): upright and
  alike they read "stiff, vertical, mirror-identical".
- **The mage's hands are lit alike while they hold it**: his staff hand's rim is dark while he's armed
  (`models/mage.ts`), and with the staff put away for the map it glows as his free one does; the staff's light is
  off while it's away (`handsEmptied`, `player.ts`). The engine's kit look never sent a rim that changed after
  its material's first draw (`looks/kit.ts` `moved` didn't watch it): his staff hand stayed dark beside a green
  one, and through his eyes his free hand's rim never breathed.
- **What failed before, each an adversarial review's or the owner's words:**
  - `pinch` (a book's hold) on a sheet a millimetre thick: the thumb's knuckle bowed 6 cm off the paper ("does this
    look like normal hands to you? lol", "or more like a horror movie ?");
  - a packet brought up in the left hand alone, its leaves swinging out one by one: "a sheet unfolding itself with
    hands attached", nothing holding the free ends;
  - the right hand coming up to the end of what had landed: its fingers stood before a leaf still landing (a leaf
    turned 9 degrees lies deeper at its far end than a hand's fingers behind the sheet's final plane), a hand turned
    with the leaf crossed the hinge to stand before the leaf already flat, and a fighter's arm (0.63 m) fell short
    of the second leaf's end, his hand before the paper;
  - open hands laid up the packet's back: "nobody holds a folded packet that way" (from the owner: "hands look
    terrible, why are we making up new hands? we already have hands IK etc").
- **The half thrown up passes through his fingers behind the sheet**, out of sight: his fingers hold both layers
  while it's drawn apart, and nothing lets the back one go. Seen from his eyes nothing shows of it; a view from
  behind would.

## Its checks

- `npm run lab -- ui --states villageMap,villageMapUnfold,villageMapHeld` (`tools/lab/commands/ui.md`): the flat
  sheet and its names, the unfolding from above read off the real sheet's corners, and the hands on the sheet
  through his eyes (`villageMapHeld`, a hero a run: `--class warrior`, `mage`, `ranger`; on a screen too
  narrow for his hands it holds that none came to the sheet, its canary not judged).
- `npm run lab:test` holds the fold itself.
- A change to the hold is looked at through his eyes on every hero, and handed to a fresh adversarial reviewer as
  stills before it's called done: the measures passed versions the eye failed.
