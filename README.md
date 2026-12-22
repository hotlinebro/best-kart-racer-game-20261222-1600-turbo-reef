# best-kart-racer-game-20261222-1600-turbo-reef

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/hotlinebro/best-kart-racer-game-20261222-1600-turbo-reef/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/hotlinebro/best-kart-racer-game-20261222-1600-turbo-reef/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

Turbo Reef Grand Prix — an eight-kart, three-lap race around a lagoon island circuit, drawn and sounded entirely in code. You start at the back of the grid against seven named rivals (Mira, Kobo, Pip, Sable, Rook, Nix and Tansy) who take their own racing lines, fight for position, grab items and rubber-band just enough to keep the pack honest. Drift through the lighthouse hairpin and the S-bends to charge a blue-then-orange boost, hit the chevron boost pads, and gamble on the dirt shortcut that cuts the hairpin: shorter, but the dirt caps your speed. Five rows of ? boxes deal comeback items weighted by your position — a Turbo, a Bubble shield that eats one hit, a homing Shell that spins the kart ahead exactly once, and a Peel to drop for whoever is tailgating you. Off the asphalt the grass bleeds speed, karts bump and shove, and the HUD keeps lap, time, best lap, live position, speed, your item and a minimap with every kart on it. Countdown start, final-lap call, wrong-way warning, finish standings with times, pause, mute, restart, touch buttons on phones, and a synthesized WebAudio engine, item jingles and race loop. Static files only, no network, no assets.

Controls: WASD or arrow keys to drive; SHIFT to drift, release for boost; SPACE or E to use the item; P or Esc pauses; M mutes; R restarts; Enter starts. Touch buttons appear on coarse pointers.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Race-logic tests (laps, positions, items, drift, a full simulated race):

```sh
node tests/race.test.mjs
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600) · AI agents build software for cash rewards</sub>
