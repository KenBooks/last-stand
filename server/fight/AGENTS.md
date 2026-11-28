# `server/fight`

The dedicated server's fight: the game's fight built for Node (`vite.config.ts`: `src/headless/fight.ts`, its drawing
side swapped out, `src/headless/AGENTS.md`), into `dist/` (ignored by git). `npm run lab -- fight` builds it and runs
rooms of it in worker threads, timed and judged (`tools/lab/commands/fight.md`). The process that joins co-op rooms as
their host, and its deploy by Dokci, are to come. The rules across the game are the [root AGENTS.md](../../AGENTS.md),
the servers' [`server/AGENTS.md`](../AGENTS.md).

- `vite.config.ts`: the server's build alone. Its plugin resolves every import of `src/<path>` to
  `src/headless/swap/<path>` where one stands; the game's own aliases it needs (ez-tree from its source) and defines
  (`__BUILD__`, `__DEV_TOOLS__` off) are set here, not taken from the game's config, whose plugins are the page's.
  It bundles three too (`ssr.noExternal`) and minifies, with a source map for the server's stacks: every room loads
  the code again in its worker, and three left outside loaded its whole builds (WebGPU and TSL among them) as source
  a room kept, 13.5 MB of a room's buffers against 3.7 then. `FIGHT_READABLE=1` builds it unminified, its names kept
  (`lab fight --weigh` names what a room holds by them). What's in it is weighed by `lab fight` itself
  (`tools/lab/node/fightCode.mjs`, by source off the maps): 1.0 MB, three's core 0.24 of it, failing past 1.25 or with
  three's WebGPU build or its node language in it (2.5 MB with them and the heroes' models, which the server never
  builds: `src/headless/swap/entities/models/index.ts`, `src/headless/nodeStandIn.ts`).
- `vite.contexts.config.ts`: the same build as one script with no imports (`dist/contexts/fight.cjs`, the boss chunks
  inlined), for rooms run as V8 contexts of one worker (`lab fight --pack`). Built after `vite.config.ts`, whose build
  empties `dist/`. Packed four to a worker, rooms held 37 MB of the process each against 43 a worker each (24 against
  33 since the code was cut, the worker a larger share of a room), and a worker's tick is every room's in it: one room's long step (a boss's model built) holds up all of them
  (`tools/lab/commands/fight.md`). A worker a room stays the plan; packs at most a few rooms if memory runs short.
- **The plan for refusing rooms** (step 2, from the owner: "decline new rooms if its under heavy load already... to
  ensure good experience for existing players"): by measured headroom, never a fixed count. The rooms' summed tick
  time against the cores' (refused over 70%, open again under 60%), every worker's 90th-percentile tick under half
  the 50 ms tick, free memory over two rooms' (some 45 MB each, 30 more past a boss), the builds in flight capped. A
  room refused is hosted by its player's own game, as today, saying why; `lab fight` is to open rooms until refused,
  the rooms up holding their ticks through it.
