# Homestead visits

## Notes by module

- `coopScenes.ts` in `src/ui/` keeps the sky and engraving fixed while the mouse moves the cached foreground layers. The light follows the cottage or tents in a private atlas tile per visible scene. Keep the changing frame keys out of the shared pool. `npm run lab -- dialogart` checks the artwork under the pointer, at rest and with reduced motion enabled. Add `--film` for four seconds of each scene at 30 fps.
- `homestead.ts` keeps the open door's key assignments stable. The empty id at position 1 is always the player's own home. Disable a withdrawn invitation in place until the chooser closes. Guests on the player's party card opens the other view, where toggling access updates the same button so it keeps its focus.
- `homesteadSheet.ts` draws both lists with the party roster's portraits and the pause menu's binding (`../../coopArt.ts`). The cottage above them shares its skyline with the camp at Play together (`../../coopScenes.ts`). Art yields to the number keys on short screens. Check both views with `npm run lab -- ui --states homestead,homeGuests,coopRoom,coopRoomTouch --canary`. The paired and four-player door checks are `npm run lab -- training --visits` and the same with `--party 4`.
