# Architecture

```mermaid
flowchart LR
  messages[messages/*.json] --> i18n
  logic[src/logic: rules] --> game
  world[src/world: the place] --> game
  actors[src/actors: people and vehicles] --> game
  systems[src/systems: input, camera, police, sound] --> game
  game[src/game: director and frame loop] --> state
  state[src/state] --> ui[src/ui]
  i18n --> game
  i18n --> ui
```

`src/logic` is pure and has no imports from the rest of the game, so it is where rules are tested and mutated. The engine never imports the interface. `rules/no-suppressions.yml` enforces both.

## Where state lives

| Kind                                                | Library                 | Why                                                                                                                                           |
| --------------------------------------------------- | ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| What may happen now (title, playing, scene, paused) | XState                  | Impossible transitions are impossible. The finale once stalled because a choice was requested during a scene, and the chart made that visible |
| Live values (health, heat, objective)               | koota                   | Systems write them 60 times a second and React reads only what it shows                                                                       |
| Settings and saves                                  | Zustand, checked by Zod | Persistence, and a corrupt save becomes a new game                                                                                            |

React components have no effects. Canvas and joystick code attaches through ref callbacks that return their cleanup, and anything timed runs from `Game.onDisplay`.

## One frame

`Game.tick(dt)` reads input, moves physics in fixed 1/60 second steps, runs traffic, crowd, police and mission checks, then weather and light. `Graphics.render` draws. They are separate so tests can run minutes of play in seconds.

After each frame `Graphics.govern` compares the time it took with 60 frames a second. `src/logic/governor.ts` then decides whether to give up sharpness, when the graphics chip is late, or how far small things are drawn, when the processor is. It remembers which steps did not hold and takes the rest back when there is time to spare.

Shadows come from two maps. The large one holds everything that stands still and is redrawn every 18 metres. The small one holds people and vehicles near you and is redrawn every frame. An object says which it belongs to with a layer, `STILL` or `MOVING` in `src/core/geo.ts`.

## The place

Coordinates are in metres with north at negative z. `src/world/layout.ts` is the survey: streets, terraces and heights. The terrain mesh and the physics use the same height grid. Buildings are generated from footprints, the Main Building is modelled by hand from photographs and drawings, and signs are painted onto one atlas.

Static geometry is merged by material and tile. After it is merged, `src/world/press.ts` lowers the hillside wherever it would show through paving, and the drawn pavements become the collision shapes, so what you see is what you stand on.

Where streets meet, `surface` in `src/world/roads.ts` cuts each one along the edge of whatever outranks it and eases it to that street's height over the last two metres. Every edge left open gets a side that reaches the ground.

## People

Everyone on foot walks on a navigation mesh made by Recast from the collision shapes. It is baked by `bun run navigation` and ships inside the page. Pedestrians stroll between places chosen by `src/logic/stroll.ts`, appear and leave only out of sight, and scatter when a gun goes off. Gunmen and officers use the same mesh to flank, back off and take cover.

## Guns

`src/logic/arms.ts` holds the rules as data and pure functions: magazines, rate of fire, spread, damage and the odds of a gunman hitting you. `src/systems/combat.ts` works out what a shot meets, `src/systems/gunmen.ts` decides what the crew does, and `src/systems/police.ts` does the same for officers, who search the last place you were seen.

## Text

Paraglide compiles each message to a function. Text that is stored, such as an objective, is stored as the function and called when shown, so changing language mid-mission works. To add a language, add its tag to `project.inlang/settings.json`, copy a file in `messages/`, and add its own name to `LANGUAGES` in `src/i18n.ts`.
