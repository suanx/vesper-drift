# Vesper Drift — Chart the Hollow Reach

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/suanx/vesper-drift/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/suanx/vesper-drift/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

A complete, original space exploration game that plays offline in a desktop
browser from its own static files. You pilot the survey ship *Vesper* across
a nine-world chart: scan unknown signals, plot routes against your fuel,
dock to chart worlds and mine ore, and bring the contract home.

**The contract:** chart 5 worlds, bank 55 survey data, and dock back at the
Home Beacon. Far worlds pay far more data and ore — Umbra Shelf at the edge
of the chart is the richest survey of all — but every burn is a decision:
the dashed ring around your ship is your fuel range, and the route line
quotes the fuel there *and* the fuel home before you commit.

## How to play

- **WASD / arrow keys** — thrust. She drifts; stopping costs fuel too.
- **Shift** — boost (fast, thirsty). **X** — brake.
- **Hold the mouse** — thrust toward the pointer. **Click a world** — plot
  a route and see its distance and fuel quote.
- **Space / SCAN** — scan pulse (4 fuel, 330 range) reveals what nearby
  worlds are worth before you burn toward them.
- **E / DOCK** — dock when in range: chart the world, mine ore, and trigger
  what makes it special — scoop fuel at the gas giant and the ice cliffs,
  patch the hull in Kess-Ochu's biomass, salvage Wren's Grave, trade at
  Lowlight Station (station prices), or sell ore and refuel at home.
- **P** pause, **R** restart.

Watch the shard belts (the shortcut scrapes your hull), gravity wells that
bend your course — Hollow Meridian's most of all — and the distress beacon
that lights far away once you have charted two worlds: rescue pays well,
if the fuel maths still closes. Run the tank dry or breach the hull and
the Reach keeps another chart.

## Run it

Serve `game/` with any static server, or from this repository:

```sh
node serve.ts        # then open http://localhost:8080/
```

No build step, no network requests, no external assets — art and sound are
generated in code. Hand-in: `MAKEFUN_OUTPUT_DIR=out node main.ts` copies
`game/` and `screenshots/` to `out/` and writes `out/dossier.json`.

## Layout

- `game/src/world.js` — the nine worlds, hazards, starfield
- `game/src/ship.js` — thrust, drift, gravity, belt damage
- `game/src/survey.js` — scan, dock, chart, trade, win/lose
- `game/src/render.js` — chart, planets, ship, resource panel, log
- `game/src/input.js`, `game/src/audio.js`, `game/src/log.js`,
  `game/src/config.js` — controls, generated sound, journal, tuning
- `main.ts` — the make.fun hand-in program; `vendor/makefun-game.ts` is
  the kit library, copied unchanged

MIT licensed. Built for the make.fun "best space exploration game" bounty.

---

<sub>Entered on [make.fun](https://make.fun/?ref=0g1hb653&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
