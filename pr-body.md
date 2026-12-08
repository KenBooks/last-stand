<!-- claude-projects-attribution: {"github_login":"KenBooks"} -->
_Requested by **Kenneth** · [project thread](https://claude.ai/code/project/chan_012JnHCogHyfE3MjpiASfmR2?thread=cmsg_012JnHCogHyfE3MjpiASfmR26md7VxtL9AWSWcqPdRqA8A)_

Hollis's Circlet on a display spot, and seeing a spot from the curios lectern. From Kenneth's play: "fix curio for artifact, sometimes bugs out and messes up the model. Also remove the blue orb/circle around it", and "have that camera thing also available at the pedestal... hover over a spot, and then view".

## What changes

- **The circlet's model no longer breaks.** Its geometries are made once (`kit` in `world/trophies/circlet.ts`) and shared by the circlet on its spot, its cabinet's and Hollis's, but weren't marked shared: the curios menu's picture of it (`ui/guide/portraits.ts`) disposed the cushion, band and stone as it was done with, and the engine dropped them from under every circlet. Opening the menu once broke it every time (the cushion gone, the stone a flat green slab). They're marked `userData.shared` now, which `disposeGeometries` keeps.
- **No teal disc under it.** `glowUnder` in `world/homeDecor.ts` is gone; its colour stays on its card and the spot panel's border. `lab decor`'s circlet check now fails on a glow (`page/decorCirclet.ts`).
- **View in room at the curios lectern.** The curios menu has View in room (and V over a marker, said on its card with the mouse): the spot last pointed at, tapped or the chosen curio's, its marker ringed (`.viewing`), opens in the spot's own panel with the camera flown there (`viewSpot` in `screens/curioSpot`); its Leave reads Back and returns to the menu, the lectern kept in use meanwhile (`viewedFromMenu`).
- **No Swap when nothing could swap.** With none chosen, the spot panel's main button said Swap even where the curio on the spot is the slot's only one; it says Place here then, the line under the cards saying it's the only curio. With others owned it still says Swap.

Notes are in `docs/agents/curios.md` and `src/ui/AGENTS.md`.

## Pictures

Taken with `lab live` on the desktop: before is `ca7728ca`, after is this branch.

| View | Before | After |
| --- | --- | --- |
| On the door bookcase's shelf 3 | ![Before: shelf](./before-A-shelf.png) | ![After: shelf](./after-A-shelf.png) |
| On the mantel | ![Before: mantel](./before-A-mantel.png) | ![After: mantel](./after-A-mantel.png) |
| The curios menu opened once | ![Before: menu](./before-B-menu.png) | ![After: menu](./after-B-menu.png) |
| The mantel after the menu | ![Before: mantel after the menu](./before-B-mantel.png) | ![After: mantel after the menu](./after-B-mantel.png) |
| The shelf after the menu | ![Before: shelf after the menu](./before-B-shelf.png) | ![After: shelf after the menu](./after-B-shelf.png) |
| The spot panel, the circlet the only curio | ![Before: Swap](./before-D-only-curio.png) | ![After: Place here](./after-D-only-curio.png) |

View in room, after only:

| A marker pointed at | View in room | Back to the menu |
| --- | --- | --- |
| ![Marker pointed at](./after-C1-menu-pointed.png) | ![The spot's view](./after-C2-spot-view.png) | ![Back](./after-C3-menu-after-back.png) |

With a second curio owned the panel says Swap again: ![Two curios](./after-D-two-curios.png)

## Checked

- `npm run typecheck`, `npm run build`, `npm run check:pages`, `npm run check:sorted`.
- The pictures above.
- Not run: the full `lab decor`. Its circlet check now expects no glow.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0118QqxKvgdjvm681eP9P7Ze
