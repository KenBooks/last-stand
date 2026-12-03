# `lab drag`

The crowd's hold on a hero and the foes' room, from the owner's balance ask: "currently warrior just presses 1 (spin)
and moves around, nothing can hit him... making it difficult to move through a crowd (slower)... and more slower if
there is more foes in the way and if they are bigger". Its measure is `page/crowdDrag.ts`; the hero starts at
(-14, 12) facing +x, his bar full, `d` held to walk him on.

| Scenario | What it does | Fails when |
| --- | --- | --- |
| `open` | walk and spin 2.5 s on open ground: what the crowd's are read against | dragged with no foe about |
| `walk`, `spin` | the same through a block of 24 husks (wave 20, 1.15 m apart, 2.6 m ahead): metres, the least drag, the blows taken | the crowd leaves him more than 0.85 of the open's way |
| `bulk` | one husk, then one brute, just ahead: the share of his speed each leaves | a husk slows him none, or a brute no more than a husk |
| `energy` | Steel Tempest held from a bar of 3000 | it spins past 15.2 s (`SkillDef.lasts` 15) |
| `knock` | the spin on a husk and on a brute: how fast each is knocked back | a brute is knocked at all (`knocksUpTo`) |
| `follow` | a thornling's swing at a hero walking off at 4 m/s | it never lands (`STRIKE_MOVING`) |
| `blob` | 30 husks, then 14 and a colossus, closing on him 6 s: the worst overlap of two bodies, as a share of their room | a pair overlaps past 0.08 of it (`FOE_SPACE`) |
| `around` | a voidling behind a brute in his way | it reaches him later than 2.5 s (`roundFoes`) |
| `bodies` | each foe's room (`EnemyDef.radius`) against its silhouette from above, as one circle of its area (its triangles from 10 to 95% of its height rasterized on a 2 cm grid, `silhouette.ts`) | a foe's room is under 0.85 or over 1.2 of its body |
| `stray` | a Rift Witch's bolt at him through a husk in its way, and a brute's slam on a husk, with foes' fire whole, then off (the room's share, `combat/foeFire.ts`); and a frail husk the bolt kills, its body followed 90 frames (from play: "when enemy shooter hit a mob (friendly), they disappeared": solo it falls and lies, thrown 6 m by the fling's most); and the slammers' kinds (`strayKinds.ts`): a brute's slam and its lava's splash on a brute beside a husk, a Hulk's slam on a Hulk beside a husk, a Hulk's vine over a husk | a slam or the lava hurting the slammer's kind, or leaving the husk unhurt, or the vine hurting the husk; whole: the bolt passes the husk unhurt or reaches him, or the slam leaves it unhurt, or the killed husk leaves no body, isn't shown every frame or is thrown past 8 m; off: a husk hurt at all, or the bolt never reaching him |
| `cost` | 60 foes: their update a frame (`Enemy.prototype.update`) and the pushing apart (`separateEnemies`), by the browser's clock | the pushing apart takes past 0.5 ms (the update is read against main with `--ab`) |

`--scenarios wasm` also checks 24 real fight ticks in Bulwark with 64 husks, and reports how many
actually moved. Its canary runs the same tick with the Bulwark path disabled.

`--canary` plants a fault in each of five: the drag off (`CROWD_DRAG.per` 0, walk and spin), two husks placed on
each other (blob), a husk's room twice its body (bodies) and foes' fire left whole where the room says off, and the killed husk's body taken away as it dies and the brute's and the Hulk's sparing of their kind taken (stray). Each line says it was caught, or fails.

It reads the game's tuning through optional casts, so `--ab` runs on main, where every crowd leaves him his whole way
and the bodies' rooms read 1.1 to 1.9 of them.

Two measures of a body were thrown out on the way: the 90th percentile of its points' reach (it read arms and caps)
and the median of its sectors' (it read the trunk alone).
