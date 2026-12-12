# `lab hostleaves`

The room's host leaving (`src/net/hostHandover.ts`; `node/hostLeaves.mjs`, `page/hostLeaves.ts`, the helpers it
shares with `fightservice` in `node/roomGames.mjs`). The command starts, in its own process, a co-op relay with a
fight token and the fight service on the server's build, as `fightservice` does. The command's page opens a room for
four and two partners' pages join it by its code, one after the other, Play together driven by their own clicks.
Each step ends with every game out of its room and back in the village.

- **village**: the host leaves the room in the village. The guest in it longest must be its host (`hosting`, the
  room's role `host`), the other guest must follow it (its host the new one's name tag), the two must still know each
  other, and each must show one host's badge (`hostsRoom`: a handed-on host keeps its own slot, so the badge is no
  longer slot 0's). The old host joins again by the code: a guest of the new host's, given the slot it freed (0), and
  no two heroes in the room wear one colour.
- **run**: a run started, its fight the host's game's, and the host leaves mid-wave. 6 s on, neither run has ended:
  the new host's game is the fight's host, every foe its own, and the other guest's copies are the new host's foes.
- **a run on the server**: the same with Dedicated server ticked. The fight stays the server's on both games (the
  fight's guests, every foe a copy) and the room is the new host's.

`--canary` breaks the room up as its host leaves (`handoverFaults.breakUp`, as before the room was handed on): every
guest is back alone and each run ends banked, which every step must catch. About two minutes after the boot. The
relay's side (the heir named with the host's leave, its card dropped till the new host sends its own) is
`npm run relay:test` (`server/relay/test/rooms.test.mjs`).
