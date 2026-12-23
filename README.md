# WINDUP GP

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/Robert-Kung/makefun-kart-racer-20261223/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/Robert-Kung/makefun-kart-racer-20261223/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

Six tin wind-up karts race across a giant's workbench, in real 3D. Three.js r160 is vendored in `game/vendor`, so the game makes no network requests.

![Drifting past the Set-Square Jump on the Drafting Desk](screenshots/1-cover-drift.jpg)

- **3 circuits**, each with its own light, landmarks and shortcut. On the Drafting Desk you leap the Set-Square Jump. In the Watchmaker's Loft you time the turning Gear Gate, and watch for the cat. On the Tailor's Cutting Mat you drive between the blades of giant brass shears and ride the Tape Loop bridge.
- **Grand Prix Cup.** Each race pays 10, 8, 6, 4, 2 and 1 points, added up over the three circuits. Race a circuit again and the new result replaces the old.
- **6 racers, 3 laps.** You start last. Press the throttle as the lights go out for a launch boost.
- **Drift to wind the key.** The brass key glows gold, orange, then violet. Let go and the spring drives you forward.
- **4 items**, stronger toward the back of the field: Rubber-Band Slingshot, Paper-Plane Seeker, Spilled Ink Blot and Brass Thimble. A hit spins you exactly once.

## Play

With Node 22, run `node serve.ts` and open http://localhost:8080. The game needs WebGL 2.

| Key | Action |
|---|---|
| `W A S D` or arrows | Drive |
| `Space` or `Shift` | Hold to drift, let go to boost |
| `E` or click | Use item |
| `P` / `R` / `M` | Pause / restart / mute (a badge shows while muted) |
| `1` / `2` / `3` | Choose a circuit on the title screen |
