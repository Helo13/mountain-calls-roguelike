# When the Mountain Calls — The ASCII Roguelike

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/Helo13/mountain-calls-roguelike/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/Helo13/mountain-calls-roguelike/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An original desktop-browser ASCII roguelike: climb a seeded mountain pass of
**9 connected regions** (1,850 m → 4,884 m), finish the seed's one quest, then
walk back down through a pass the storm has changed. Death is permadeath and
the run reports its outcome.

## The game in numbers

- **9 regions**: Pinefoot Trail, Cairn Meadow, Shale Steps, Mirror Icefield,
  The Hollow Cave, Windknife Ridge, Thin-Air Terraces, Shrine of Echoes,
  Summit Crown — altitude, temperature, oxygen and weather on screen.
- **3 quests, exactly one per seed**: recover the Star Relic, break the
  3 curse stones, or drive out the Summit Beast. A cairn in Region 2 holds a
  **true clue** naming the objective and the gear that answers it.
- **8 gear gates**: crampons stop ice slides, a storm lantern opens the dark
  cave, rope climbs cliffs, a warm cloak beats blizzard cold, an oxygen mask
  restores stamina in thin air, an ice axe hits harder, a sun charm stops
  wraith drain, summit boots ease snow and scree. Gear is always found before
  the danger it answers.
- **12 beast kinds with telegraphed intents**: wolves lunge, goats charge down
  a painted line, sprites spit, yetis slam the tiles around them, wraiths
  drain stamina. Every ordinary encounter is a readable choice — step off the
  red tiles, brace, shove the beast into a hazard, throw a stone, or dash.
- **5 stamina abilities** (Shove, Brace, Throw Stone, Dash, Flask), rations,
  campfires, level-up boons, loot, FOV with explored-memory, mouse pathing.
- **The changed return**: finishing the quest breaks the storm — avalanche
  rubble blocks the old paths, storm hounds hunt every region, blizzard sets
  in, and victory is reaching the Pinefoot shrine alive.

## Play

Serve `game/` with any static server (offline, no network requests), or:

```sh
node serve.ts   # http://localhost:8080  (?seed=123456 picks a pass)
```

Keys: `hjkl` / arrows / `yubn` diagonals, bump to attack, `1`–`5` abilities,
`6` ration, `.` wait, `?` help, `R` retry seed. Click a tile to path toward it.

## Source layout

- `game/src/config.js` — regions, gear, beasts, quests, abilities
- `game/src/world.js` — seeded generation of the nine regions + changed return
- `game/src/engine.js` — turn engine, intents, combat, gear gates, permadeath
- `game/src/render.js` — ASCII canvas: map, panels, minimap, log, outcomes
- `game/src/input.js` — keyboard turns and mouse pathing
- `game/src/shots.js` — deterministic screenshot scenes from real game states
- `main.ts` — hand-in: copies `game/` + `screenshots/`, writes `dossier.json`

Art: original ASCII glyphs and colour, drawn in code for this game — no asset
pack, no library. MIT licensed.
