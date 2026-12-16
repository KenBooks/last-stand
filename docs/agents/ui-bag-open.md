# The bag's opening frame: what it costs

The frame the inventory (the bag, I) opens or shuts in, on the village's square and in the training yard, against a
frame in which nothing happens. Read this before changing `openPanels` (`src/ui/menus.ts`), `showHud`
(`src/ui/hud.ts`), the lobby's sheet (`src/ui/lobbySheet.ts`) or what a stowed lobby's panels are
(`src/ui/lobbyStowed.ts`). The UI's rules are [`src/ui/AGENTS.md`](../../src/ui/AGENTS.md), the kit's
[`src/ui/kit/AGENTS.md`](../../src/ui/kit/AGENTS.md).

## The owner's goal

To show a panel costs no more than about 1 ms over a quiet frame (of #1171's bar: "our goal is not more than 1ms to
show this... I dont know how it can be more than that"). The bar's own share is there (`docs/agents/ui-bar.md`);
this note is the rest of the frame.

## The measure

From the hall, `npm run lab -- behind --pick` opens the bag on the first possible frame after Enter.
The hall's return must leave the correct wave available immediately and the first bag must show the
new class and worn items. The full `behind` also times the menu while stowed. The page writes its
options, gear, stats, stores and skills separately from the kit following its markup. In J7ZE-JYG5's
investigation a single refresh took 0.5 ms for the stores while the sheet took over 12 ms in one frame.
Skip closed tabs and filter options and keep placeholders by the base they show. The bag's pending
refresh ends when the bag opens, another render updates it or the game leaves the lobby.

`npm run lab -- bagopen` ([`tools/lab/commands/bagopen.md`](../../tools/lab/commands/bagopen.md)): each event's
frame by its parts over a quiet frame's, the page's styles and layout after the game's writes, the styles the frame
itself asks for and who paid, every element written, each attribute written again by itself with the page's styles
after it alone, and the counts (nodes followed, changes sent, pictures painted and their sizes). Time it on a lent
PC, exclusive, both commits in one job (`--ab=<commit>`): this PC's quiet frame moved from 4 to 12 ms with other
sessions on it, and the lent one's from 3.6 to 3.3 between two days.

## Where it stood, and stands (the lent 4080, exclusive, 1920x1080 at 1)

The whole event (its writes, the page's styles after them, its frame) over a quiet frame, in ms. The first two
columns were read on one day, the last two in one job on another (a quiet frame 3.3 to 3.4 ms on the square and 2.8
in the yard then):

| The bag | #1171 | #1217, that day | #1217, in the job | Now |
| --- | --- | --- | --- | --- |
| opened on the square | 9.9, 6.3 over | 7.7, 3.9 over | 7.2, 3.8 over | 5.2, 1.9 over |
| shut on the square | 9.5, 5.9 over | 8.2, 4.4 over | 7.1, 3.7 over | 5.1, 1.8 over |
| opened in the yard | 8.9, 5.7 over | 7.1, 3.8 over | 6.8, 4.0 over | 5.0, 2.2 over |
| shut in the yard | 11.0, 7.8 over | 8.7, 5.4 over | 8.6, 5.8 over | 5.4, 2.6 over |

And what is exact, the same on any machine, in the event's frame:

| | #1217 | Now |
| --- | --- | --- |
| The sheets' nodes followed | 92 | 18 |
| Changes sent to the engine | 96 to 101 | 11 to 16 |
| Pictures painted (the square's shut, the yard's shut) | 1, 10 | 0, 0 |
| The page's styles after the event's writes | 0.3 ms | 0.0 |
| The page's styles the frame asks for | 1.0 to 1.3 ms | 0.4 to 0.7 |

## What was cut

In #1217:

- **`inert` on the stowed panels**: the browser keeps it in every element's style, so set or taken off it styled the
  500 elements under them again. `lobbyStowed.ts` keeps them out of the focus and a screen reader's tree instead.
- **`body.touch:has(#menu:not(.hidden):not(.stowed))`** (the touch HUD's corner buttons under the open panels): the
  body's style was asked again at every change of `#menu`'s class, with the mouse too. It's a class of the HUD's
  now (`#hud.under-menu`), written in touch mode alone.
- **`#menu.stowed .panel * { pointer-events: none }`**: an inherited property on every element under the panels,
  dead under `.kit-mirror`'s own rule.
- **The split's cookie** (`kit/split.ts`): `document.cookie` read every frame the two stores were drawn, a quarter
  of a millisecond each; read once and kept.

Since (each timed alone on a reduced case first, a write or a rule at a time by `lab eval`, then built):

- **The lobby's sheet followed whole** (92 of its 118 nodes, some 100 changes sent, about 1.2 ms): `stowed` was a
  class in three selectors, so part of the key every element under `#menu` is matched by, and `hits: false` was
  handed down to every panel inside the stowed ones. It is a switch of the tree's own element now (`Rule.under`)
  and the panels are `shut` at the panel (`Rule.shut`): 18 nodes, 11 to 16 changes (`src/ui/kit/AGENTS.md`).
- **Seven `:has()` rules anchored on the body** (`body:has(#inspect:not(.hidden)) #befriend-ask`, the bug report's,
  the hall's crest, the turn notice's, the touch row's three, the dev panel's two): with them any element put in or
  taken out anywhere on the page, and any `.hidden` toggled, cost 0.6 ms of the page's styles, the bag's own
  writes among them. Each is a class set by code where its element shows (`ui/shownMark.ts`,
  `src/ui/styles/AGENTS.md`); both cost nothing now.
- **The minimap's title written every `showHud`**: the same words written again are a new text node, an element
  put in. Written only as it changes.
- **The page's rules that only styled a mirror's look** (`#menu.stowed`'s three and the panels' transition,
  `#hud.bag #hotbar .slot`'s four: opacity, transform, cursor, shadow): dead to the eye under `.kit-mirror`, each
  still a restyle as its class toggled (on the owner's PC `#menu`'s class 0.2 ms to nothing, `#hud`'s `bag` 0.3 to
  0.1).
- **The bottom bar and the minimap's column hidden by the page's `display`**: each styled its 63 (31) elements
  again as it went and came. They are put away for the kit alone (`putAway`, `kit/shownOnPage.ts`); the lab's
  readers of their parts ask as the kit asks.
- **The minimap's column letting its pictures go while the bag hid it**: the minimap and the tracker's lines, ten
  pictures of 160 thousand pixels, were painted and sent again in the frame the bag shut in the yard (read first as
  the bar's bars changing width: the measure says each picture's size now, and seven were the tracker's 220 px
  lines). The column and the tracker keep them (`paintedUnshown`): none painted.
- **Writes that change nothing drawn**: an attribute written to the value it had, and `aria-hidden` on the stowed
  panels, no longer follow anything (`kit/sheetDirty.ts`).

Tried and left as they were, no gain: the HUD's `> :not(#minimap-wrap)` rules narrowed (by `:where([id])`, by tags,
by a class), and `hits: false` dropped from the stowed sheet rule alone (96 changes sent became 16, the time the
same: the follow of the 92 nodes was the cost, not the sends).

## What is still over 1 ms, and why

The event is 1.8 to 2.6 ms over a quiet frame on the lent 4080, all of it inside the frame:

- **The sheets' part of the frame, +1.0 to 1.3 ms**, of which the page's styles the frame asks for are 0.4 to 0.7,
  paid by the first to ask (`shownOnPage`): `#hud`'s class (`bag` 0.1 ms; `bag` and `practice` together in the
  yard 0.2 to 0.3) and in the yard the tracker's `hidden` (0.2). The rest, some 0.6 ms, isn't broken down yet: the
  18 nodes' follow is in it, and the kept answers of `shownOnPage` under `#hud` and `#menu`, each asked again as
  those classes change.
- **The engine's layout and draw of the changed panels, +0.4 to 0.8 ms.**
- **The panels' texts looked through again, +0.2 to 0.3 ms**, nothing painted: a panel shown or hidden has every
  panel's texts walked (`Panel.refreshTree`).

To go under 1 ms: the tracker put away as the column is (`putAway`: its readers are `trainingPanel.ts`,
`questPanel.ts` and the tutorial's place), the HUD's `practice` and `bag` kept off the page's classes (each a
switch of a sheet, the page's rules that read them moved to the kit), and the sheets' remaining 0.6 ms profiled on
the event's frame alone (`--profile=eventFrame` sums the quiet frames in). None of that is done.

## The holds

`bagopen` fails when the page's styles after the writes pass 0.6 of a yardstick read on the same page at the same
moment (the lobby's panels made `inert` and back: what the old code paid), so the hold is the same on any machine:
plain runs read about 0.3 of it before, none now. The counts are held near what they are (`MOST` in
`tools/lab/page/bagOpen.ts`: 30 nodes followed, 30 changes sent, 20 elements written, 2 pictures painted).
`--canary` puts three old ways back, each of which its hold must catch (`tools/lab/page/bagOpenCanary.ts`): the
panels made `inert` (the styles, at all four events), a class of the page's own written on `#menu` (the whole
tree followed, 74 nodes, at all four) and the column's pictures let go (10 painted at the yard's shut).
