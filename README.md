[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/NathaniaQuentin/starfall-cartographer/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/NathaniaQuentin/starfall-cartographer/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

# Starfall Cartographer — chart 7 systems, 21 worlds, 6 resources, 12 techs, 5 upgrades, 3 pirate clans

An original 2D space-exploration game. Pilot the survey ship **Kestrel** across the unmapped Verge — a 4200×2800 star map of **7 star systems** linked by jump lanes, holding **21 worlds and sites** (planets, moons, stations, derelicts, anomalies, asteroid fields) — and find the lost colony **Meridian**.

## How to play

| Key | Action |
| --- | --- |
| W A S D / arrows | Thrust (drift physics — you keep sliding) |
| Mouse click | Set a nav course; the ship flies there itself |
| S (hold) | Scan a nearby site to chart it |
| H | Harvest a surveyed site |
| E | Dock / undock at a station |
| F / C / T / 1–5 | At a station: buy fuel, sell cargo, research, buy upgrades |
| J | Jump through a nearby jump gate to the next system |
| X | Fire a pulse at the nearest pirate |
| P / Esc | Pause · Space / click: start, restart |

## What is inside

- **Fuel is every decision.** Thrust burns fuel, jumps cost 12, harvests cost 1. Run dry with no credits and the Kestrel is stranded.
- **6 survey resources** — Helium-3, Titanium, Xenocrystals, Biomass, Relics, Data — harvested at sites, sold at stations for credits.
- **12 research technologies** (Deep Scan, Ion Thrusters, Flare Shielding, Cartographer's Eye…) bought with Data and credits.
- **5 ship upgrades, 3 levels each** — Engine, Fuel Tanks, Scanner, Shields, Cargo.
- **Hazards:** drifting asteroid fields in Ember Drift and Rust Canticle, solar flares that warn then erupt in a random system, and **3 pirate clans** — Red Wake, Hollow Teeth, Pale Court — that chase and shoot.
- **Discoveries change the next move:** derelicts hold 3 map fragments that reveal Meridian; anomalies attune your scanner (+20 range).
- **Win:** chart all 7 systems and survey Meridian. **Lose:** hull 0, or stranded with 0 fuel and 0 credits.
- **Survey Log** on the left records everything found, with timestamps. A minimap, a resource figure, and the ship's upgrade strip are always on screen.
- Synthesized Web Audio sounds only — no audio files. Seeded RNG, so the same seed gives the same Verge.

## Screenshots

![Star map — title over Solace Reach](screenshots/1-chart.jpg)
![Surveying a planet](screenshots/2-survey.jpg)
![Pirate and asteroid danger in Ember Drift](screenshots/3-danger.jpg)
![Meridian found — victory](screenshots/4-discovery.jpg)

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

Static files only — `game/index.html` and its ES modules, no network request. `main.ts` (Node 22, stdlib only) copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json` via `vendor/makefun-game.ts`.

## Source layout

- `game/src/config.js` — all tuning numbers, prices, upgrades, techs, palette
- `game/src/random.js` — seeded RNG (mulberry32)
- `game/src/world.js` — the Verge: 7 systems, 21 sites, ship physics, scan/harvest/trade, pirates, asteroids, flares, win/lose
- `game/src/input.js` — keyboard + mouse nav target
- `game/src/render.js` — canvas drawing: star map, sites, HUD, Survey Log, minimap, station panel
- `game/src/audio.js` — synthesized Web Audio sounds
- `game/src/shots.js` — deterministic screenshot stager (autopilot plays the real rules)
- `game/src/main.js` — boot, fixed-step loop, title / play / pause / over / victory
