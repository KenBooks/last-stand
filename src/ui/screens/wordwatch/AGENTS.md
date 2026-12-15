# Wordwatch

The Ember & Oak map table is the one beside the hearth. Chess uses the small table.

## Notes by module

- `board.ts` keeps 25 procedural prints at 256 × 152, about 3.7 MiB RGBA before mipmaps. The camera and the kit's invisible hit grid share the framing in `grid()`. Only public or locally authorized faces reach the prints. A single copy of the hero's right hand reaches on a reveal. Hover is local.
- `rules.ts` projects a fresh view per seat. The host always gives clues. Never broadcast a deal, a seed, or a keeper view. Solo practice is local. The Wisp's pairs stay off the wire.
- `table.ts` fixes seats when dealt. Discard a live board on departure so a keeper can never become a reader of that same deal. Test with `npm run lab -- coop --scenarios wordwatch --party 4 --pictures`. The local test link uses BroadcastChannel with recipient filtering, the live relay targets the named recipient.
- `wordwatch.ts` registers the village use, dialog and kit sheet. The UI state is `wordwatch`. Run `npm run lab -- wordwatch --film --screen 1280x720@1` for the practice clip.
