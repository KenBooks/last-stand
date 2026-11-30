# `npm run lab -- quest`

Hollis's lost-parchment hunt (issue #929), as a player plays it: gated past wave 10,
a marked quest option, the briefing's title, objective and reward, every page taken
by E where it lies, the side panel counting to 10 of 10, progress kept in storage,
a different word once done, the circlet on the records' shelf and +2% pace.

The hunt's own modules are new to the branch, so the measure takes them by a dynamic
import: on main's side of an `--ab` they are missing and it reports "not in this tree".

- gated: with no wave anywhere, Hollis offers no Quest option (pictured).
- past wave 10 (bestReached seeded to the crypt's 10): the option
  "A loose page is missing? (Quest)" is offered with its `quest` mark; the briefing
  names Hollis's Lost Parchments, all 10 pages, Hollis's Circlet and +2% movement
  speed; taken up, the `#quest` card counts "0 of 10 parchments".
- each page: stood by at its stand and taken by E, seven outdoors and one each in
  the library, the records and the tavern, pictured where it lies; the count ticks
  on, and storage keeps every page.
- done: the circlet stands visible on its shelf in the house of records; Hollis
  answers otherwise and names it; the hero's pace is x1.02.
- `--canary` unmarks the quest option and hides the tracker, each found.
