---
name: playtest
description: Play or look at the game from the command line. Use after changing the world, vehicles, camera, missions or interface, or when asked how something looks or feels.
---

# Playtest

Build first with `bun run build`. The scripts below use `dist/index.html`.

## Look

For a whole chapter, `bun run playthrough --chapters 2 --verbose` lets a bot play it and leaves a picture of every step. For many places at once, use `bun run tour`. `AGENTS.md` lists the other tools.

`bun run shot` writes `reports/shot.jpg` and prints the game's state.

| Flag | Meaning |
| --- | --- |
| `--title` | Stay on the title screen |
| `--chapter 0` to `4` | Start a chapter. `5` is free roam |
| `--scene` | Stop on the first line of dialogue |
| `--at=x,y,z,heading` | Stand somewhere. Heading is in radians and 0 faces south |
| `--minutes 1160` | Time of day, in minutes since midnight |
| `--storm 0.8` | Weather, from 0 to 1 |
| `--seconds 4` | How long to run before the picture |
| `--size 844x390` | Window size. Use this one for a phone held sideways |

Useful places: the Main Building `98,55.3,-38,0`, Queen's Road West `-60,12.4,-187,1.57`, the cargo pier `20,3.6,-326,1.57`, Pinewood Battery `200,162.3,392,3.14`.

## Play

Write a Playwright test with the `play` fixture in `tests/e2e/play.ts`. `play.run(seconds)` steps the simulation without drawing, which is many times faster than real time. Move the player with `game.player.teleport`, put them in a car with `game.player.board(game.vehicleRegistry.spawn(...))`, and send mission events with `game.director.signal(...)`.

Two mistakes to avoid:

- `teleport` and `place` do not check for walls. Below the ground, you fall for ever.
- Physics rays see nothing until `game.physics.step()` has run once.
