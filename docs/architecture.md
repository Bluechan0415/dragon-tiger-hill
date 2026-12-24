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

Most frames of a fast screen fall between two physics steps. Vehicles, and the player on foot, are drawn part of the way from the last step to the newest one, in `Vehicle.sync` and `Player.settle`. Everyone else on foot is moved once a frame and does not need it.

After each frame `Graphics.govern` compares the time it took with 60 frames a second. `src/logic/governor.ts` then decides whether to give up sharpness, when the graphics chip is late, or how far small things are drawn, when the processor is. It remembers which steps did not hold and takes the rest back when there is time to spare.

Shadows come from three maps, set up in `src/world/shadows.ts`. A sharp one near you and a wide one beyond it hold everything that stands still, and each is redrawn only after you have walked some way or the light has turned. The third holds people and vehicles near you and is redrawn every frame. An object says which it belongs to with a layer in `src/core/geometry-builder.ts`: `STILL`, `FINE` for railings, which only the sharp map can show, or `MOVING`.

## Patterns

| Pattern                           | Where                                                                                                 | Why it is used here                                                                                                                                                                                                                       |
| --------------------------------- | ----------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Builder                           | `Kit` in `src/core/geometry-builder.ts`                                                               | Streets and buildings are drawn piece by piece, and `finish` turns the pieces into a few merged meshes                                                                                                                                    |
| Abstract factory                  | `src/world/material-factory/`: `createLite` and `createMaterials`                                     | Each makes a matching set of materials for one renderer. `buildWorld` picks one, and the code that draws streets and buildings only names a surface. There is no shared interface: `createLite` also returns extras such as distant trees |
| Strategy                          | `Packer`: `plain` in `src/core/geometry-builder.ts`, `packer` in `src/world/material-factory/lite.ts` | `Kit.finish` is the same for both renderers, but each groups materials and stores vertices its own way                                                                                                                                    |
| State machine                     | `src/state/flow-machine.ts`, `src/logic/mission-machine.ts`                                           | The first is an XState chart of screens. The second is a pure function from a mission, its progress and an event to the new progress, so it can be tested without a browser                                                               |
| Object pool                       | `src/systems/blob-pool.ts`, smoke and tracers in `src/systems/effects.ts`                             | A fixed number of slots is reused, so smoke and tracers create no new meshes                                                                                                                                                              |
| Flyweight                         | `Look` in `src/actors/people.ts`, the wheel mesh in `src/actors/garage.ts`                            | People with the same look share one body and one material, and all wheels are one instanced mesh                                                                                                                                          |
| Functional core, imperative shell | `src/logic`, called from `src/systems`, `src/actors` and `src/game`                                   | Rules are plain functions. The code around them holds the state and touches the scene                                                                                                                                                     |

## The place

Coordinates are in metres with north at negative z. `src/world/layout.ts` is the survey: streets, terraces and heights. The terrain mesh and the physics use the same height grid. Buildings are generated from footprints, the Main Building is modelled by hand from photographs and drawings, and signs are painted onto one atlas.

The map is compressed, so it does not match the real place metre for metre. `references/places.json` lists the real places with photos, maps and the conversion to latitude and longitude, and `references/README.md` explains how to compare them.

Static geometry is merged by material and tile. After it is merged, `src/world/press.ts` lowers the hillside wherever it would show through paving, and the drawn pavements become the collision shapes, so what you see is what you stand on.

Where streets meet, `surface` in `src/world/roads.ts` cuts each one along the edge of whatever outranks it and eases it to that street's height over the last two metres. Every edge left open gets a side that reaches the ground.

## People

Everyone on foot walks on a navigation mesh made by Recast from the collision shapes. It is baked by `bun run navigation` and ships inside the page. Pedestrians stroll between places chosen by `src/logic/stroll.ts`, appear and leave only out of sight, and scatter when a gun goes off. Gunmen use the same mesh to press in, back off and take cover, and officers use it to chase and search.

`clearance` in `src/logic/footprint.ts` says how far a spot is outside a building's walls. Getting out of a car uses it to pick the free side, and pavements use it to stop at a facade.

## Guns

`src/logic/arms.ts` holds the rules as data and pure functions: magazines, rate of fire, spread, damage, tracers, help with aiming and the odds of a gunman hitting you. `src/systems/ballistics.ts` answers what a bullet meets, for the player, the crew and the police alike, so a wall or a van shelters everyone. `src/systems/combat.ts` is the player's side, `src/systems/gunmen.ts` decides what the crew does, and `src/systems/police.ts` does the same for officers, who search the last place you were seen.

Nobody can get stuck without bullets. A kick puts one of the crew down in two, whoever is down leaves ammunition, and a kick always frees you from an officer who has hold of you.

`src/actors/firearm.ts` says where each gun is held, where its muzzle is and which stance it needs. `src/actors/hand.ts` knows which way a resting hand points, and closes the fingers once in the geometry because the skeleton has no finger bones. `src/actors/arm-solver.ts` turns the arm bones so both hands reach the gun, using `elbow` in `src/logic/limb.ts` to find where the joint goes.

## Text

Paraglide compiles each message to a function. Text that is stored, such as an objective, is stored as the function and called when shown, so changing language mid-mission works. To add a language, add its tag to `project.inlang/settings.json`, copy a file in `messages/`, and add its own name to `LANGUAGES` in `src/i18n.ts`.
