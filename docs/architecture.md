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

`src/logic` is pure and has no imports from the rest of the game, so it is where rules are tested and mutated. Its files stay flat because they may only import from the same folder. The engine never imports the interface. `rules/no-suppressions.yml` enforces both.

A file or class is named after a design pattern only if the code follows it.

## Where state lives

| Kind                                                | Library                 | Why                                                                                                                                           |
| --------------------------------------------------- | ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| What may happen now (title, playing, scene, paused) | XState                  | Impossible transitions are impossible. The finale once stalled because a choice was requested during a scene, and the chart made that visible |
| Live values (health, heat, objective)               | koota                   | Systems write them 60 times a second and React reads only what it shows                                                                       |
| Settings and saves                                  | Zustand, checked by Zod | Persistence, and a corrupt save becomes a new game                                                                                            |

React components have no effects. Canvas and joystick code attaches through ref callbacks that return their cleanup, and anything timed runs from `Game.onDisplay`.

## One frame

`Game.tick(dt)` moves physics in fixed 1/60 second steps. `Graphics.render` draws. They are separate so tests can run minutes of play in seconds. On a fast screen most frames fall between two physics steps, so vehicles and the player on foot are drawn partway between them.

`src/logic/governor.ts` gives up sharpness when the graphics chip is late, and the distance of small things when the processor is.

Still things have two shadow maps, redrawn only after you have moved some distance, the light has turned or something has come or gone. A third map, for people and vehicles, is redrawn every frame. An object picks its map with a layer in `src/core/geometry/geometry-builder.ts`: `STILL`, `FINE` (railings, which only the sharp map can show) or `MOVING`.

## The place

Coordinates are in metres with north at negative z. `src/world/layout.ts` is the survey: streets, terraces and heights. The terrain mesh and the physics use the same height grid. The Main Building is modelled by hand from photographs and drawings.

The map is compressed, so it does not match the real place metre for metre. [`references/`](../references/README.md) says how to compare them.

After static geometry is merged, `src/world/streets/press.ts` lowers the hillside wherever it would show through paving, and the drawn pavements become the collision shapes, so what you see is what you stand on.

## People

Pedestrians share one draw call, and the player, police, gunmen and story characters are drawn one by one because they may hold or aim something. Everyone on foot walks on a navigation mesh that `bun run navigation` bakes into the page. Pedestrians appear and leave only out of sight.

A wall or a van shelters everyone, because `src/systems/combat/ballistics.ts` works out every bullet alike. Nobody can get stuck without bullets: a crew member who is down leaves ammunition, two kicks take one down, and a kick always frees you from an officer.

The skeleton has no finger bones, so the fingers are closed once in the geometry (`src/actors/people/hand.ts`).

## What the player has done

`src/logic/records.ts` lists the game events, in the past tense and as plain data. The game announces each one with `announce` in `src/state/events.ts`, at the place where it happens, and does not know who listens. One listener, `src/state/ledger.ts`, counts them with the pure function `tally` and keeps the counts in the save. Starting over leaves them alone. It writes every few seconds and whenever play stops, not at every shot. All money goes through `src/state/purse.ts`.

The other listener, `src/game/umpire.ts`, applies the rules of the game. `src/logic/rules.ts` has one row for each: the event it waits for, and a pure function from the chase so far to what you are given, such as money for getting away from the police. To add a rule, add a row. Only something that no rule has given before needs a new `Effect`, and only something that no rule has asked about before needs a new field in `Chase`.

An achievement is a pure function of the records, or one more `listen`. Sending play to others is one more `listen` as well.

## Text

Paraglide compiles each message to a function. Text that is stored, such as an objective, is stored as the function and called when shown, so changing language mid-mission works. To add a language, add its tag to `project.inlang/settings.json`, copy a file in `messages/`, and add its own name to `LANGUAGES` in `src/i18n.ts`.

## Problem reports

Nothing is sent. The button in Settings and on the error screens copies what `src/core/trace.ts` and `src/game/report.ts` kept, including the end of the visit before, so a report after a crash shows the visit that crashed. A visit that does not end with `left` did not end by itself.
