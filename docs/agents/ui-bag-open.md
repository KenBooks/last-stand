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

`npm run lab -- bagopen` ([`tools/lab/commands/bagopen.md`](../../tools/lab/commands/bagopen.md)): each event's
frame by its parts over a quiet frame's, the page's styles and layout after the game's writes, the styles the frame
itself asks for and who paid, every element written, and the counts (nodes followed, changes sent, pictures
painted). Time it on a lent PC, exclusive: this PC's quiet frame moved from 4 to 12 ms with other sessions on it.

## Where it stood, and stands (the lent 4080, exclusive, 1920x1080 at 1)

The whole event (its writes, the page's styles after them, its frame) over a quiet frame, in ms:

| The bag | Before (#1171) | After | The page's styles after the writes |
| --- | --- | --- | --- |
| opened on the square | 9.9, 6.3 over | 7.7, 3.9 over | 1.8 to 0.3 |
| shut on the square | 9.5, 5.9 over | 8.2, 4.4 over | 1.9 to 0.4 |
| opened in the yard | 8.9, 5.7 over | 7.1, 3.8 over | 1.9 to 0.3 |
| shut in the yard | 11.0, 7.8 over | 8.7, 5.4 over | 1.9 to 0.3 |

A quiet frame is 3.6 to 3.8 ms on the square and 3.2 to 3.3 in the yard there; the open bag itself costs a frame
nothing it can read (-0.1 to -0.3 ms).

## What was cut

- **`inert` on the stowed panels**: the browser keeps it in every element's style, so set or taken off it styled the
  500 elements under them again. `lobbyStowed.ts` keeps them out of the focus and a screen reader's tree instead.
- **`body.touch:has(#menu:not(.hidden):not(.stowed))`** (the touch HUD's corner buttons under the open panels): the
  body's style was asked again at every change of `#menu`'s class, with the mouse too. It's a class of the HUD's
  now (`#hud.under-menu`), written in touch mode alone.
- **`#menu.stowed .panel * { pointer-events: none }`**: an inherited property on every element under the panels,
  dead under `.kit-mirror`'s own rule.
- **The split's cookie** (`kit/split.ts`): `document.cookie` read every frame the two stores were drawn, a quarter
  of a millisecond each; read once and kept.

Tried and left as they were, no gain: the HUD's `> :not(#minimap-wrap)` rules narrowed (by `:where([id])`, by tags,
by a class), and `hits: false` dropped from the stowed sheet rule (96 changes sent became 16, the time the same).

## What is still over 1 ms, and why

After the cuts the event is 3.8 to 5.4 ms over a quiet frame, all but 0.5 of it inside the frame:

- **The page's styles the frame asks for, 1.0 to 1.3 ms**, one recalculation, paid by the first to ask
  (`shownOnPage`): inside the frame's update the HUD's class changes (`showHud`: `lobby`, `practice`, `bag`),
  `#minimap-wrap` is hidden or shown (31 elements laid out) and the hotbar's slots' `draggable` is written. The
  page's mirrors are styled and laid out though out of sight (#973's design: the kit follows the page), and no one
  rule of the HUD's dominates (each dropped alone took 0.1 to 0.25 ms off, within noise).
- **The lobby's sheet followed nearly whole, about 1.2 ms more of the sheets' +2.3 to +2.5**: `stowed` is written on
  the tree's own root (`#menu`) and is in every node's ancestor key, so 92 of its 118 nodes are matched again
  (`kit/sheetDirty.ts`), and 96 to 101 changes go to the engine.
- **The engine's layout and draw of the changed panels, +0.7 to +1.2 ms.**
- **On the yard's shut, the bar's bars change width**: its 10 pictures are painted and sent again (+0.6 and +0.9 ms,
  160 thousand pixels).

To reach 1 ms the bag's panels would have to be shown by the engine alone (a switch on the lobby's tree, as the
bar is made ahead and shown: `docs/agents/ui-bar.md`), the page's mirror written after the frame or not at all,
and the HUD's state for the bag kept off the page's classes. None of that is done.

## The holds

`bagopen` fails when the page's styles after the writes pass 0.6 of a yardstick read on the same page at the same
moment (the lobby's panels made `inert` and back: what the old code paid), so the hold is the same on any machine:
plain runs read about 0.3 of it. `--canary` makes the panels `inert` as the bag opens and shuts, as `openPanels`
did, and must be caught at all four events. The counts have loose ceilings (`MOST` in
`tools/lab/page/bagOpen.ts`).
