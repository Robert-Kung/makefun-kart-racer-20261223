# TERRACOTTA GP

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/Robert-Kung/makefun-kart-racer-20261223/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/Robert-Kung/makefun-kart-racer-20261223/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

A sunlit Mediterranean kart racer in plain JavaScript and Canvas 2D: no libraries, no network requests.

![Drifting toward the Vineyard Cut on Terracotta Coast](screenshots/1-cover-drift.jpg)

- **3 circuits**, each with a shortcut: Terracotta Coast, Solarium Viaduct and Lantern Marina.
- **6 racers, 3 laps.** You start last, and points carry over in a Grand Prix cup.
- **Three-tier drifting.** Hold a drift to charge it, let go for a mini-turbo.
- **Slipstreaming.** Tuck in behind a rival for 0.7 s to gain 12% top speed.
- **5 items**, stronger toward the back of the field. A hit spins you exactly once.

## Play

With Node 22, run `node serve.ts` and open http://localhost:8080.

| Key | Action |
|---|---|
| `W A S D` or arrows | Drive |
| `Space` or `Shift` | Hold to drift, let go to boost |
| `E` or click | Use item |
| `P` / `R` / `M` | Pause / restart / mute |
